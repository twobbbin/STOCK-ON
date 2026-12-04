
package com.stockon.outbound;

import com.stockon.common.exception.BusinessException;
import com.stockon.common.exception.ErrorCode;
import com.stockon.outbound.domain.OutboundStatus;
import com.stockon.outbound.dto.OutboundCreateRequest;
import com.stockon.outbound.dto.OutboundDetailResponse;
import com.stockon.outbound.dto.OutboundItemRequest;
import com.stockon.outbound.service.OutboundService;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
class OutboundConcurrencyIntegrationTest {

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private OutboundService outboundService;

    private Long departmentId;

    private Long requesterId1;
    private Long requesterId2;

    private Long approverId1;
    private Long approverId2;

    private Long itemId;

    private final List<Long> outboundIds =
            new ArrayList<>();

    private final List<Long> userIds =
            new ArrayList<>();


    // 동시 처리 결과 저장
    private record OperationResult(
            boolean success,
            String message
    ) {
    }


    // 1. 테스트 데이터 생성
    @BeforeEach
    void setUp() {

        departmentId = jdbcTemplate.queryForObject(
                """
                SELECT department_id
                FROM departments
                WHERE dept_code = 'LIVING'
                """,
                Long.class
        );

        requesterId1 = createUser("ROLE_STAFF");
        requesterId2 = createUser("ROLE_STAFF");

        approverId1 = createUser("ROLE_MANAGER");
        approverId2 = createUser("ROLE_MANAGER");

        itemId = createItem();

        // 초기 재고 100개
        createLot(itemId, 100);

        assertEquals(100L, getStockQuantity());

        assertFalse(
                TransactionSynchronizationManager
                        .isActualTransactionActive()
        );
    }


