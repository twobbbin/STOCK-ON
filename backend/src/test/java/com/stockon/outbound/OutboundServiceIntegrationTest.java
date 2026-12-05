
package com.stockon.outbound;

import com.stockon.common.exception.BusinessException;
import com.stockon.common.exception.ErrorCode;
import com.stockon.outbound.domain.OutboundStatus;
import com.stockon.outbound.dto.OutboundCreateRequest;
import com.stockon.outbound.dto.OutboundDetailResponse;
import com.stockon.outbound.dto.OutboundItemRequest;
import com.stockon.outbound.dto.OutboundResponse;
import com.stockon.outbound.service.OutboundService;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
@Transactional
class OutboundServiceIntegrationTest {

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private OutboundService outboundService;

    private Long departmentId;
    private Long otherDepartmentId;

    private Long requesterId;
    private Long otherRequesterId;

    private Long fefoItemId;
    private Long fifoItemId;
    private Long otherItemId;


    // 테스트 데이터 생성
    @BeforeEach
    void setUp() {

        departmentId = findDepartmentId("LIVING");

        otherDepartmentId =
                findDepartmentId("COSMETIC");

        requesterId = createUser(departmentId);

        otherRequesterId =
                createUser(otherDepartmentId);

        fefoItemId = createItem(
                departmentId,
                true
        );

        fifoItemId = createItem(
                departmentId,
                false
        );

        otherItemId = createItem(
                otherDepartmentId,
                false
        );

        createLot(fefoItemId, true, 120);
        createLot(fifoItemId, false, 100);
        createLot(otherItemId, false, 80);
    }


    // 부서 ID 조회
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


    // 테스트 사용자 생성
    private Long createUser(Long userDepartmentId) {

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
                "출고 테스트 사용자",
                "EMP-" + suffix,
                "ROLE_STAFF"
        );

