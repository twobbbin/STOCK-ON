
package com.stockon.outbound;

import com.stockon.outbound.controller.OutboundController;
import com.stockon.outbound.controller.OutboundController.CurrentUser;
import com.stockon.outbound.controller.OutboundController.CurrentUserProvider;
import com.stockon.outbound.dto.OutboundCreateRequest;
import com.stockon.outbound.dto.OutboundItemRequest;
import com.stockon.outbound.service.OutboundService;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.parallel.Execution;
import org.junit.jupiter.api.parallel.ExecutionMode;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;

import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.web.SecurityFilterChain;

import com.jayway.jsonpath.JsonPath;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;

import java.nio.charset.StandardCharsets;
import java.sql.Timestamp;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicReference;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(
        webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = {
                "stockon.outbound.api-enabled=false",
                "server.address=127.0.0.1"
        }
)
@Import(
        OutboundHttpIntegrationTest.HttpTestConfiguration.class
)
@Execution(ExecutionMode.SAME_THREAD)
class OutboundHttpIntegrationTest {

    @LocalServerPort
    private int port;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private OutboundService outboundService;

    @Autowired
    private TestCurrentUserProvider currentUserProvider;

    private HttpClient httpClient;

    private Long departmentId;
    private Long otherDepartmentId;

    private Long requesterId;
    private Long otherRequesterId;

    private Long fefoItemId;
    private Long fifoItemId;
    private Long otherItemId;

    private Long ownOutboundId;
    private Long otherOutboundId;

    private final List<Long> createdUserIds =
            new ArrayList<>();

    private final List<Long> createdItemIds =
            new ArrayList<>();

    private static final String BASE_PATH =
            "/api/v1/outbound";

    private static final String POST_PURPOSE =
            "실제 HTTP 복수 품목 출고 테스트";


    // ========================================
    // 1. 테스트 전용 인증 및 Spring 설정
    // ========================================

    static class TestCurrentUserProvider
            implements CurrentUserProvider {

        private final AtomicReference<CurrentUser>
                currentUser = new AtomicReference<>();

        @Override
        public CurrentUser getCurrentUser() {
            return currentUser.get();
        }

        public void setCurrentUser(CurrentUser user) {
            currentUser.set(user);
        }

        public void clear() {
            currentUser.set(null);
        }
    }


    @TestConfiguration(proxyBeanMethods = false)
    static class HttpTestConfiguration {

        @Bean
        TestCurrentUserProvider testCurrentUserProvider() {

            return new TestCurrentUserProvider();
        }

        @Bean
        OutboundController testOutboundController(
                OutboundService outboundService,
                TestCurrentUserProvider currentUserProvider
        ) {

            return new OutboundController(
                    outboundService,
                    currentUserProvider
            );
        }

        @Bean
        SecurityFilterChain testSecurityFilterChain(
                HttpSecurity http
        ) throws Exception {

            http
                    .csrf(csrf -> csrf.disable())
                    .authorizeHttpRequests(
                            auth -> auth
                                    .anyRequest()
                                    .permitAll()
                    );

            return http.build();
        }
    }


    // ========================================
    // 2. 테스트 초기화 및 데이터 정리
    // ========================================

    @BeforeEach
    void setUp() {

        httpClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(10))
                .build();

        departmentId =
                findDepartmentId("LIVING");

        otherDepartmentId =
                findDepartmentId("COSMETIC");

        assertNotNull(departmentId);
        assertNotNull(otherDepartmentId);

