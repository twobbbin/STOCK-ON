
package com.stockon.outbound;

import com.stockon.outbound.domain.OutboundRequestItem;
import com.stockon.outbound.domain.OutboundStatus;
import com.stockon.outbound.dto.OutboundCreateRequest;
import com.stockon.outbound.dto.OutboundDetailResponse;
import com.stockon.outbound.dto.OutboundItemRequest;
import com.stockon.outbound.service.OutboundService;
import com.stockon.outbound.service.OutboundStockService;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.test.util.AopTestUtils;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.util.List;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicInteger;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@SpringBootTest
class OutboundRollbackIntegrationTest {

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private OutboundService outboundService;

    @MockitoSpyBean
    private OutboundStockService outboundStockService;

    // Spring 프록시 내부의 실제 Mockito Spy 객체
    private OutboundStockService stockServiceSpy;

    private Long departmentId;
    private Long requesterId;
    private Long approverId;

    private Long fefoItemId;
    private Long fifoItemId;

    private Long outboundId;


    // 1. 테스트 데이터 생성
    @BeforeEach
    void setUp() {

        // Spring 트랜잭션 프록시 내부의 Spy 객체 획득
        stockServiceSpy =
                AopTestUtils.getUltimateTargetObject(
                        outboundStockService
                );

        // Mockito Spy 객체인지 확인
        assertTrue(
                mockingDetails(stockServiceSpy).isSpy(),
                "Mockito Spy 객체를 가져오지 못했습니다."
        );

        departmentId = jdbcTemplate.queryForObject(
                """
                SELECT department_id
                FROM departments
                WHERE dept_code = 'LIVING'
                """,
                Long.class
        );

        requesterId = createUser("ROLE_STAFF");
        approverId = createUser("ROLE_MANAGER");

        fefoItemId = createItem(true);
        fifoItemId = createItem(false);


        // FEFO 테스트 LOT
        createLot(fefoItemId, "LOT-A001", 50, 90, 20);
        createLot(fefoItemId, "LOT-A002", 30, 30, 10);
        createLot(fefoItemId, "LOT-A003", 40, 60, 15);


        // FIFO 테스트 LOT
        createLot(fifoItemId, "LOT-B001", 50, null, 5);
        createLot(fifoItemId, "LOT-B002", 30, null, 20);
        createLot(fifoItemId, "LOT-B003", 40, null, 10);
    }


    // 2. 테스트 종료 후 데이터 정리
    @AfterEach
    void cleanUp() {

        if (outboundId != null) {

            // 재고 이동 이력 삭제
            jdbcTemplate.update(
                    """
                    DELETE im
                    FROM inventory_movements im
                    JOIN outbound_lot_details d
                      ON im.detail_id = d.detail_id
                    JOIN outbound_request_items ori
                      ON d.or_item_id = ori.or_item_id
                    WHERE ori.outbound_id = ?
                    """,
                    outboundId
            );


            // 출고 LOT 상세 삭제
            jdbcTemplate.update(
                    """
                    DELETE d
                    FROM outbound_lot_details d
                    JOIN outbound_request_items ori
                      ON d.or_item_id = ori.or_item_id
                    WHERE ori.outbound_id = ?
                    """,
                    outboundId
            );


            // 출고 요청 품목 삭제
            jdbcTemplate.update(
                    """
                    DELETE FROM outbound_request_items
                    WHERE outbound_id = ?
                    """,
                    outboundId
            );


            // 출고 요청 문서 삭제
            jdbcTemplate.update(
                    """
                    DELETE FROM outbound_requests
                    WHERE outbound_id = ?
                    """,
                    outboundId
            );
        }


        // 테스트 LOT 및 품목 삭제
        deleteTestItem(fefoItemId);
        deleteTestItem(fifoItemId);


        // 테스트 사용자 삭제
        if (requesterId != null) {

            jdbcTemplate.update(
                    """
                    DELETE FROM users
                    WHERE user_id = ?
                    """,
                    requesterId
            );
        }

        if (approverId != null) {

            jdbcTemplate.update(
                    """
                    DELETE FROM users
                    WHERE user_id = ?
                    """,
                    approverId
            );
        }

        System.out.println(
                "롤백 테스트 데이터 정리 완료!"
        );
    }