        return jdbcTemplate.queryForObject(
                """
                SELECT user_id
                FROM users
                WHERE login_id = ?
                """,
                Long.class,
                loginId
        );
    }


    // 테스트 품목 생성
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
                "출고 요청 테스트 품목",
                "TEST",
                "EA",
                hasExpiration,
                10,
                1000
        );

        return jdbcTemplate.queryForObject(
                """
                SELECT item_id
                FROM items
                WHERE item_code = ?
                """,
                Long.class,
                itemCode
        );
    }


    // 테스트 LOT 생성
    private void createLot(
            Long itemId,
            boolean hasExpiration,
            int quantity
    ) {

        String lotNumber = "LOT-" + UUID.randomUUID()
                .toString()
                .substring(0, 12);

        Integer expirationDays =
                hasExpiration ? 90 : null;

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


    // 출고 요청 품목 DTO 생성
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


    // 출고 요청 DTO 생성
    private OutboundCreateRequest createRequest(
            OutboundItemRequest... items
    ) {

        OutboundCreateRequest request =
                new OutboundCreateRequest();

        request.setUsagePurpose("출고 Service 통합 테스트");
        request.setItems(List.of(items));

        return request;
    }


    // 기본 출고 요청 등록
    private OutboundDetailResponse createDefaultOutbound() {

        return outboundService.createOutboundRequest(
                departmentId,
                requesterId,
                createRequest(
                        createItemRequest(fefoItemId, 45),
                        createItemRequest(fifoItemId, 30)
                )
        );
    }


    // 요청자별 출고 문서 개수 조회
    private int getOutboundCount(Long userId) {

        return jdbcTemplate.queryForObject(
                """
                SELECT COUNT(*)
                FROM outbound_requests
                WHERE requester_id = ?
                """,
                Integer.class,
                userId
        );
    }


    // 품목별 전체 재고 조회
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


    // 1. 복수 품목 출고 요청 등록
    @Test
    void createMultipleItemsTest() {

        OutboundDetailResponse response =
                createDefaultOutbound();

        assertNotNull(response.getOutboundId());

        assertNotNull(response.getRequestNo());

        assertTrue(
                response.getRequestNo().startsWith("OUT-")
        );

        assertEquals(
                OutboundStatus.PENDING,
                response.getStatus()
        );

        assertEquals(
                departmentId,
                response.getDepartmentId()
        );

        assertEquals(
                requesterId,
                response.getRequesterId()
        );

        assertEquals(2, response.getItemCount());

        assertEquals(2, response.getItems().size());

        assertEquals(
                75,
                response.getItems()
                        .stream()
                        .mapToInt(
                                item -> item.getRequestedQty()
                        )
                        .sum()
        );

        assertEquals(1, getOutboundCount(requesterId));

        System.out.println("복수 품목 출고 요청 등록 성공!");
    }


    // 2. 요청 등록 시 실제 재고 유지
    @Test
    void stockUnchangedAfterRequestTest() {

        createDefaultOutbound();

        assertEquals(
                120L,
                getStockQuantity(fefoItemId)
        );

        assertEquals(
                100L,
                getStockQuantity(fifoItemId)
        );

        System.out.println("승인 대기 상태 재고 유지 성공!");
    }


    // 3. 동일 품목 중복 요청 방지
    @Test
    void duplicateItemTest() {

        OutboundCreateRequest request = createRequest(
                createItemRequest(fefoItemId, 10),
                createItemRequest(fefoItemId, 20)
        );

        assertThrows(
                IllegalArgumentException.class,
                () -> outboundService.createOutboundRequest(
                        departmentId,
                        requesterId,
                        request
                )
        );

        assertEquals(0, getOutboundCount(requesterId));

        System.out.println("동일 품목 중복 요청 방지 성공!");
    }


    // 4. 재고 부족 출고 요청 방지
    @Test
    void insufficientStockTest() {

        OutboundCreateRequest request = createRequest(
                createItemRequest(fefoItemId, 121)
        );

        BusinessException exception = assertThrows(
                BusinessException.class,
                () -> outboundService.createOutboundRequest(
                        departmentId,
                        requesterId,
                        request
                )
        );

        assertEquals(ErrorCode.INSUFFICIENT_STOCK, exception.getErrorCode());

        assertEquals(0, getOutboundCount(requesterId));

        assertEquals(
                120L,
                getStockQuantity(fefoItemId)
        );

        System.out.println("재고 부족 요청 방지 성공!");
    }


    // 5. 다른 부서 품목 요청 방지
    @Test
    void invalidDepartmentItemTest() {

        OutboundCreateRequest request = createRequest(
                createItemRequest(otherItemId, 10)
        );

        BusinessException error = assertThrows(
                BusinessException.class,
                () -> outboundService.createOutboundRequest(
                        departmentId,
                        requesterId,
                        request
                )
        );

        assertEquals(ErrorCode.ACCESS_DENIED, error.getErrorCode());

        assertEquals(0, getOutboundCount(requesterId));

        System.out.println("타 부서 품목 요청 방지 성공!");
    }


    // 6. 부서별 출고 요청 목록 조회
    @Test
    void findByDepartmentTest() {

        OutboundDetailResponse ownRequest =
                createDefaultOutbound();

        OutboundDetailResponse otherRequest =
                outboundService.createOutboundRequest(
                        otherDepartmentId,
                        otherRequesterId,
                        createRequest(
                                createItemRequest(otherItemId, 10)
                        )
                );

        List<OutboundResponse> responses =
                outboundService.getOutboundRequests(
                        departmentId
                );

        assertTrue(
                responses.stream().anyMatch(
                        response -> ownRequest.getOutboundId()
                                .equals(response.getOutboundId())
                )
        );

        assertFalse(
                responses.stream().anyMatch(
                        response -> otherRequest.getOutboundId()
                                .equals(response.getOutboundId())
                )
        );

        assertTrue(
                responses.stream().allMatch(
                        response -> departmentId.equals(
                                response.getDepartmentId()
                        )
                )
        );

        System.out.println("부서별 출고 목록 조회 성공!");
    }


    // 7. 전체 출고 요청 목록 조회
    @Test
    void findAllOutboundTest() {

        OutboundDetailResponse ownRequest =
                createDefaultOutbound();

        OutboundDetailResponse otherRequest =
                outboundService.createOutboundRequest(
                        otherDepartmentId,
                        otherRequesterId,
                        createRequest(
                                createItemRequest(otherItemId, 10)
                        )
                );

        List<OutboundResponse> responses =
                outboundService.getAllOutboundRequests();

        assertTrue(
                responses.stream().anyMatch(
                        response -> ownRequest.getOutboundId()
                                .equals(response.getOutboundId())
                )
        );

        assertTrue(
                responses.stream().anyMatch(
                        response -> otherRequest.getOutboundId()
                                .equals(response.getOutboundId())
                )
        );

        System.out.println("전체 출고 목록 조회 성공!");
    }


    // 8. 출고 상세 조회
    @Test
    void findDetailTest() {

        OutboundDetailResponse created =
                createDefaultOutbound();

        OutboundDetailResponse response =
                outboundService.getOutboundDetail(
                        created.getOutboundId(),
                        departmentId
                );

        assertEquals(
                created.getOutboundId(),
                response.getOutboundId()
        );

        assertEquals(2, response.getItems().size());

        assertTrue(
                response.getItems().stream().anyMatch(
                        item -> fefoItemId.equals(item.getItemId())
                                && item.getRequestedQty() == 45
                )
        );

        assertTrue(
                response.getItems().stream().anyMatch(
                        item -> fifoItemId.equals(item.getItemId())
                                && item.getRequestedQty() == 30
                )
        );

        System.out.println("출고 상세 조회 성공!");
    }


    // 9. 다른 부서 출고 상세 조회 방지
    @Test
    void invalidDepartmentDetailTest() {

        OutboundDetailResponse created =
                createDefaultOutbound();

        assertThrows(
                IllegalArgumentException.class,
                () -> outboundService.getOutboundDetail(
                        created.getOutboundId(),
                        otherDepartmentId
                )
        );

        System.out.println("타 부서 출고 상세 조회 방지 성공!");
    }


    // 10. 본인 출고 요청 취소
    @Test
    void cancelOutboundTest() {

        OutboundDetailResponse created =
                createDefaultOutbound();

        outboundService.cancelOutboundRequest(
                created.getOutboundId(),
                requesterId
        );

        OutboundDetailResponse cancelled =
                outboundService.getOutboundDetail(
                        created.getOutboundId(),
                        departmentId
                );

        assertEquals(
                OutboundStatus.CANCELLED,
                cancelled.getStatus()
        );

        assertNotNull(cancelled.getCancelledAt());

        assertEquals(
                120L,
                getStockQuantity(fefoItemId)
        );

        assertEquals(
                100L,
                getStockQuantity(fifoItemId)
        );

        System.out.println("본인 출고 요청 취소 성공!");
    }


    // 11. 다른 사용자의 출고 요청 취소 방지
    @Test
    void invalidRequesterCancelTest() {

        OutboundDetailResponse created =
                createDefaultOutbound();

        assertThrows(
                IllegalArgumentException.class,
                () -> outboundService.cancelOutboundRequest(
                        created.getOutboundId(),
                        otherRequesterId
                )
        );

        OutboundDetailResponse response =
                outboundService.getOutboundDetail(
                        created.getOutboundId(),
                        departmentId
                );

        assertEquals(
                OutboundStatus.PENDING,
                response.getStatus()
        );

        System.out.println("다른 사용자 요청 취소 방지 성공!");
    }


    // 12. 이미 취소된 출고 요청 재취소 방지
    @Test
    void duplicateCancelTest() {

        OutboundDetailResponse created =
                createDefaultOutbound();

        outboundService.cancelOutboundRequest(
                created.getOutboundId(),
                requesterId
        );

        assertThrows(
                IllegalStateException.class,
                () -> outboundService.cancelOutboundRequest(
                        created.getOutboundId(),
                        requesterId
                )
        );

        System.out.println("출고 요청 중복 취소 방지 성공!");
    }


    // 13. 복수 품목 중 하나라도 재고 부족 시 등록 방지
    @Test
    void multipleItemsValidationTest() {

        OutboundCreateRequest request = createRequest(
                createItemRequest(fefoItemId, 45),
                createItemRequest(fifoItemId, 101)
        );

        BusinessException exception = assertThrows(
                BusinessException.class,
                () -> outboundService.createOutboundRequest(
                        departmentId,
                        requesterId,
                        request
                )
        );

        assertEquals(ErrorCode.INSUFFICIENT_STOCK, exception.getErrorCode());

        assertEquals(0, getOutboundCount(requesterId));

        assertEquals(
                120L,
                getStockQuantity(fefoItemId)
        );

        assertEquals(
                100L,
                getStockQuantity(fifoItemId)
        );

        System.out.println("복수 품목 전체 사전 검증 성공!");
    }
}
