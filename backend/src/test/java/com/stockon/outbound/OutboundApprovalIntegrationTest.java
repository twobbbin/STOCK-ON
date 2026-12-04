
package com.stockon.outbound;

import com.stockon.common.exception.BusinessException;
import com.stockon.common.exception.ErrorCode;
import com.stockon.outbound.domain.OutboundStatus;
import com.stockon.outbound.dto.OutboundCreateRequest;
import com.stockon.outbound.dto.OutboundDetailResponse;
import com.stockon.outbound.dto.OutboundItemRequest;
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
class OutboundApprovalIntegrationTest {

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private OutboundService outboundService;

    private Long departmentId;
    private Long requesterId;
    private Long approverId;

    private Long fefoItemId;
    private Long fifoItemId;


    // 테스트 데이터 생성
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


    // 테스트 사용자 생성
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
                "출고 승인 테스트 사용자",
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


    // 테스트 품목 생성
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
                hasExpiration ? "FEFO 테스트" : "FIFO 테스트",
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


    // 출고 요청 품목 DTO 생성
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


    // 출고 요청 등록
    private OutboundDetailResponse createOutbound(
            OutboundItemRequest... items
    ) {

        OutboundCreateRequest request =
                new OutboundCreateRequest();

        request.setUsagePurpose("출고 승인 통합 테스트");
        request.setItems(List.of(items));

        return outboundService.createOutboundRequest(
                departmentId,
                requesterId,
                request
        );
    }


    // 기본 복수 품목 출고 요청 등록
    private OutboundDetailResponse createDefaultOutbound() {

        return createOutbound(
                createItemRequest(fefoItemId, 45),
                createItemRequest(fifoItemId, 45)
        );
    }


    // 기본 출고 요청 등록 및 승인
    private OutboundDetailResponse approveDefaultOutbound() {

        OutboundDetailResponse created =
                createDefaultOutbound();

        return outboundService.approveOutboundRequest(
                created.getOutboundId(),
                approverId
        );
    }


    // 출고 요청 상태 조회
    private OutboundStatus getOutboundStatus(
            Long outboundId
    ) {

        return outboundService.getOutboundDetail(
                outboundId,
                departmentId
        ).getStatus();
    }


    // LOT 현재 수량 조회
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