        currentUserProvider.clear();
    }


    @AfterEach
    void tearDown() {

        currentUserProvider.clear();

        // 테스트 품목의 재고 변동 이력 정리
        for (Long itemId : createdItemIds) {

            jdbcTemplate.update(
                    """
                    DELETE FROM inventory_movements
                    WHERE item_id = ?
                    """,
                    itemId
            );
        }

        // 테스트 사용자가 생성한 출고 데이터 정리
        for (Long userId : createdUserIds) {

            jdbcTemplate.update(
                    """
                    DELETE old
                    FROM outbound_lot_details old
                    INNER JOIN outbound_request_items ori
                        ON old.or_item_id = ori.or_item_id
                    INNER JOIN outbound_requests o
                        ON ori.outbound_id = o.outbound_id
                    WHERE o.requester_id = ?
                    """,
                    userId
            );

            jdbcTemplate.update(
                    """
                    DELETE ori
                    FROM outbound_request_items ori
                    INNER JOIN outbound_requests o
                        ON ori.outbound_id = o.outbound_id
                    WHERE o.requester_id = ?
                    """,
                    userId
            );

            jdbcTemplate.update(
                    """
                    DELETE FROM outbound_requests
                    WHERE requester_id = ?
                    """,
                    userId
            );
        }

        // 테스트 LOT 및 품목 삭제
        for (Long itemId : createdItemIds) {

            jdbcTemplate.update(
                    """
                    DELETE FROM inventory_lots
                    WHERE item_id = ?
                    """,
                    itemId
            );

            jdbcTemplate.update(
                    """
                    DELETE FROM items
                    WHERE item_id = ?
                    """,
                    itemId
            );
        }

        // 테스트 사용자 삭제
        for (Long userId : createdUserIds) {

            jdbcTemplate.update(
                    """
                    DELETE FROM users
                    WHERE user_id = ?
                    """,
                    userId
            );
        }

        createdItemIds.clear();
        createdUserIds.clear();

        System.out.println(
                "HTTP 테스트 데이터 정리 완료!"
        );
    }


    // ========================================
    // 3. 테스트 데이터 생성 메서드
    // ========================================

    private Long findDepartmentId(String deptCode) {

        return jdbcTemplate.queryForObject(
                """
                SELECT department_id
                FROM departments
                WHERE dept_code = ?
                """,
                Long.class,
                deptCode
        );
    }


    private Long createUser(Long userDepartmentId) {
        return createUser(userDepartmentId, "ROLE_STAFF");
    }

    private Long createUser(Long userDepartmentId, String role) {

        String suffix = UUID.randomUUID()
                .toString()
                .replace("-", "")
                .substring(0, 20);

        String loginId = "test-" + suffix;

        jdbcTemplate.update(
                """
                INSERT INTO users (
                    department_id,
                    login_id,
                    password_hash,
                    name,
                    employee_no,
                    role,
                    is_active
                )
                VALUES (?, ?, ?, ?, ?, ?, TRUE)
                """,
                userDepartmentId,
                loginId,
                "TEST_ONLY_NOT_FOR_LOGIN",
                "HTTP 출고 테스트 사용자",
                "EMP-" + suffix,
                role
        );

        Long userId = jdbcTemplate.queryForObject(
                """
                SELECT user_id
                FROM users
                WHERE login_id = ?
                """,
                Long.class,
                loginId
        );

        assertNotNull(userId);

        createdUserIds.add(userId);

        return userId;
    }


    private Long createItem(
            Long itemDepartmentId,
            boolean hasExpiration
    ) {

        String itemCode =
                "TEST-" + UUID.randomUUID();

        jdbcTemplate.update(
                """
                INSERT INTO items (
                    department_id,
                    item_code,
                    item_name,
                    category,
                    unit,
                    has_expiration,
                    safety_stock,
                    unit_price,
                    is_active
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, TRUE)
                """,
                itemDepartmentId,
                itemCode,
                "HTTP 출고 테스트 품목",
                "TEST",
                "EA",
                hasExpiration,
                10,
                1000
        );

        Long itemId = jdbcTemplate.queryForObject(
                """
                SELECT item_id
                FROM items
                WHERE item_code = ?
                """,
                Long.class,
                itemCode
        );

        assertNotNull(itemId);

        createdItemIds.add(itemId);

        return itemId;
    }


    // 정상 LOT 생성
    private void createLot(
            Long itemId,
            boolean hasExpiration,
            int quantity
    ) {

        createLotWithExpiration(
                itemId,
                hasExpiration ? 90 : null,
                quantity
        );
    }


    // 유통기한을 직접 지정할 수 있는 LOT 생성
    private void createLotWithExpiration(
            Long itemId,
            Integer expirationDays,
            int quantity
    ) {

        String lotNumber = "LOT-" + UUID.randomUUID()
                .toString()
                .substring(0, 12);

        jdbcTemplate.update(
                """
                INSERT INTO inventory_lots (
                    item_id,
                    lot_number,
                    expiration_date,
                    quantity,
                    received_at,
                    version
                )
                VALUES (
                    ?, ?,
                    DATE_ADD(CURRENT_DATE, INTERVAL ? DAY),
                    ?,
                    NOW(3),
                    0
                )
                """,
                itemId,
                lotNumber,
                expirationDays,
                quantity
        );
    }


    private OutboundItemRequest createItemRequest(
            Long itemId,
            int quantity
    ) {

        OutboundItemRequest item =
                new OutboundItemRequest();

        item.setItemId(itemId);
        item.setRequestedQty(quantity);

        return item;
    }


    private OutboundCreateRequest createRequest(
            OutboundItemRequest... items
    ) {

        OutboundCreateRequest request =
                new OutboundCreateRequest();

        request.setUsagePurpose(
                "실제 HTTP 출고 조회 테스트"
        );

        request.setItems(List.of(items));

        return request;
    }


    private void prepareTestData() {

        requesterId =
                createUser(departmentId);

        otherRequesterId =
                createUser(otherDepartmentId);

        fefoItemId =
                createItem(departmentId, true);

        fifoItemId =
                createItem(departmentId, false);

        otherItemId =
                createItem(otherDepartmentId, false);

        createLot(fefoItemId, true, 120);
        createLot(fifoItemId, false, 100);
        createLot(otherItemId, false, 80);

        ownOutboundId =
                outboundService.createOutboundRequest(
                        departmentId,
                        requesterId,
                        createRequest(
                                createItemRequest(
                                        fefoItemId, 45
                                ),
                                createItemRequest(
                                        fifoItemId, 30
                                )
                        )
                ).getOutboundId();

        otherOutboundId =
                outboundService.createOutboundRequest(
                        otherDepartmentId,
                        otherRequesterId,
                        createRequest(
                                createItemRequest(
                                        otherItemId, 10
                                )
                        )
                ).getOutboundId();

        assertNotNull(ownOutboundId);
        assertNotNull(otherOutboundId);
    }


    private void preparePostTestData() {

        requesterId =
                createUser(departmentId);

        fefoItemId =
                createItem(departmentId, true);

        fifoItemId =
                createItem(departmentId, false);

        createLot(fefoItemId, true, 120);
        createLot(fifoItemId, false, 100);

        loginAsStaff();
    }


    // ========================================
    // 4. 테스트 사용자 인증
    // ========================================

    private void loginAsStaff() {

        currentUserProvider.setCurrentUser(
                new CurrentUser(
                        requesterId != null
                                ? requesterId : 1L,
                        departmentId,
                        "ROLE_STAFF"
                )
        );
    }


    private void loginAsDirector() {

        currentUserProvider.setCurrentUser(
                new CurrentUser(
                        2L,
                        null,
                        "ROLE_DIRECTOR"
                )
        );
    }


    private void loginAsAdmin() {

        currentUserProvider.setCurrentUser(
                new CurrentUser(
                        3L,
                        null,
                        "ROLE_SYS_ADMIN"
                )
        );
    }


    // ========================================
    // 5. 실제 HTTP 요청 메서드
    // ========================================

    private HttpResponse<String> sendRequest(
            String method,
            String path,
            String json
    ) throws Exception {

        HttpRequest.Builder builder =
                HttpRequest.newBuilder()
                        .uri(
                                URI.create(
                                        "http://127.0.0.1:"
                                                + port
                                                + path
                                )
                        )
                        .timeout(Duration.ofSeconds(10))
                        .header(
                                "Accept",
                                "application/json"
                        );

        if (json != null) {

            builder.header(
                    "Content-Type",
                    "application/json; charset=UTF-8"
            );
        }

        builder.method(
                method,
                json == null
                        ? HttpRequest.BodyPublishers.noBody()
                        : HttpRequest.BodyPublishers.ofString(
                                json,
                                StandardCharsets.UTF_8
                        )
        );

        HttpResponse<String> response =
                httpClient.send(
                        builder.build(),
                        HttpResponse.BodyHandlers.ofString(
                                StandardCharsets.UTF_8
                        )
                );

        printResponse(response);

        return response;
    }


    private HttpResponse<String> sendGet(
            String path
    ) throws Exception {

        return sendRequest("GET", path, null);
    }


    private HttpResponse<String> sendPost(
            String path,
            String json
    ) throws Exception {

        return sendRequest("POST", path, json);
    }


    private HttpResponse<String> sendPatch(
            String path
    ) throws Exception {

        return sendRequest("PATCH", path, null);
    }


    private void assertHttpResponse(
            HttpResponse<String> response,
            int expectedStatus,
            boolean expectedSuccess
    ) {

        assertEquals(
                expectedStatus,
                response.statusCode(),
                response.body()
        );

        assertEquals(
                Boolean.valueOf(expectedSuccess),
                JsonPath.read(
                        response.body(),
                        "$.success"
                )
        );
    }


    private String validPostRequestJson() {

        return """
                {
                    "usagePurpose": "%s",
                    "items": [
                        {
                            "itemId": %d,
                            "requestedQty": 45
                        },
                        {
                            "itemId": %d,
                            "requestedQty": 30
                        }
                    ]
                }
                """.formatted(
                        POST_PURPOSE,
                        fefoItemId,
                        fifoItemId
                );
    }


    // 단일 품목 요청 JSON
    private String singleItemRequestJson(
            Long itemId,
            int quantity
    ) {

        return """
                {
                    "usagePurpose": "출고 요청 검증 테스트",
                    "items": [
                        {
                            "itemId": %d,
                            "requestedQty": %d
                        }
                    ]
                }
                """.formatted(
                        itemId,
                        quantity
                );
    }


    private Long createOutboundByHttp()
            throws Exception {

        HttpResponse<String> response =
                sendPost(
                        BASE_PATH,
                        validPostRequestJson()
                );

        assertHttpResponse(response, 201, true);

        Number outboundId = JsonPath.read(
                response.body(),
                "$.data.outboundId"
        );

        assertNotNull(outboundId);
        assertTrue(outboundId.longValue() > 0);

        return outboundId.longValue();
    }


    private HttpResponse<String> cancelOutboundByHttp(
            Long outboundId
    ) throws Exception {

        return sendPatch(
                BASE_PATH
                        + "/"
                        + outboundId
                        + "/cancel"
        );
    }


    // ========================================
    // 6. 실제 DB 검증 메서드
    // ========================================

    private long getStockQuantity(Long itemId) {

        return jdbcTemplate.queryForObject(
                """
                SELECT COALESCE(SUM(quantity), 0)
                FROM inventory_lots
                WHERE item_id = ?
                """,
                Long.class,
                itemId
        );
    }


    private String getOutboundStatus(Long outboundId) {

        return jdbcTemplate.queryForObject(
                """
                SELECT status
                FROM outbound_requests
                WHERE outbound_id = ?
                """,
                String.class,
                outboundId
        );
    }


    private Timestamp getCancelledAt(Long outboundId) {

        return jdbcTemplate.queryForObject(
                """
                SELECT cancelled_at
                FROM outbound_requests
                WHERE outbound_id = ?
                """,
                Timestamp.class,
                outboundId
        );
    }


    private void assertNoStockMovements(
            Long outboundId
    ) {

        Integer detailCount =
                jdbcTemplate.queryForObject(
                        """
                        SELECT COUNT(*)
                        FROM outbound_lot_details old
                        INNER JOIN outbound_request_items ori
                            ON old.or_item_id = ori.or_item_id
                        WHERE ori.outbound_id = ?
                        """,
                        Integer.class,
                        outboundId
                );

        Integer movementCount =
                jdbcTemplate.queryForObject(
                        """
                        SELECT COUNT(*)
                        FROM inventory_movements
                        WHERE item_id IN (?, ?)
                        """,
                        Integer.class,
                        fefoItemId,
                        fifoItemId
                );

        assertEquals(0, detailCount);
        assertEquals(0, movementCount);
    }


    private void assertMultipleItems(
            HttpResponse<String> response
    ) {

        List<Number> itemIds = JsonPath.read(
                response.body(),
                "$.data.items[*].itemId"
        );

        List<Number> quantities = JsonPath.read(
                response.body(),
                "$.data.items[*].requestedQty"
        );

        assertEquals(2, itemIds.size());
        assertEquals(2, quantities.size());

        int fefoIndex = itemIds.stream()
                .map(Number::longValue)
                .toList()
                .indexOf(fefoItemId);

        int fifoIndex = itemIds.stream()
                .map(Number::longValue)
                .toList()
                .indexOf(fifoItemId);

        assertTrue(fefoIndex >= 0);
        assertTrue(fifoIndex >= 0);

        assertEquals(
                45,
                quantities.get(fefoIndex).intValue()
        );

        assertEquals(
                30,
                quantities.get(fifoIndex).intValue()
        );
    }


    private void assertInitialStockUnchanged() {

        assertEquals(
                120L,
                getStockQuantity(fefoItemId)
        );

        assertEquals(
                100L,
                getStockQuantity(fifoItemId)
        );
    }


    // 실패한 요청이 DB에 저장되지 않았는지 검증
    private void assertNoOutboundCreated() {

        Integer requestCount =
                jdbcTemplate.queryForObject(
                        """
                        SELECT COUNT(*)
                        FROM outbound_requests
                        WHERE requester_id = ?
                        """,
                        Integer.class,
                        requesterId
                );

        assertEquals(
                0,
                requestCount,
                "실패한 출고 요청이 DB에 저장되었습니다."
        );

        for (Long itemId : createdItemIds) {

            Integer itemCount =
                    jdbcTemplate.queryForObject(
                            """
                            SELECT COUNT(*)
                            FROM outbound_request_items
                            WHERE item_id = ?
                            """,
                            Integer.class,
                            itemId
                    );

            Integer detailCount =
                    jdbcTemplate.queryForObject(
                            """
                            SELECT COUNT(*)
                            FROM outbound_lot_details
                            WHERE item_id = ?
                            """,
                            Integer.class,
                            itemId
                    );

            Integer movementCount =
                    jdbcTemplate.queryForObject(
                            """
                            SELECT COUNT(*)
                            FROM inventory_movements
                            WHERE item_id = ?
                            """,
                            Integer.class,
                            itemId
                    );

            assertEquals(0, itemCount);
            assertEquals(0, detailCount);
            assertEquals(0, movementCount);
        }
    }


    // 잘못된 출고 요청 공통 검증
    private void assertRejectedPost(
            String json,
            int expectedStatus
    ) throws Exception {

        // 모든 테스트 품목의 요청 전 재고 저장
        List<Long> beforeQuantities =
                createdItemIds.stream()
                        .map(this::getStockQuantity)
                        .toList();

        HttpResponse<String> response =
                sendPost(BASE_PATH, json);

        assertHttpResponse(
                response,
                expectedStatus,
                false
        );

        String message = JsonPath.read(
                response.body(),
                "$.message"
        );

        assertNotNull(message);
        assertFalse(message.isBlank());

        assertNoOutboundCreated();

        // 요청 전후 모든 테스트 품목의 재고 비교
        for (int i = 0; i < createdItemIds.size(); i++) {

            assertEquals(
                    beforeQuantities.get(i).longValue(),
                    getStockQuantity(createdItemIds.get(i)),
                    "실패한 출고 요청으로 재고가 변경되었습니다."
            );
        }

        System.out.println(
                "잘못된 출고 요청 차단 및 DB 무결성 검증 성공!"
        );
    }


    private void printResponse(
            HttpResponse<String> response
    ) {

        System.out.println(
                "HTTP Status: "
                        + response.statusCode()
        );

        System.out.println(
                "HTTP Body: "
                        + response.body()
        );
    }


    // ========================================
    // STEP 101. HTTP 기초 테스트
    // ========================================

    // 테스트 1. HTTP 서버 및 MySQL 연결
    @Test
    void httpServerAndDatabaseConnectionTest()
            throws Exception {

        assertTrue(port > 0);

        String databaseName =
                jdbcTemplate.queryForObject(
                        "SELECT DATABASE()",
                        String.class
                );

        assertEquals("stockon", databaseName);

        loginAsStaff();

        HttpResponse<String> response =
                sendGet(BASE_PATH);

        assertHttpResponse(response, 200, true);
    }


    // 테스트 2. 일반사원 목록 조회
    @Test
    void staffGetOutboundRequestsHttpTest()
            throws Exception {

        loginAsStaff();

        HttpResponse<String> response =
                sendGet(BASE_PATH);

        assertHttpResponse(response, 200, true);

        assertNotNull(
                JsonPath.read(
                        response.body(),
                        "$.data"
                )
        );

        assertNotNull(
                JsonPath.read(
                        response.body(),
                        "$.timestamp"
                )
        );

        assertEquals(
                "출고 요청 목록 조회 성공",
                JsonPath.read(
                        response.body(),
                        "$.message"
                )
        );
    }


    // 테스트 3. 임원 전체 목록 조회
    @Test
    void directorGetOutboundRequestsHttpTest()
            throws Exception {

        loginAsDirector();

        HttpResponse<String> response =
                sendGet(BASE_PATH);

        assertHttpResponse(response, 200, true);

        assertNotNull(
                JsonPath.read(
                        response.body(),
                        "$.data"
                )
        );
    }


    // 테스트 4. 미인증 사용자 접근 차단
    @Test
    void unauthenticatedHttpTest()
            throws Exception {

        currentUserProvider.clear();

        HttpResponse<String> response =
                sendGet(BASE_PATH);

        assertHttpResponse(response, 401, false);

        assertEquals(
                "로그인이 필요합니다.",
                JsonPath.read(
                        response.body(),
                        "$.message"
                )
        );
    }


    // 테스트 5. 시스템 관리자 접근 차단
    @Test
    void adminAccessDeniedHttpTest()
            throws Exception {

        loginAsAdmin();

        HttpResponse<String> response =
                sendGet(BASE_PATH);

        assertHttpResponse(response, 403, false);

        assertEquals(
                "출고 기능 접근 권한이 없습니다.",
                JsonPath.read(
                        response.body(),
                        "$.message"
                )
        );
    }


    // ========================================
    // STEP 102. 실제 데이터 기반 조회 테스트
    // ========================================

    // 테스트 6. 소속 부서 문서 조회
    @Test
    void staffDepartmentScopeHttpTest()
            throws Exception {

        prepareTestData();
        loginAsStaff();

        HttpResponse<String> response =
                sendGet(BASE_PATH);

        assertHttpResponse(response, 200, true);

        List<Number> outboundIds =
                JsonPath.read(
                        response.body(),
                        "$.data[*].outboundId"
                );

        List<Number> departmentIds =
                JsonPath.read(
                        response.body(),
                        "$.data[*].departmentId"
                );

        assertTrue(
                outboundIds.stream().anyMatch(
                        id -> id.longValue()
                                == ownOutboundId.longValue()
                )
        );

        assertFalse(
                outboundIds.stream().anyMatch(
                        id -> id.longValue()
                                == otherOutboundId.longValue()
                )
        );

        assertTrue(
                departmentIds.stream().allMatch(
                        id -> id.longValue()
                                == departmentId.longValue()
                )
        );
    }


    // 테스트 7. 임원 전체 부서 문서 조회
    @Test
    void directorAllDepartmentsHttpTest()
            throws Exception {

        prepareTestData();
        loginAsDirector();

        HttpResponse<String> response =
                sendGet(BASE_PATH);

        assertHttpResponse(response, 200, true);

        List<Number> outboundIds =
                JsonPath.read(
                        response.body(),
                        "$.data[*].outboundId"
                );

        assertTrue(
                outboundIds.stream().anyMatch(
                        id -> id.longValue()
                                == ownOutboundId.longValue()
                )
        );

        assertTrue(
                outboundIds.stream().anyMatch(
                        id -> id.longValue()
                                == otherOutboundId.longValue()
                )
        );
    }


    // 테스트 8. 출고 상세 조회
    @Test
    void outboundDetailHttpTest()
            throws Exception {

        prepareTestData();
        loginAsStaff();

        HttpResponse<String> response =
                sendGet(
                        BASE_PATH + "/" + ownOutboundId
                );

        assertHttpResponse(response, 200, true);

        Number responseId = JsonPath.read(
                response.body(),
                "$.data.outboundId"
        );

        Number responseRequesterId = JsonPath.read(
                response.body(),
                "$.data.requesterId"
        );

        assertEquals(
                ownOutboundId.longValue(),
                responseId.longValue()
        );

        assertEquals(
                requesterId.longValue(),
                responseRequesterId.longValue()
        );

        assertEquals(
                "PENDING",
                JsonPath.read(
                        response.body(),
                        "$.data.status"
                )
        );

        assertEquals(
                "실제 HTTP 출고 조회 테스트",
                JsonPath.read(
                        response.body(),
                        "$.data.usagePurpose"
                )
        );
    }


    // 테스트 9. 복수 품목 상세 조회
    @Test
    void multipleItemsDetailHttpTest()
            throws Exception {

        prepareTestData();
        loginAsStaff();

        HttpResponse<String> response =
                sendGet(
                        BASE_PATH + "/" + ownOutboundId
                );

        assertHttpResponse(response, 200, true);

        Number itemCount = JsonPath.read(
                response.body(),
                "$.data.itemCount"
        );

        assertEquals(2, itemCount.intValue());

        assertMultipleItems(response);

        List<Number> quantities = JsonPath.read(
                response.body(),
                "$.data.items[*].requestedQty"
        );

        assertEquals(
                75,
                quantities.stream()
                        .mapToInt(Number::intValue)
                        .sum()
        );

        List<?> firstLots = JsonPath.read(
                response.body(),
                "$.data.items[0].lots"
        );

        List<?> secondLots = JsonPath.read(
                response.body(),
                "$.data.items[1].lots"
        );

        assertTrue(firstLots.isEmpty());
        assertTrue(secondLots.isEmpty());
    }


    // 테스트 10. 타 부서 상세 조회 차단
    @Test
    void otherDepartmentDetailDeniedHttpTest()
            throws Exception {

        prepareTestData();
        loginAsStaff();

        HttpResponse<String> response =
                sendGet(
                        BASE_PATH + "/" + otherOutboundId
                );

        assertHttpResponse(response, 400, false);

        String message = JsonPath.read(
                response.body(),
                "$.message"
        );

        assertNotNull(message);
        assertFalse(message.isBlank());
    }


    // ========================================
    // STEP 103. HTTP POST 출고 등록 테스트
    // ========================================

    // 테스트 11. 복수 품목 출고 등록
    @Test
    void createMultipleItemsHttpTest()
            throws Exception {

        preparePostTestData();

        HttpResponse<String> response =
                sendPost(
                        BASE_PATH,
                        validPostRequestJson()
                );

        assertHttpResponse(response, 201, true);

        assertEquals(
                "PENDING",
                JsonPath.read(
                        response.body(),
                        "$.data.status"
                )
        );

        assertEquals(
                "출고 요청 등록 성공",
                JsonPath.read(
                        response.body(),
                        "$.message"
                )
        );

        Number outboundId = JsonPath.read(
                response.body(),
                "$.data.outboundId"
        );

        Number itemCount = JsonPath.read(
                response.body(),
                "$.data.itemCount"
        );

        Number responseRequesterId = JsonPath.read(
                response.body(),
                "$.data.requesterId"
        );

        assertNotNull(outboundId);
        assertTrue(outboundId.longValue() > 0);

        assertEquals(2, itemCount.intValue());

        assertEquals(
                requesterId.longValue(),
                responseRequesterId.longValue()
        );

        String requestNo = JsonPath.read(
                response.body(),
                "$.data.requestNo"
        );

        assertNotNull(requestNo);
        assertTrue(requestNo.startsWith("OUT-"));
    }


    // 테스트 12. 실제 MySQL 저장
    @Test
    void outboundDatabaseSaveHttpTest()
            throws Exception {

        preparePostTestData();

        Long outboundId = createOutboundByHttp();

        Integer requestCount =
                jdbcTemplate.queryForObject(
                        """
                        SELECT COUNT(*)
                        FROM outbound_requests
                        WHERE outbound_id = ?
                          AND requester_id = ?
                          AND department_id = ?
                          AND status = 'PENDING'
                        """,
                        Integer.class,
                        outboundId,
                        requesterId,
                        departmentId
                );

        Integer itemCount =
                jdbcTemplate.queryForObject(
                        """
                        SELECT COUNT(*)
                        FROM outbound_request_items
                        WHERE outbound_id = ?
                        """,
                        Integer.class,
                        outboundId
                );

        Integer fefoQuantity =
                jdbcTemplate.queryForObject(
                        """
                        SELECT requested_qty
                        FROM outbound_request_items
                        WHERE outbound_id = ?
                          AND item_id = ?
                        """,
                        Integer.class,
                        outboundId,
                        fefoItemId
                );

        Integer fifoQuantity =
                jdbcTemplate.queryForObject(
                        """
                        SELECT requested_qty
                        FROM outbound_request_items
                        WHERE outbound_id = ?
                          AND item_id = ?
                        """,
                        Integer.class,
                        outboundId,
                        fifoItemId
                );

        assertEquals(1, requestCount);
        assertEquals(2, itemCount);
        assertEquals(45, fefoQuantity);
        assertEquals(30, fifoQuantity);
    }


    // 테스트 13. 등록 후 재고 유지
    @Test
    void stockUnchangedAfterHttpPostTest()
            throws Exception {

        preparePostTestData();

        assertInitialStockUnchanged();

        Long outboundId = createOutboundByHttp();

        assertInitialStockUnchanged();

        assertNoStockMovements(outboundId);
    }


    // 테스트 14. 등록 후 상세 조회
    @Test
    void createAndGetDetailHttpTest()
            throws Exception {

        preparePostTestData();

        Long outboundId = createOutboundByHttp();

        HttpResponse<String> response =
                sendGet(
                        BASE_PATH + "/" + outboundId
                );

        assertHttpResponse(response, 200, true);

        Number responseId = JsonPath.read(
                response.body(),
                "$.data.outboundId"
        );

        assertEquals(
                outboundId.longValue(),
                responseId.longValue()
        );

        assertEquals(
                "PENDING",
                JsonPath.read(
                        response.body(),
                        "$.data.status"
                )
        );

        assertEquals(
                POST_PURPOSE,
                JsonPath.read(
                        response.body(),
                        "$.data.usagePurpose"
                )
        );

        assertMultipleItems(response);
    }


    // 테스트 15. 등록 후 목록 조회
    @Test
    void createAndGetListHttpTest()
            throws Exception {

        preparePostTestData();

        Long outboundId = createOutboundByHttp();

        HttpResponse<String> response =
                sendGet(BASE_PATH);

        assertHttpResponse(response, 200, true);

        List<Number> outboundIds =
                JsonPath.read(
                        response.body(),
                        "$.data[*].outboundId"
                );

        assertTrue(
                outboundIds.stream().anyMatch(
                        id -> id.longValue()
                                == outboundId.longValue()
                )
        );

        List<Number> departmentIds =
                JsonPath.read(
                        response.body(),
                        "$.data[*].departmentId"
                );

        assertTrue(
                departmentIds.stream().allMatch(
                        id -> id.longValue()
                                == departmentId.longValue()
                )
        );
    }


    // ========================================
    // STEP 104. HTTP PATCH 출고 취소 테스트
    // ========================================

    // 테스트 16. 본인 출고 요청 취소
    @Test
    void cancelOwnOutboundHttpTest()
            throws Exception {

        preparePostTestData();

        Long outboundId = createOutboundByHttp();

        assertEquals(
                "PENDING",
                getOutboundStatus(outboundId)
        );

        HttpResponse<String> response =
                cancelOutboundByHttp(outboundId);

        assertHttpResponse(response, 200, true);

        assertEquals(
                "출고 요청 취소 성공",
                JsonPath.read(
                        response.body(),
                        "$.message"
                )
        );

        assertEquals(
                "CANCELLED",
                getOutboundStatus(outboundId)
        );
    }


    // 테스트 17. 취소 상태 및 취소 시간
    @Test
    void cancelledStatusAndTimestampHttpTest()
            throws Exception {

        preparePostTestData();

        Long outboundId = createOutboundByHttp();

        assertNull(
                getCancelledAt(outboundId)
        );

        HttpResponse<String> cancelResponse =
                cancelOutboundByHttp(outboundId);

        assertHttpResponse(
                cancelResponse,
                200,
                true
        );

        assertEquals(
                "CANCELLED",
                getOutboundStatus(outboundId)
        );

        assertNotNull(
                getCancelledAt(outboundId)
        );

        HttpResponse<String> detailResponse =
                sendGet(
                        BASE_PATH + "/" + outboundId
                );

        assertHttpResponse(
                detailResponse,
                200,
                true
        );

        assertEquals(
                "CANCELLED",
                JsonPath.read(
                        detailResponse.body(),
                        "$.data.status"
                )
        );

        assertNotNull(
                JsonPath.read(
                        detailResponse.body(),
                        "$.data.cancelledAt"
                )
        );

        assertMultipleItems(detailResponse);
    }


    // 테스트 18. 취소 후 재고 유지
    @Test
    void stockUnchangedAfterCancelHttpTest()
            throws Exception {

        preparePostTestData();

        Long outboundId = createOutboundByHttp();

        assertInitialStockUnchanged();

        HttpResponse<String> response =
                cancelOutboundByHttp(outboundId);

        assertHttpResponse(response, 200, true);

        assertEquals(
                "CANCELLED",
                getOutboundStatus(outboundId)
        );

        assertInitialStockUnchanged();

        assertNoStockMovements(outboundId);

        Integer itemCount =
                jdbcTemplate.queryForObject(
                        """
                        SELECT COUNT(*)
                        FROM outbound_request_items
                        WHERE outbound_id = ?
                        """,
                        Integer.class,
                        outboundId
                );

        assertEquals(2, itemCount);
    }


    // 테스트 19. 중복 취소 차단
    @Test
    void duplicateCancelDeniedHttpTest()
            throws Exception {

        preparePostTestData();

        Long outboundId = createOutboundByHttp();

        HttpResponse<String> firstResponse =
                cancelOutboundByHttp(outboundId);

        assertHttpResponse(
                firstResponse,
                200,
                true
        );

        Timestamp firstCancelledAt =
                getCancelledAt(outboundId);

        assertNotNull(firstCancelledAt);

        HttpResponse<String> secondResponse =
                cancelOutboundByHttp(outboundId);

        assertHttpResponse(
                secondResponse,
                409,
                false
        );

        assertEquals(
                "CANCELLED",
                getOutboundStatus(outboundId)
        );

        assertEquals(
                firstCancelledAt,
                getCancelledAt(outboundId)
        );

        assertInitialStockUnchanged();

        assertNoStockMovements(outboundId);
    }


    // 테스트 20. 다른 사용자의 취소 차단
    @Test
    void otherUserCancelDeniedHttpTest()
            throws Exception {

        preparePostTestData();

        Long outboundId = createOutboundByHttp();

        Long anotherUserId =
                createUser(departmentId);

        assertNotEquals(
                requesterId,
                anotherUserId
        );

        currentUserProvider.setCurrentUser(
                new CurrentUser(
                        anotherUserId,
                        departmentId,
                        "ROLE_STAFF"
                )
        );

        HttpResponse<String> response =
                cancelOutboundByHttp(outboundId);

        assertHttpResponse(
                response,
                400,
                false
        );

        String message = JsonPath.read(
                response.body(),
                "$.message"
        );

        assertNotNull(message);
        assertFalse(message.isBlank());

        assertEquals(
                "PENDING",
                getOutboundStatus(outboundId)
        );

        assertNull(
                getCancelledAt(outboundId)
        );

        assertInitialStockUnchanged();

        assertNoStockMovements(outboundId);
    }


    // ========================================
    // STEP 105. 잘못된 출고 요청 검증
    // ========================================

    // 테스트 21.
    // 복수 품목 중 한 품목의 재고 부족
    @Test
    void insufficientStockHttpTest()
            throws Exception {

        preparePostTestData();

        String json = """
                {
                    "usagePurpose": "재고 부족 테스트",
                    "items": [
                        {
                            "itemId": %d,
                            "requestedQty": 45
                        },
                        {
                            "itemId": %d,
                            "requestedQty": 101
                        }
                    ]
                }
                """.formatted(
                        fefoItemId,
                        fifoItemId
                );

        assertRejectedPost(json, 409);

        assertInitialStockUnchanged();

        System.out.println(
                "복수 품목 재고 부족 요청 전체 차단 성공!"
        );
    }


    // 테스트 22.
    // 출고 목적 미입력
    @Test
    void emptyUsagePurposeHttpTest()
            throws Exception {

        preparePostTestData();

        String json = """
                {
                    "usagePurpose": "",
                    "items": [
                        {
                            "itemId": %d,
                            "requestedQty": 10
                        }
                    ]
                }
                """.formatted(fefoItemId);

        assertRejectedPost(json, 400);

        assertInitialStockUnchanged();

        System.out.println(
                "출고 목적 미입력 차단 성공!"
        );
    }


    // 테스트 23.
    // 출고 품목 미입력
    @Test
    void emptyItemsHttpTest()
            throws Exception {

        preparePostTestData();

        String json = """
                {
                    "usagePurpose": "빈 품목 테스트",
                    "items": []
                }
                """;

        assertRejectedPost(json, 400);

        assertInitialStockUnchanged();

        System.out.println(
                "출고 품목 미입력 차단 성공!"
        );
    }


    // 테스트 24.
    // 출고 수량 0 입력
    @Test
    void zeroQuantityHttpTest()
            throws Exception {

        preparePostTestData();

        String json = singleItemRequestJson(
                fefoItemId,
                0
        );

        assertRejectedPost(json, 400);

        assertInitialStockUnchanged();

        System.out.println(
                "출고 수량 0 입력 차단 성공!"
        );
    }


    // 테스트 25.
    // 음수 출고 수량 입력
    @Test
    void negativeQuantityHttpTest()
            throws Exception {

        preparePostTestData();

        String json = singleItemRequestJson(
                fefoItemId,
                -10
        );

        assertRejectedPost(json, 400);

        assertInitialStockUnchanged();

        System.out.println(
                "음수 출고 수량 차단 성공!"
        );
    }


    // 테스트 26.
    // 동일 품목 중복 출고 요청
    @Test
    void duplicateItemHttpTest()
            throws Exception {

        preparePostTestData();

        String json = """
                {
                    "usagePurpose": "중복 품목 테스트",
                    "items": [
                        {
                            "itemId": %d,
                            "requestedQty": 10
                        },
                        {
                            "itemId": %d,
                            "requestedQty": 20
                        }
                    ]
                }
                """.formatted(
                        fefoItemId,
                        fefoItemId
                );

        assertRejectedPost(json, 400);

        assertInitialStockUnchanged();

        System.out.println(
                "동일 품목 중복 요청 차단 성공!"
        );
    }


    // 테스트 27.
    // 존재하지 않는 품목 요청
    @Test
    void nonexistentItemHttpTest()
            throws Exception {

        preparePostTestData();

        Long nonexistentItemId =
                jdbcTemplate.queryForObject(
                        """
                        SELECT COALESCE(MAX(item_id), 0) + 1
                        FROM items
                        """,
                        Long.class
                );

        assertNotNull(nonexistentItemId);

        Integer existingCount =
                jdbcTemplate.queryForObject(
                        """
                        SELECT COUNT(*)
                        FROM items
                        WHERE item_id = ?
                        """,
                        Integer.class,
                        nonexistentItemId
                );

        assertEquals(0, existingCount);

        String json = singleItemRequestJson(
                nonexistentItemId,
                10
        );

        assertRejectedPost(json, 400);

        assertInitialStockUnchanged();

        System.out.println(
                "존재하지 않는 품목 요청 차단 성공!"
        );
    }


    // 테스트 28.
    // 타 부서 품목 출고 요청
    @Test
    void otherDepartmentItemHttpTest()
            throws Exception {

        preparePostTestData();

        otherItemId =
                createItem(otherDepartmentId, false);

        createLot(otherItemId, false, 80);

        String json = """
                {
                    "usagePurpose": "타 부서 품목 요청 테스트",
                    "items": [
                        {
                            "itemId": %d,
                            "requestedQty": 10
                        },
                        {
                            "itemId": %d,
                            "requestedQty": 20
                        }
                    ]
                }
                """.formatted(
                        fefoItemId,
                        otherItemId
                );

        assertRejectedPost(json, 400);

        assertInitialStockUnchanged();

        assertEquals(
                80L,
                getStockQuantity(otherItemId)
        );

        System.out.println(
                "타 부서 품목 출고 요청 차단 성공!"
        );
    }


    // 테스트 29.
    // 유통기한 만료 LOT 출고 요청
    @Test
    void expiredStockHttpTest()
            throws Exception {

        preparePostTestData();

        // 정상 LOT 120개를 모두 만료 상태로 변경
        jdbcTemplate.update(
                """
                UPDATE inventory_lots
                SET expiration_date =
                    DATE_SUB(CURRENT_DATE, INTERVAL 1 DAY)
                WHERE item_id = ?
                """,
                fefoItemId
        );

        // 물리적 재고는 여전히 120개
        assertEquals(
                120L,
                getStockQuantity(fefoItemId)
        );

        Integer validLotCount =
                jdbcTemplate.queryForObject(
                        """
                        SELECT COUNT(*)
                        FROM inventory_lots
                        WHERE item_id = ?
                          AND quantity > 0
                          AND expiration_date >= CURRENT_DATE
                        """,
                        Integer.class,
                        fefoItemId
                );

        assertEquals(0, validLotCount);

        String json = singleItemRequestJson(
                fefoItemId,
                10
        );

        assertRejectedPost(json, 409);

        assertInitialStockUnchanged();

        System.out.println(
                "유통기한 만료 재고 출고 차단 성공!"
        );
    }


    // 테스트 30.
    // 잘못된 JSON 형식 요청
    @Test
    void malformedJsonHttpTest()
            throws Exception {

        preparePostTestData();

        // 의도적으로 닫는 중괄호와 대괄호 누락
        String json = """
                {
                    "usagePurpose": "잘못된 JSON 테스트",
                    "items": [
                        {
                            "itemId": %d,
                            "requestedQty": 10
                """.formatted(fefoItemId);

        assertRejectedPost(json, 400);

        assertInitialStockUnchanged();

        System.out.println(
                "잘못된 JSON 요청 차단 성공!"
        );
    }

    // ========================================
    // STEP 106. 부서별 접근 권한 종합 검증
    // ========================================

    private void loginAsManager(Long managerId) {
        currentUserProvider.setCurrentUser(
                new CurrentUser(managerId, departmentId, "ROLE_MANAGER")
        );
    }

    // 테스트 31. 부서장 소속 부서 목록 조회
    @Test
    void managerDepartmentScopeHttpTest() throws Exception {
        prepareTestData();
        Long managerId = createUser(departmentId, "ROLE_MANAGER");
        loginAsManager(managerId);

        HttpResponse<String> response = sendGet(BASE_PATH);
        assertHttpResponse(response, 200, true);

        List<Number> outboundIds = JsonPath.read(response.body(), "$.data[*].outboundId");
        List<Number> departmentIds = JsonPath.read(response.body(), "$.data[*].departmentId");
        assertTrue(outboundIds.stream().anyMatch(id -> id.longValue() == ownOutboundId.longValue()));
        assertFalse(outboundIds.stream().anyMatch(id -> id.longValue() == otherOutboundId.longValue()));
        assertTrue(departmentIds.stream().allMatch(id -> id.longValue() == departmentId.longValue()));
    }

    // 테스트 32. 부서장 타 부서 상세 조회 차단
    @Test
    void managerOtherDepartmentDetailDeniedHttpTest() throws Exception {
        prepareTestData();
        loginAsManager(createUser(departmentId, "ROLE_MANAGER"));

        HttpResponse<String> response = sendGet(BASE_PATH + "/" + otherOutboundId);
        assertHttpResponse(response, 400, false);
        assertEquals("PENDING", getOutboundStatus(otherOutboundId));
    }

    // 테스트 33. 부서장 복수 품목 출고 요청 등록
    @Test
    void managerCreateOutboundHttpTest() throws Exception {
        preparePostTestData();
        Long managerId = createUser(departmentId, "ROLE_MANAGER");
        loginAsManager(managerId);

        HttpResponse<String> response = sendPost(BASE_PATH, validPostRequestJson());
        assertHttpResponse(response, 201, true);
        assertMultipleItems(response);
        Number id = JsonPath.read(response.body(), "$.data.outboundId");
        Number actor = JsonPath.read(response.body(), "$.data.requesterId");
        assertEquals(managerId.longValue(), actor.longValue());
        assertEquals("PENDING", getOutboundStatus(id.longValue()));
        Long storedRequester = jdbcTemplate.queryForObject(
                "SELECT requester_id FROM outbound_requests WHERE outbound_id = ?",
                Long.class, id.longValue());
        assertEquals(managerId, storedRequester);
        assertInitialStockUnchanged();
        assertNoStockMovements(id.longValue());
    }

    // 테스트 34. 부서장 본인 출고 요청 취소
    @Test
    void managerCancelOwnOutboundHttpTest() throws Exception {
        preparePostTestData();
        loginAsManager(createUser(departmentId, "ROLE_MANAGER"));
        Long outboundId = createOutboundByHttp();

        assertHttpResponse(cancelOutboundByHttp(outboundId), 200, true);
        assertEquals("CANCELLED", getOutboundStatus(outboundId));
        assertNotNull(getCancelledAt(outboundId));
        assertInitialStockUnchanged();
        assertNoStockMovements(outboundId);
    }

    // 테스트 35. 임원 타 부서 상세 조회
    @Test
    void directorOtherDepartmentDetailHttpTest() throws Exception {
        prepareTestData();
        loginAsDirector();
        HttpResponse<String> response = sendGet(BASE_PATH + "/" + otherOutboundId);
        assertHttpResponse(response, 200, true);
        Number id = JsonPath.read(response.body(), "$.data.outboundId");
        Number dept = JsonPath.read(response.body(), "$.data.departmentId");
        assertEquals(otherOutboundId.longValue(), id.longValue());
        assertEquals(otherDepartmentId.longValue(), dept.longValue());
    }

    // 테스트 36. 임원 출고 요청 등록 차단
    @Test
    void directorCreateDeniedHttpTest() throws Exception {
        preparePostTestData();
        loginAsDirector();
        assertRejectedPost(validPostRequestJson(), 403);
        assertInitialStockUnchanged();
    }

    // 테스트 37. 임원 출고 요청 취소 차단
    @Test
    void directorCancelDeniedHttpTest() throws Exception {
        preparePostTestData();
        Long outboundId = createOutboundByHttp();
        loginAsDirector();
        assertHttpResponse(cancelOutboundByHttp(outboundId), 403, false);
        assertEquals("PENDING", getOutboundStatus(outboundId));
        assertNull(getCancelledAt(outboundId));
        assertInitialStockUnchanged();
        assertNoStockMovements(outboundId);
    }

    // 테스트 38. 시스템 관리자 출고 등록 차단
    @Test
    void adminCreateDeniedHttpTest() throws Exception {
        preparePostTestData();
        loginAsAdmin();
        assertRejectedPost(validPostRequestJson(), 403);
        assertInitialStockUnchanged();
    }

    // 테스트 39. 미인증 사용자 출고 등록 차단
    @Test
    void unauthenticatedCreateDeniedHttpTest() throws Exception {
        preparePostTestData();
        currentUserProvider.clear();
        assertRejectedPost(validPostRequestJson(), 401);
        assertInitialStockUnchanged();
    }

    // 테스트 40. 소속 부서가 없는 사용자 접근 차단
    @Test
    void missingDepartmentDeniedHttpTest() throws Exception {
        preparePostTestData();
        currentUserProvider.setCurrentUser(new CurrentUser(requesterId, null, "ROLE_STAFF"));
        assertHttpResponse(sendGet(BASE_PATH), 403, false);
        assertRejectedPost(validPostRequestJson(), 403);
        assertInitialStockUnchanged();
    }
}