    // 2. 테스트 종료 후 데이터 정리
    @AfterEach
    void cleanUp() {

        for (Long outboundId : outboundIds) {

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
        if (itemId != null) {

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
        for (Long userId : userIds) {

            jdbcTemplate.update(
                    """
                    DELETE FROM users
                    WHERE user_id = ?
                    """,
                    userId
            );
        }

        outboundIds.clear();
        userIds.clear();

        System.out.println(
                "동시성 테스트 데이터 정리 완료!"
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
                "출고 동시성 테스트 사용자",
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

        userIds.add(userId);

        return userId;
    }


    // 4. 테스트 품목 생성
    private Long createItem() {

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
                departmentId,
                itemCode,
                "출고 동시성 테스트 품목",
                "TEST",
                "EA",
                true,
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
            int quantity
    ) {

        String lotNumber =
                "LOT-" + UUID.randomUUID()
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
                    DATE_ADD(CURRENT_DATE, INTERVAL 90 DAY),
                    ?,
                    NOW(3),
                    0
                )
                """,
                itemId,
                lotNumber,
                quantity
        );
    }


    // 6. 출고 요청 생성
    private Long createOutbound(
            Long requesterId,
            int requestedQty
    ) {

        OutboundItemRequest item =
                new OutboundItemRequest();

        item.setItemId(itemId);
        item.setRequestedQty(requestedQty);

        OutboundCreateRequest request =
                new OutboundCreateRequest();

        request.setUsagePurpose(
                "출고 동시성 제어 테스트"
        );

        request.setItems(List.of(item));

        OutboundDetailResponse response =
                outboundService.createOutboundRequest(
                        departmentId,
                        requesterId,
                        request
                );

        Long outboundId =
                response.getOutboundId();

        assertNotNull(outboundId);

        outboundIds.add(outboundId);

        assertEquals(
                OutboundStatus.PENDING,
                response.getStatus()
        );

        return outboundId;
    }


    // 7. 출고 승인 실행
    private OperationResult approve(
            Long outboundId,
            Long approverId
    ) {

        try {

            assertFalse(
                    TransactionSynchronizationManager
                            .isActualTransactionActive()
            );

            OutboundDetailResponse response =
                    outboundService.approveOutboundRequest(
                            outboundId,
                            approverId
                    );

            assertEquals(
                    OutboundStatus.APPROVED,
                    response.getStatus()
            );

            assertFalse(
                    TransactionSynchronizationManager
                            .isActualTransactionActive()
            );

            return new OperationResult(
                    true,
                    "출고 승인 성공"
            );

        } catch (BusinessException e) {

            assertEquals(ErrorCode.INSUFFICIENT_STOCK, e.getErrorCode());
            assertFalse(
                    TransactionSynchronizationManager
                            .isActualTransactionActive()
            );

            return new OperationResult(false, e.getMessage());
        } catch (IllegalStateException e) {

            assertFalse(
                    TransactionSynchronizationManager
                            .isActualTransactionActive()
            );

            return new OperationResult(
                    false,
                    e.getMessage()
            );
        }
    }


    // 8. 출고 취소 실행
    private OperationResult cancel(
            Long outboundId,
            Long requesterId
    ) {

        try {

            assertFalse(
                    TransactionSynchronizationManager
                            .isActualTransactionActive()
            );

            outboundService.cancelOutboundRequest(
                    outboundId,
                    requesterId
            );

            assertFalse(
                    TransactionSynchronizationManager
                            .isActualTransactionActive()
            );

            return new OperationResult(
                    true,
                    "출고 취소 성공"
            );

        } catch (IllegalStateException e) {

            assertFalse(
                    TransactionSynchronizationManager
                            .isActualTransactionActive()
            );

            return new OperationResult(
                    false,
                    e.getMessage()
            );
        }
    }


    // 9. 두 작업을 동시에 실행
    private List<OperationResult> executeConcurrently(
            Callable<OperationResult> operation1,
            Callable<OperationResult> operation2
    ) throws Exception {

        ExecutorService executor =
                Executors.newFixedThreadPool(2);

        // 두 스레드가 준비되었는지 확인
        CountDownLatch readyLatch =
                new CountDownLatch(2);

        // 두 스레드의 시작 시점 제어
        CountDownLatch startLatch =
                new CountDownLatch(1);

        try {

            Future<OperationResult> future1 =
                    executor.submit(() -> {

                        readyLatch.countDown();

                        if (!startLatch.await(
                                10,
                                TimeUnit.SECONDS
                        )) {

                            throw new IllegalStateException(
                                    "Thread 1 시작 대기 시간 초과"
                            );
                        }

                        return operation1.call();
                    });


            Future<OperationResult> future2 =
                    executor.submit(() -> {

                        readyLatch.countDown();

                        if (!startLatch.await(
                                10,
                                TimeUnit.SECONDS
                        )) {

                            throw new IllegalStateException(
                                    "Thread 2 시작 대기 시간 초과"
                            );
                        }

                        return operation2.call();
                    });


            // 두 스레드가 모두 준비될 때까지 대기
            assertTrue(
                    readyLatch.await(
                            10,
                            TimeUnit.SECONDS
                    ),
                    "스레드 준비 시간 초과"
            );


            // 두 스레드 동시 실행
            startLatch.countDown();


            // 각 스레드의 결과 확인
            OperationResult result1 =
                    future1.get(
                            60,
                            TimeUnit.SECONDS
                    );

            OperationResult result2 =
                    future2.get(
                            60,
                            TimeUnit.SECONDS
                    );


            System.out.println(
                    "Thread 1 결과: " + result1
            );

            System.out.println(
                    "Thread 2 결과: " + result2
            );

            return List.of(
                    result1,
                    result2
            );

        } finally {

            startLatch.countDown();

            executor.shutdownNow();

            assertTrue(
                    executor.awaitTermination(
                            70,
                            TimeUnit.SECONDS
                    ),
                    "동시성 테스트 스레드 종료 실패"
            );
        }
    }


    // 10. 성공한 작업 개수 조회
    private long getSuccessCount(
            List<OperationResult> results
    ) {

        return results.stream()
                .filter(OperationResult::success)
                .count();
    }


    // 11. 현재 재고 수량 조회
    private long getStockQuantity() {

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


    // 12. LOT version 조회
    private long getVersionSum() {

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


    // 13. 음수 재고 개수 조회
    private int getNegativeStockCount() {

        return jdbcTemplate.queryForObject(
                """
                SELECT COUNT(*)
                FROM inventory_lots
                WHERE item_id = ?
                  AND quantity < 0
                """,
                Integer.class,
                itemId
        );
    }


    // 14. 출고 문서 상태 조회
    private OutboundStatus getOutboundStatus(
            Long outboundId
    ) {

        return outboundService.getOutboundDetail(
                outboundId,
                departmentId
        ).getStatus();
    }


    // 15. LOT 상세 내역 개수 조회
    private int getDetailCount(
            Long outboundId
    ) {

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


    // 16. 재고 이동 이력 개수 조회
    private int getMovementCount(
            Long outboundId
    ) {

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


    // 17. 전체 차감 수량 조회
    private long getTotalDeductedQuantity() {

        return jdbcTemplate.queryForObject(
                """
                SELECT COALESCE(SUM(deducted_qty), 0)
                FROM outbound_lot_details
                WHERE item_id = ?
                """,
                Long.class,
                itemId
        );
    }


    // 18. 전체 재고 이동 수량 조회
    private long getTotalMovementQuantity() {

        return jdbcTemplate.queryForObject(
                """
                SELECT COALESCE(SUM(change_qty), 0)
                FROM inventory_movements
                WHERE item_id = ?
                  AND movement_type = 'OUTBOUND'
                """,
                Long.class,
                itemId
        );
    }


    // 19. 재고 이동 이력 정합성 검증
    private void assertMovementConsistency() {

        Integer invalidCount =
                jdbcTemplate.queryForObject(
                        """
                        SELECT COUNT(*)
                        FROM inventory_movements im
                        LEFT JOIN outbound_lot_details d
                          ON im.detail_id = d.detail_id
                        WHERE im.item_id = ?
                          AND (
                              im.movement_type <> 'OUTBOUND'
                              OR d.detail_id IS NULL
                              OR im.before_qty + im.change_qty
                                  <> im.after_qty
                              OR im.change_qty <> -d.deducted_qty
                              OR im.after_qty < 0
                          )
                        """,
                        Integer.class,
                        itemId
                );

        assertEquals(0, invalidCount);
    }


    // 20. 공통 재고 정합성 검증
    private void assertStockConsistency(
            long expectedStock,
            long expectedDeducted,
            long expectedVersion
    ) {

        assertEquals(
                expectedStock,
                getStockQuantity()
        );

        assertEquals(
                expectedDeducted,
                getTotalDeductedQuantity()
        );

        assertEquals(
                -expectedDeducted,
                getTotalMovementQuantity()
        );

        assertEquals(
                expectedVersion,
                getVersionSum()
        );

        assertEquals(
                0,
                getNegativeStockCount()
        );

        // 초기 재고 = 현재 재고 + 출고 수량
        assertEquals(
                100L,
                getStockQuantity()
                        + getTotalDeductedQuantity()
        );

        assertMovementConsistency();
    }


    // 테스트 1.
    // 동일 재고에 대한 동시 출고
    // 초기 재고 100개, 각각 70개 요청
    @Test
    void concurrentOutboundInsufficientStockTest()
            throws Exception {

        Long outboundId1 =
                createOutbound(
                        requesterId1,
                        70
                );

        Long outboundId2 =
                createOutbound(
                        requesterId2,
                        70
                );

        // 요청 등록만으로는 재고가 차감되지 않음
        assertEquals(
                100L,
                getStockQuantity()
        );


        List<OperationResult> results =
                executeConcurrently(
                        () -> approve(
                                outboundId1,
                                approverId1
                        ),
                        () -> approve(
                                outboundId2,
                                approverId2
                        )
                );


        // 한 건만 승인 성공
        assertEquals(
                1L,
                getSuccessCount(results)
        );


        // 실패 원인이 재고 부족인지 확인
        OperationResult failed =
                results.stream()
                        .filter(result -> !result.success())
                        .findFirst()
                        .orElseThrow();

        assertNotNull(failed.message());

        assertTrue(
                failed.message().contains("재고")
                        && failed.message().contains("부족"),
                "예상하지 못한 실패 원인: "
                        + failed.message()
        );


        OutboundStatus status1 =
                getOutboundStatus(outboundId1);

        OutboundStatus status2 =
                getOutboundStatus(outboundId2);


        // 승인 1건, 대기 1건
        assertEquals(
                1L,
                List.of(status1, status2)
                        .stream()
                        .filter(
                                status ->
                                        status == OutboundStatus.APPROVED
                        )
                        .count()
        );

        assertEquals(
                1L,
                List.of(status1, status2)
                        .stream()
                        .filter(
                                status ->
                                        status == OutboundStatus.PENDING
                        )
                        .count()
        );


        Long approvedId =
                status1 == OutboundStatus.APPROVED
                        ? outboundId1
                        : outboundId2;

        Long pendingId =
                status1 == OutboundStatus.PENDING
                        ? outboundId1
                        : outboundId2;


        // 승인 성공 문서만 이력이 존재
        assertEquals(
                1,
                getDetailCount(approvedId)
        );

        assertEquals(
                1,
                getMovementCount(approvedId)
        );

        assertEquals(
                0,
                getDetailCount(pendingId)
        );

        assertEquals(
                0,
                getMovementCount(pendingId)
        );


        // 최종 재고 30개, 차감 70개, version 1
        assertStockConsistency(
                30L,
                70L,
                1L
        );

        System.out.println(
                "동일 재고 동시 출고 및 초과 차감 방지 성공!"
        );
    }


    // 테스트 2.
    // 충분한 재고에 대한 동시 출고
    // 초기 재고 100개, 각각 40개 요청
    @Test
    void concurrentOutboundSufficientStockTest()
            throws Exception {

        Long outboundId1 =
                createOutbound(
                        requesterId1,
                        40
                );

        Long outboundId2 =
                createOutbound(
                        requesterId2,
                        40
                );


        List<OperationResult> results =
                executeConcurrently(
                        () -> approve(
                                outboundId1,
                                approverId1
                        ),
                        () -> approve(
                                outboundId2,
                                approverId2
                        )
                );


        // 두 건 모두 승인 성공
        assertEquals(
                2L,
                getSuccessCount(results)
        );

        assertEquals(
                OutboundStatus.APPROVED,
                getOutboundStatus(outboundId1)
        );

        assertEquals(
                OutboundStatus.APPROVED,
                getOutboundStatus(outboundId2)
        );


        // 각 문서별 차감 상세 및 이동 이력 확인
        assertEquals(
                1,
                getDetailCount(outboundId1)
        );

        assertEquals(
                1,
                getDetailCount(outboundId2)
        );

        assertEquals(
                1,
                getMovementCount(outboundId1)
        );

        assertEquals(
                1,
                getMovementCount(outboundId2)
        );


        // 최종 재고 20개, 차감 80개, version 2
        assertStockConsistency(
                20L,
                80L,
                2L
        );

        System.out.println(
                "충분한 재고 동시 출고 성공!"
        );
    }


    // 테스트 3.
    // 동일 출고 문서에 대한 동시 승인
    @Test
    void concurrentSameOutboundApprovalTest()
            throws Exception {

        Long outboundId =
                createOutbound(
                        requesterId1,
                        70
                );


        // 두 승인자가 동일 문서를 동시에 승인
        List<OperationResult> results =
                executeConcurrently(
                        () -> approve(
                                outboundId,
                                approverId1
                        ),
                        () -> approve(
                                outboundId,
                                approverId2
                        )
                );


        // 반드시 한 건만 성공
        assertEquals(
                1L,
                getSuccessCount(results)
        );

        assertEquals(
                OutboundStatus.APPROVED,
                getOutboundStatus(outboundId)
        );


        // 중복 LOT 차감 상세 방지
        assertEquals(
                1,
                getDetailCount(outboundId)
        );

        // 중복 재고 이동 이력 방지
        assertEquals(
                1,
                getMovementCount(outboundId)
        );


        // 재고가 한 번만 차감되었는지 확인
        assertStockConsistency(
                30L,
                70L,
                1L
        );


        OutboundDetailResponse response =
                outboundService.getOutboundDetail(
                        outboundId,
                        departmentId
                );

        assertNotNull(
                response.getApproverId()
        );

        assertNotNull(
                response.getApprovedAt()
        );

        Long expectedApproverId =
                results.get(0).success()
                        ? approverId1
                        : approverId2;

        assertEquals(
                expectedApproverId,
                response.getApproverId()
        );

        System.out.println(
                "동일 문서 동시 승인 및 중복 차감 방지 성공!"
        );
    }


    // 테스트 4.
    // 동일 출고 문서 승인 및 취소 동시 실행
    @Test
    void concurrentApprovalAndCancellationTest()
            throws Exception {

        Long outboundId =
                createOutbound(
                        requesterId1,
                        70
                );


        // 승인자와 요청자가 동시에 승인 및 취소
        List<OperationResult> results =
                executeConcurrently(
                        () -> approve(
                                outboundId,
                                approverId1
                        ),
                        () -> cancel(
                                outboundId,
                                requesterId1
                        )
                );


        // 승인 또는 취소 중 하나만 성공
        assertEquals(
                1L,
                getSuccessCount(results)
        );


        OutboundDetailResponse response =
                outboundService.getOutboundDetail(
                        outboundId,
                        departmentId
                );


        // 승인 요청이 먼저 처리된 경우
        if (response.getStatus()
                == OutboundStatus.APPROVED) {

            assertTrue(
                    results.get(0).success()
            );

            assertFalse(
                    results.get(1).success()
            );

            assertStockConsistency(
                    30L,
                    70L,
                    1L
            );

            assertEquals(
                    1,
                    getDetailCount(outboundId)
            );

            assertEquals(
                    1,
                    getMovementCount(outboundId)
            );

            assertEquals(
                    approverId1,
                    response.getApproverId()
            );

            assertNotNull(
                    response.getApprovedAt()
            );

            assertNull(
                    response.getCancelledAt()
            );

            System.out.println(
                    "승인 먼저 처리: 취소 실패 및 재고 30개 유지"
            );


        // 취소 요청이 먼저 처리된 경우
        } else if (response.getStatus()
                == OutboundStatus.CANCELLED) {

            assertFalse(
                    results.get(0).success()
            );

            assertTrue(
                    results.get(1).success()
            );

            assertStockConsistency(
                    100L,
                    0L,
                    0L
            );

            assertEquals(
                    0,
                    getDetailCount(outboundId)
            );

            assertEquals(
                    0,
                    getMovementCount(outboundId)
            );

            assertNull(
                    response.getApproverId()
            );

            assertNull(
                    response.getApprovedAt()
            );

            assertNotNull(
                    response.getCancelledAt()
            );

            System.out.println(
                    "취소 먼저 처리: 승인 실패 및 재고 100개 유지"
            );

        } else {

            fail(
                    "예상하지 못한 출고 문서 상태: "
                            + response.getStatus()
            );
        }

        System.out.println(
                "승인 및 취소 동시 처리 상태 충돌 방지 성공!"
        );
    }
}