    // 출고 문서별 LOT 상세 개수 조회
    private int getDetailCount(Long outboundId) {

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


    // 출고 문서별 재고 이동 이력 개수 조회
    private int getMovementCount(Long outboundId) {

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


    // 1. 정상 출고 승인
    @Test
    void approveOutboundTest() {

        OutboundDetailResponse created =
                createDefaultOutbound();

        assertEquals(
                OutboundStatus.PENDING,
                created.getStatus()
        );

        OutboundDetailResponse approved =
                outboundService.approveOutboundRequest(
                        created.getOutboundId(),
                        approverId
                );

        assertEquals(
                OutboundStatus.APPROVED,
                approved.getStatus()
        );

        assertEquals(
                approverId,
                approved.getApproverId()
        );

        assertNotNull(approved.getApprovedAt());

        assertEquals(
                created.getOutboundId(),
                approved.getOutboundId()
        );

        assertEquals(
                OutboundStatus.APPROVED,
                getOutboundStatus(created.getOutboundId())
        );

        System.out.println("정상 출고 승인 성공!");
    }


    // 2. 복수 품목 출고 승인 및 재고 차감
    @Test
    void approveMultipleItemsTest() {

        assertEquals(120L, getStockQuantity(fefoItemId));
        assertEquals(120L, getStockQuantity(fifoItemId));

        OutboundDetailResponse approved =
                approveDefaultOutbound();

        assertEquals(
                OutboundStatus.APPROVED,
                approved.getStatus()
        );

        assertEquals(2, approved.getItems().size());

        assertEquals(
                75L,
                getStockQuantity(fefoItemId)
        );

        assertEquals(
                75L,
                getStockQuantity(fifoItemId)
        );

        System.out.println("복수 품목 출고 승인 성공!");
    }


    // 3. FEFO 방식 자동 재고 차감
    @Test
    void approveFefoDeductionTest() {

        OutboundDetailResponse created =
                createOutbound(
                        createItemRequest(fefoItemId, 45)
                );

        outboundService.approveOutboundRequest(
                created.getOutboundId(),
                approverId
        );

        assertEquals(
                0,
                getLotQuantity(fefoItemId, "LOT-A002")
        );

        assertEquals(
                25,
                getLotQuantity(fefoItemId, "LOT-A003")
        );

        assertEquals(
                50,
                getLotQuantity(fefoItemId, "LOT-A001")
        );

        assertEquals(
                2,
                getDetailCount(created.getOutboundId())
        );

        System.out.println("출고 승인 FEFO 차감 성공!");
    }


    // 4. FIFO 방식 자동 재고 차감
    @Test
    void approveFifoDeductionTest() {

        OutboundDetailResponse created =
                createOutbound(
                        createItemRequest(fifoItemId, 45)
                );

        outboundService.approveOutboundRequest(
                created.getOutboundId(),
                approverId
        );

        assertEquals(
                0,
                getLotQuantity(fifoItemId, "LOT-B002")
        );

        assertEquals(
                25,
                getLotQuantity(fifoItemId, "LOT-B003")
        );

        assertEquals(
                50,
                getLotQuantity(fifoItemId, "LOT-B001")
        );

        assertEquals(
                2,
                getDetailCount(created.getOutboundId())
        );

        System.out.println("출고 승인 FIFO 차감 성공!");
    }


    // 5. LOT 차감 상세 내역 등록
    @Test
    void outboundLotDetailTest() {

        OutboundDetailResponse approved =
                approveDefaultOutbound();

        Long outboundId = approved.getOutboundId();

        assertEquals(
                4,
                getDetailCount(outboundId)
        );

        Integer totalDeductedQty =
                jdbcTemplate.queryForObject(
                        """
                        SELECT SUM(d.deducted_qty)
                        FROM outbound_lot_details d
                        JOIN outbound_request_items ori
                          ON d.or_item_id = ori.or_item_id
                        WHERE ori.outbound_id = ?
                        """,
                        Integer.class,
                        outboundId
                );

        assertEquals(90, totalDeductedQty);

        // 상세 응답에도 LOT 정보가 포함되는지 검증
        assertEquals(2, approved.getItems().size());

        approved.getItems().forEach(item -> {

            assertEquals(2, item.getLots().size());

            assertEquals(
                    item.getRequestedQty().intValue(),
                    item.getLots().stream()
                            .mapToInt(
                                    lot -> lot.getDeductedQty()
                            )
                            .sum()
            );
        });

        System.out.println("LOT 차감 상세 등록 성공!");
    }


    // 6. 재고 이동 이력 등록
    @Test
    void inventoryMovementTest() {

        OutboundDetailResponse approved =
                approveDefaultOutbound();

        Long outboundId = approved.getOutboundId();

        assertEquals(
                4,
                getMovementCount(outboundId)
        );

        Integer totalChange =
                jdbcTemplate.queryForObject(
                        """
                        SELECT SUM(im.change_qty)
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

        assertEquals(-90, totalChange);

        Integer invalidCount =
                jdbcTemplate.queryForObject(
                        """
                        SELECT COUNT(*)
                        FROM inventory_movements im
                        JOIN outbound_lot_details d
                          ON im.detail_id = d.detail_id
                        JOIN outbound_request_items ori
                          ON d.or_item_id = ori.or_item_id
                        WHERE ori.outbound_id = ?
                          AND (
                              im.before_qty + im.change_qty
                                  <> im.after_qty
                              OR im.movement_type <> 'OUTBOUND'
                              OR im.actor_id <> ?
                              OR im.change_qty <> -d.deducted_qty
                          )
                        """,
                        Integer.class,
                        outboundId,
                        approverId
                );

        assertEquals(0, invalidCount);

        System.out.println("출고 재고 이동 이력 등록 성공!");
    }


    // 7. 정상 출고 반려
    @Test
    void rejectOutboundTest() {

        OutboundDetailResponse created =
                createDefaultOutbound();

        OutboundDetailResponse rejected =
                outboundService.rejectOutboundRequest(
                        created.getOutboundId(),
                        approverId
                );

        assertEquals(
                OutboundStatus.REJECTED,
                rejected.getStatus()
        );

        assertEquals(
                approverId,
                rejected.getApproverId()
        );

        assertEquals(
                OutboundStatus.REJECTED,
                getOutboundStatus(created.getOutboundId())
        );

        System.out.println("출고 반려 성공!");
    }


    // 8. 반려 후 실제 재고 유지
    @Test
    void stockUnchangedAfterRejectTest() {

        OutboundDetailResponse created =
                createDefaultOutbound();

        outboundService.rejectOutboundRequest(
                created.getOutboundId(),
                approverId
        );

        assertEquals(
                120L,
                getStockQuantity(fefoItemId)
        );

        assertEquals(
                120L,
                getStockQuantity(fifoItemId)
        );

        assertEquals(
                0,
                getDetailCount(created.getOutboundId())
        );

        assertEquals(
                0,
                getMovementCount(created.getOutboundId())
        );

        System.out.println("출고 반려 후 재고 유지 성공!");
    }


    // 9. 본인 출고 요청 승인 방지
    @Test
    void selfApprovalTest() {

        OutboundDetailResponse created =
                createDefaultOutbound();

        assertThrows(
                IllegalArgumentException.class,
                () -> outboundService.approveOutboundRequest(
                        created.getOutboundId(),
                        requesterId
                )
        );

        assertEquals(
                OutboundStatus.PENDING,
                getOutboundStatus(created.getOutboundId())
        );

        assertEquals(120L, getStockQuantity(fefoItemId));
        assertEquals(120L, getStockQuantity(fifoItemId));

        System.out.println("본인 출고 요청 승인 방지 성공!");
    }


    // 10. 본인 출고 요청 반려 방지
    @Test
    void selfRejectTest() {

        OutboundDetailResponse created =
                createDefaultOutbound();

        assertThrows(
                IllegalArgumentException.class,
                () -> outboundService.rejectOutboundRequest(
                        created.getOutboundId(),
                        requesterId
                )
        );

        assertEquals(
                OutboundStatus.PENDING,
                getOutboundStatus(created.getOutboundId())
        );

        System.out.println("본인 출고 요청 반려 방지 성공!");
    }


    // 11. 이미 승인된 요청의 중복 승인 방지
    @Test
    void duplicateApprovalTest() {

        OutboundDetailResponse approved =
                approveDefaultOutbound();

        assertThrows(
                IllegalStateException.class,
                () -> outboundService.approveOutboundRequest(
                        approved.getOutboundId(),
                        approverId
                )
        );

        assertEquals(
                OutboundStatus.APPROVED,
                getOutboundStatus(approved.getOutboundId())
        );

        assertEquals(75L, getStockQuantity(fefoItemId));
        assertEquals(75L, getStockQuantity(fifoItemId));

        assertEquals(
                4,
                getDetailCount(approved.getOutboundId())
        );

        assertEquals(
                4,
                getMovementCount(approved.getOutboundId())
        );

        System.out.println("중복 승인 및 중복 차감 방지 성공!");
    }


    // 12. 취소된 출고 요청 승인 방지
    @Test
    void approveCancelledOutboundTest() {

        OutboundDetailResponse created =
                createDefaultOutbound();

        outboundService.cancelOutboundRequest(
                created.getOutboundId(),
                requesterId
        );

        assertThrows(
                IllegalStateException.class,
                () -> outboundService.approveOutboundRequest(
                        created.getOutboundId(),
                        approverId
                )
        );

        assertEquals(
                OutboundStatus.CANCELLED,
                getOutboundStatus(created.getOutboundId())
        );

        assertEquals(120L, getStockQuantity(fefoItemId));
        assertEquals(120L, getStockQuantity(fifoItemId));

        System.out.println("취소된 출고 요청 승인 방지 성공!");
    }


    // 13. 반려된 출고 요청 승인 방지
    @Test
    void approveRejectedOutboundTest() {

        OutboundDetailResponse created =
                createDefaultOutbound();

        outboundService.rejectOutboundRequest(
                created.getOutboundId(),
                approverId
        );

        assertThrows(
                IllegalStateException.class,
                () -> outboundService.approveOutboundRequest(
                        created.getOutboundId(),
                        approverId
                )
        );

        assertEquals(
                OutboundStatus.REJECTED,
                getOutboundStatus(created.getOutboundId())
        );

        assertEquals(120L, getStockQuantity(fefoItemId));
        assertEquals(120L, getStockQuantity(fifoItemId));

        System.out.println("반려된 출고 요청 승인 방지 성공!");
    }


    // 14. 요청 등록 후 재고 부족 발생 시 승인 방지
    @Test
    void insufficientStockAtApprovalTest() {

        OutboundDetailResponse created =
                createDefaultOutbound();

        // 다른 출고 처리 등으로 인해
        // 승인 전에 재고가 감소한 상황을 재현
        jdbcTemplate.update(
                """
                UPDATE inventory_lots
                SET quantity = 0,
                    version = version + 1
                WHERE item_id = ?
                  AND lot_number IN (
                      'LOT-B001',
                      'LOT-B002'
                  )
                """,
                fifoItemId
        );

        assertEquals(
                40L,
                getStockQuantity(fifoItemId)
        );

        // 요청 수량 45개보다 현재 재고 40개가 적으므로
        // 승인 실패해야 함
        BusinessException exception = assertThrows(
                BusinessException.class,
                () -> outboundService.approveOutboundRequest(
                        created.getOutboundId(),
                        approverId
                )
        );

        assertEquals(ErrorCode.INSUFFICIENT_STOCK, exception.getErrorCode());

        // 승인 실패 후 기존 PENDING 상태 유지
        assertEquals(
                OutboundStatus.PENDING,
                getOutboundStatus(created.getOutboundId())
        );

        // 첫 번째 품목도 차감되지 않아야 함
        assertEquals(
                120L,
                getStockQuantity(fefoItemId)
        );

        // 두 번째 품목도 승인 직전 재고 유지
        assertEquals(
                40L,
                getStockQuantity(fifoItemId)
        );

        assertEquals(
                0,
                getDetailCount(created.getOutboundId())
        );

        assertEquals(
                0,
                getMovementCount(created.getOutboundId())
        );

        System.out.println("승인 시점 재고 부족 방지 성공!");
    }
}
