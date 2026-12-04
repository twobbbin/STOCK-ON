
package com.stockon.outbound;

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
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.junit.jupiter.api.AfterEach;
import com.stockon.approval.dto.ApprovalDto;
import com.stockon.approval.mapper.ApprovalMapper;
import com.stockon.approval.service.ApprovalService;
import static org.mockito.Mockito.*;
import static org.mockito.ArgumentMatchers.*;

import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(properties = {
    "admin.init.enabled=false",
    "spring.datasource.url=jdbc:mysql://${DB_HOST}:${DB_PORT}/stockon_test?serverTimezone=Asia/Seoul&characterEncoding=UTF-8"
})
class ApprovalRollbackIntegrationTest {

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private OutboundService outboundService;

    @Autowired
    private ApprovalService approvalService;
    @MockitoSpyBean
    private ApprovalMapper approvalMapper;
    private Long outboundId;
    private boolean safeDatabase;
    private Long departmentId;
    private Long requesterId;
    private Long approverId;

    private Long fefoItemId;
    private Long fifoItemId;


    // 테스트 데이터 생성
    @BeforeEach
    void setUp() {
        assertEquals("stockon_test", jdbcTemplate.queryForObject("SELECT DATABASE()", String.class));
        safeDatabase = true;
        assertFalse(TransactionSynchronizationManager.isActualTransactionActive());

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


    @Test
    void rollbackAfterStockDeduction() {
        outboundId = createDefaultOutbound().getOutboundId();
        ApprovalDto.ProcessRequest req = new ApprovalDto.ProcessRequest();
        req.setDocType("OUTBOUND");
        req.setDocId(outboundId);
        req.setDecision("APPROVE");
        req.setComment("Rollback integration test");
        IllegalStateException forced = new IllegalStateException("FORCED_HISTORY_FAILURE");
        doAnswer(invocation -> {
            assertTrue(TransactionSynchronizationManager.isActualTransactionActive());
            assertEquals(75L, getStockQuantity(fefoItemId));
            assertEquals(75L, getStockQuantity(fifoItemId));
            assertEquals(4, getDetailCount(outboundId));
            assertEquals(4, getMovementCount(outboundId));
            assertEquals("APPROVED", jdbcTemplate.queryForObject(
                "SELECT status FROM outbound_requests WHERE outbound_id=?", String.class, outboundId));
            assertEquals(4L, versionSum());
            throw forced;
        }).when(approvalMapper).insertApprovalHistory(isNull(), eq(outboundId), eq(approverId),
            eq("ROLE_MANAGER"), eq("APPROVED"), eq("NORMAL"), eq("Rollback integration test"));

        assertSame(forced, assertThrows(IllegalStateException.class,
            () -> approvalService.processApproval(approverId, req)));
        assertFalse(TransactionSynchronizationManager.isActualTransactionActive());
        assertEquals(OutboundStatus.PENDING, getOutboundStatus(outboundId));
        assertEquals(120L, getStockQuantity(fefoItemId));
        assertEquals(120L, getStockQuantity(fifoItemId));
        assertEquals(50, getLotQuantity(fefoItemId, "LOT-A001"));
        assertEquals(30, getLotQuantity(fefoItemId, "LOT-A002"));
        assertEquals(40, getLotQuantity(fefoItemId, "LOT-A003"));
        assertEquals(50, getLotQuantity(fifoItemId, "LOT-B001"));
        assertEquals(30, getLotQuantity(fifoItemId, "LOT-B002"));
        assertEquals(40, getLotQuantity(fifoItemId, "LOT-B003"));
        assertEquals(0L, versionSum());
        assertEquals(0, getDetailCount(outboundId));
        assertEquals(0, getMovementCount(outboundId));
        assertEquals(0, jdbcTemplate.queryForObject("SELECT COUNT(*) FROM approval_histories WHERE outbound_id=?", Integer.class, outboundId));
        var detail = outboundService.getOutboundDetail(outboundId, departmentId);
        assertNull(detail.getApproverId());
        assertNull(detail.getApprovedAt());
    }

    private long versionSum() {
        return jdbcTemplate.queryForObject("SELECT COALESCE(SUM(version),0) FROM inventory_lots WHERE item_id IN (?,?)", Long.class, fefoItemId, fifoItemId);
    }

    @AfterEach
    void cleanUp() {
        if (!safeDatabase) return;
        if (outboundId != null) {
            jdbcTemplate.update("DELETE FROM approval_histories WHERE outbound_id=?", outboundId);
            jdbcTemplate.update("DELETE im FROM inventory_movements im JOIN outbound_lot_details d ON im.detail_id=d.detail_id JOIN outbound_request_items ori ON d.or_item_id=ori.or_item_id WHERE ori.outbound_id=?", outboundId);
            jdbcTemplate.update("DELETE d FROM outbound_lot_details d JOIN outbound_request_items ori ON d.or_item_id=ori.or_item_id WHERE ori.outbound_id=?", outboundId);
            jdbcTemplate.update("DELETE FROM outbound_request_items WHERE outbound_id=?", outboundId);
            jdbcTemplate.update("DELETE FROM outbound_requests WHERE outbound_id=?", outboundId);
        }
        for (Long id : new Long[]{fefoItemId, fifoItemId}) {
            if (id == null) continue;
            jdbcTemplate.update("DELETE FROM inventory_lots WHERE item_id=?", id);
            jdbcTemplate.update("DELETE FROM items WHERE item_id=?", id);
        }
        for (Long id : new Long[]{requesterId, approverId}) {
            if (id != null) jdbcTemplate.update("DELETE FROM users WHERE user_id=?", id);
        }
    }
}