    // 테스트 LOT 및 품목 삭제
    private void deleteTestItem(Long itemId) {

        if (itemId == null) {
            return;
        }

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


    // 3. 테스트 사용자 생성
    private Long createUser(String role) {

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
                departmentId,
                loginId,
                "TEST_ONLY_NOT_FOR_LOGIN",
                "출고 롤백 테스트 사용자",
                "EMP-" + suffix,
                role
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


    // 4. 테스트 품목 생성
    private Long createItem(boolean hasExpiration) {

        String itemCode = "TEST-" + UUID.randomUUID();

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
                departmentId,
                itemCode,
                hasExpiration ? "FEFO 롤백 테스트"
                              : "FIFO 롤백 테스트",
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


    // 5. 테스트 LOT 생성
    private void createLot(
            Long itemId,
            String lotNumber,
            int quantity,
            Integer expirationDays,
            int receivedDaysAgo
    ) {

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
                    DATE_SUB(NOW(3), INTERVAL ? DAY),
                    0
                )
                """,
                itemId,
                lotNumber,
                expirationDays,
                quantity,
                receivedDaysAgo
        );
    }


    // 6. 출고 요청 품목 DTO 생성
    private OutboundItemRequest createItemRequest(
            Long itemId,
            int requestedQty
    ) {

        OutboundItemRequest item =
                new OutboundItemRequest();

        item.setItemId(itemId);
        item.setRequestedQty(requestedQty);

        return item;
    }


    // 7. 복수 품목 출고 요청 등록
    private void createOutbound() {

        OutboundCreateRequest request =
                new OutboundCreateRequest();

        request.setUsagePurpose(
                "출고 트랜잭션 롤백 테스트"
        );

        request.setItems(
                List.of(
                        createItemRequest(fefoItemId, 45),
                        createItemRequest(fifoItemId, 45)
                )
        );

        OutboundDetailResponse created =
                outboundService.createOutboundRequest(
                        departmentId,
                        requesterId,
                        request
                );

        outboundId = created.getOutboundId();

        assertNotNull(outboundId);

        assertEquals(
                OutboundStatus.PENDING,
                created.getStatus()
        );
    }


    // 8. 품목별 전체 재고 조회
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


    // 9. 개별 LOT 재고 조회
    private int getLotQuantity(
            Long itemId,
            String lotNumber
    ) {

        return jdbcTemplate.queryForObject(
                """
                SELECT quantity
                FROM inventory_lots
                WHERE item_id = ?
                  AND lot_number = ?
                """,
                Integer.class,
                itemId,
                lotNumber
        );
    }


    // 10. LOT version 합계 조회
    private long getVersionSum(Long itemId) {

        return jdbcTemplate.queryForObject(
                """
                SELECT COALESCE(SUM(version), 0)
                FROM inventory_lots
                WHERE item_id = ?
                """,
                Long.class,
                itemId
        );
    }


    // 11. 출고 LOT 상세 개수 조회
    private int getDetailCount() {

        return jdbcTemplate.queryForObject(
                """
                SELECT COUNT(*)
                FROM outbound_lot_details d
                JOIN outbound_request_items ori
                  ON d.or_item_id = ori.or_item_id
                WHERE ori.outbound_id = ?
                """,
                Integer.class,
                outboundId
        );
    }


    // 12. 재고 이동 이력 개수 조회
    private int getMovementCount() {

        return jdbcTemplate.queryForObject(
                """
                SELECT COUNT(*)
                FROM inventory_movements im
                JOIN outbound_lot_details d
                  ON im.detail_id = d.detail_id
                JOIN outbound_request_items ori
                  ON d.or_item_id = ori.or_item_id
                WHERE ori.outbound_id = ?
                """,
                Integer.class,
                outboundId
        );
    }


    // 13. 실제 트랜잭션 활성 여부 확인
    private void assertTransactionActive() {

        assertTrue(
                TransactionSynchronizationManager
                        .isActualTransactionActive(),
                "출고 승인 트랜잭션이 활성화되어야 합니다."
        );
    }


    // 14. 전체 롤백 결과 검증
    private void assertRollbackCompleted() {

        // Service 트랜잭션 종료 확인
        assertFalse(
                TransactionSynchronizationManager
                        .isActualTransactionActive()
        );


        // 전체 재고 복구 확인
        assertEquals(120L, getStockQuantity(fefoItemId));
        assertEquals(120L, getStockQuantity(fifoItemId));


        // FEFO 개별 LOT 복구 확인
        assertEquals(
                50,
                getLotQuantity(fefoItemId, "LOT-A001")
        );

        assertEquals(
                30,
                getLotQuantity(fefoItemId, "LOT-A002")
        );

        assertEquals(
                40,
                getLotQuantity(fefoItemId, "LOT-A003")
        );


        // FIFO 개별 LOT 복구 확인
        assertEquals(
                50,
                getLotQuantity(fifoItemId, "LOT-B001")
        );

        assertEquals(
                30,
                getLotQuantity(fifoItemId, "LOT-B002")
        );

        assertEquals(
                40,
                getLotQuantity(fifoItemId, "LOT-B003")
        );


        // LOT version 복구 확인
        assertEquals(0L, getVersionSum(fefoItemId));
        assertEquals(0L, getVersionSum(fifoItemId));


        // LOT 상세 및 재고 이동 이력 복구 확인
        assertEquals(0, getDetailCount());
        assertEquals(0, getMovementCount());


        // 출고 요청 상태 확인
        OutboundDetailResponse response =
                outboundService.getOutboundDetail(
                        outboundId,
                        departmentId
                );

        assertEquals(
                OutboundStatus.PENDING,
                response.getStatus()
        );

        assertNull(response.getApproverId());
        assertNull(response.getApprovedAt());

        assertEquals(
                2,
                response.getItems().size()
        );
    }


    // 테스트 1.
    // 첫 번째 품목 차감 후 두 번째 품목 처리 직전 오류
    @Test
    void rollbackAfterFirstItemDeductionTest() {

        createOutbound();

        assertEquals(120L, getStockQuantity(fefoItemId));
        assertEquals(120L, getStockQuantity(fifoItemId));

        AtomicInteger callCount = new AtomicInteger(0);


        // Spring 프록시가 아닌 내부 Spy 객체에 설정
        doAnswer(invocation -> {

            int currentCall =
                    callCount.incrementAndGet();

            assertTransactionActive();


            // 첫 번째 품목 실제 차감
            if (currentCall == 1) {

                invocation.callRealMethod();

                assertEquals(
                        75L,
                        getStockQuantity(fefoItemId)
                );

                assertEquals(
                        120L,
                        getStockQuantity(fifoItemId)
                );

                assertEquals(2, getDetailCount());
                assertEquals(2, getMovementCount());

                assertEquals(
                        2L,
                        getVersionSum(fefoItemId)
                );

                System.out.println(
                        "첫 번째 품목 실제 재고 차감 확인!"
                );

                return null;
            }


            // 두 번째 품목 처리 직전 강제 오류
            if (currentCall == 2) {

                throw new IllegalStateException(
                        "TEST_FORCE_ROLLBACK_SECOND_ITEM"
                );
            }

            return invocation.callRealMethod();

        }).when(stockServiceSpy)
                .deductStock(
                        anyLong(),
                        any(OutboundRequestItem.class),
                        anyLong()
                );


        // 실제 Spring Service 프록시를 통한 승인 실행
        IllegalStateException exception =
                assertThrows(
                        IllegalStateException.class,
                        () -> outboundService
                                .approveOutboundRequest(
                                        outboundId,
                                        approverId
                                )
                );

        assertEquals(
                "TEST_FORCE_ROLLBACK_SECOND_ITEM",
                exception.getMessage()
        );

        assertEquals(2, callCount.get());


        // Service 트랜잭션 종료 후 실제 DB 복구 검증
        assertRollbackCompleted();

        System.out.println(
                "첫 번째 품목 차감 후 전체 롤백 성공!"
        );
    }


    // 테스트 2.
    // 모든 품목 재고 차감 후 강제 오류
    @Test
    void rollbackAfterAllItemsDeductionTest() {

        createOutbound();

        AtomicInteger callCount = new AtomicInteger(0);


        // Spring 프록시가 아닌 내부 Spy 객체에 설정
        doAnswer(invocation -> {

            int currentCall =
                    callCount.incrementAndGet();

            assertTransactionActive();


            // 실제 재고 차감 실행
            invocation.callRealMethod();


            // 두 번째 품목 차감 완료 직후 오류 발생
            if (currentCall == 2) {

                assertEquals(
                        75L,
                        getStockQuantity(fefoItemId)
                );

                assertEquals(
                        75L,
                        getStockQuantity(fifoItemId)
                );

                assertEquals(4, getDetailCount());
                assertEquals(4, getMovementCount());

                assertEquals(
                        2L,
                        getVersionSum(fefoItemId)
                );

                assertEquals(
                        2L,
                        getVersionSum(fifoItemId)
                );

                System.out.println(
                        "모든 품목 실제 재고 차감 확인!"
                );

                throw new IllegalStateException(
                        "TEST_FORCE_ROLLBACK_ALL_ITEMS"
                );
            }

            return null;

        }).when(stockServiceSpy)
                .deductStock(
                        anyLong(),
                        any(OutboundRequestItem.class),
                        anyLong()
                );


        // 실제 Spring Service 프록시를 통한 승인 실행
        IllegalStateException exception =
                assertThrows(
                        IllegalStateException.class,
                        () -> outboundService
                                .approveOutboundRequest(
                                        outboundId,
                                        approverId
                                )
                );

        assertEquals(
                "TEST_FORCE_ROLLBACK_ALL_ITEMS",
                exception.getMessage()
        );

        assertEquals(2, callCount.get());


        // Service 트랜잭션 종료 후 실제 DB 복구 검증
        assertRollbackCompleted();

        System.out.println(
                "전체 품목 차감 후 전체 롤백 성공!"
        );
    }
}
