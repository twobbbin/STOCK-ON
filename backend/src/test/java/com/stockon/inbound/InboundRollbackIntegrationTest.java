package com.stockon.inbound;

import com.stockon.common.security.CustomUserDetails;
import com.stockon.inbound.dto.InboundCompleteRequest;
import com.stockon.inbound.dto.InboundLotRequest;
import com.stockon.inbound.mapper.InboundMapper;
import com.stockon.inbound.service.InboundService;
import com.stockon.user.domain.Role;
import com.stockon.user.domain.User;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@SpringBootTest(properties = {
        "admin.init.enabled=false",
        "spring.datasource.url=jdbc:mysql://${DB_HOST}:${DB_PORT}/stockon_test?serverTimezone=Asia/Seoul&characterEncoding=UTF-8"
})
class InboundRollbackIntegrationTest {
    @Autowired
    JdbcTemplate db;
    @Autowired
    InboundService service;
    @MockitoSpyBean
    InboundMapper mapper;
    private Long dept, staff, manager, supplier, item, purchase, prItem, lot;
    private boolean safe;
    private final String key = "RB-" + UUID.randomUUID().toString().substring(0, 20);
    private final String existing = key + "-A";

    private Long number(String sql, Object... args) {
        return db.queryForObject(sql, Long.class, args);
    }

    private Long user(String suffix, String role) {
        String login = key + suffix;
        db.update(
                "INSERT INTO users(department_id,login_id,password_hash,name,employee_no,role,is_active) VALUES (?,?,?,?,?,?,TRUE)",
                dept, login, "TEST_ONLY", "입고 검증 사용자", login, role);
        return number("SELECT user_id FROM users WHERE login_id=?", login);
    }

    @BeforeEach
    void setup() {
        assertEquals("stockon_test", db.queryForObject("SELECT DATABASE()", String.class));
        safe = true;
        assertFalse(TransactionSynchronizationManager.isActualTransactionActive());
        dept = number("SELECT department_id FROM departments WHERE dept_code='LIVING'");
        staff = user("-S", "ROLE_STAFF");
        manager = user("-M", "ROLE_MANAGER");
        db.update("INSERT INTO suppliers(supplier_code,supplier_name) VALUES (?,?)", key, "(주)한결생활건강");
        supplier = number("SELECT supplier_id FROM suppliers WHERE supplier_code=?", key);
        db.update(
                "INSERT INTO items(department_id,item_code,item_name,category,unit,has_expiration,safety_stock,unit_price) VALUES (?,?,?,?,?,TRUE,10,4500)",
                dept, key, "친환경 주방세제 750ml", "세제류", "EA");
        item = number("SELECT item_id FROM items WHERE item_code=?", key);
        db.update(
                "INSERT INTO inventory_lots(item_id,lot_number,manufacture_date,expiration_date,quantity,version) VALUES (?,?,'2026-11-20','2027-11-20',20,3)",
                item, existing);
        lot = number("SELECT lot_id FROM inventory_lots WHERE item_id=? AND lot_number=?", item, existing);
        db.update(
                "INSERT INTO purchase_requests(department_id,requester_id,supplier_id,approver_id,request_no,status,total_amount,request_reason,approved_at) VALUES (?,?,?,?,?,'APPROVED',45000,?,NOW())",
                dept, staff, supplier, manager, key, "정기 납품 물량 발주");
        purchase = number("SELECT purchase_id FROM purchase_requests WHERE request_no=?", key);
        db.update(
                "INSERT INTO purchase_request_items(purchase_id,item_id,requested_qty,unit_price) VALUES (?,?,10,4500)",
                purchase, item);
        prItem = number("SELECT pr_item_id FROM purchase_request_items WHERE purchase_id=?", purchase);
        User actor = new User();
        actor.setUserId(manager);
        actor.setDepartmentId(dept);
        actor.setRole(Role.ROLE_MANAGER);
        actor.setIsActive(true);
        actor.setLoginId(key + "-M");
        actor.setName("입고 검증 관리자");
        actor.setPasswordHash("TEST_ONLY");
        var principal = new CustomUserDetails(actor);
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(principal, null, principal.getAuthorities()));
    }

    private InboundLotRequest line(long qty) {
        var line = new InboundLotRequest();
        line.setPrItemId(prItem);
        line.setItemId(item);
        line.setReceivedQty(qty);
        line.setManufactureDate(LocalDate.of(2026, 11, 20));
        line.setExpirationDate(LocalDate.of(2027, 11, 20));
        return line;
    }

    @Test
    void rollsBackAllWritesWhenCompletionFails() {
        var request = new InboundCompleteRequest();
        var sequenceBefore = db.queryForList(
                "SELECT period_key, last_number FROM identifier_sequences WHERE sequence_type='LOT' ORDER BY period_key");

        request.setNote("입고 트랜잭션 롤백 검증");
        request.setItems(List.of(line(4), line(6)));
        doAnswer(invocation -> {
            assertTrue(TransactionSynchronizationManager.isActualTransactionActive());
            assertEquals(20L, number("SELECT quantity FROM inventory_lots WHERE lot_id=?", lot));
            assertEquals(3L, number("SELECT version FROM inventory_lots WHERE lot_id=?", lot));
            assertEquals(2L, number(
                    "SELECT COUNT(*) FROM inventory_lots WHERE item_id=? AND lot_id<>? AND version=1",
                    item, lot));

            assertEquals(1L, number(
                    "SELECT COUNT(*) FROM inventory_lots WHERE item_id=? AND lot_id<>? AND quantity=4",
                    item, lot));

            assertEquals(1L, number(
                    "SELECT COUNT(*) FROM inventory_lots WHERE item_id=? AND lot_id<>? AND quantity=6",
                    item, lot));

            assertEquals(2L, number(
                    "SELECT COUNT(DISTINCT lot_number) FROM inventory_lots WHERE item_id=? AND lot_id<>? AND lot_number REGEXP '^LOT-[0-9]{6}-[0-9]{6}$'",
                    item, lot));

            assertEquals(1L, number("SELECT COUNT(*) FROM inbound_receipts WHERE purchase_id=?", purchase));
            assertEquals(2L, number("SELECT COUNT(*) FROM inbound_receipt_items WHERE purchase_id=?", purchase));
            assertEquals(2L, number(
                    "SELECT COUNT(*) FROM inventory_movements WHERE item_id=? AND movement_type='INBOUND'", item));
            assertEquals(1, db.update(
                    """
                            UPDATE purchase_requests
                            SET status = 'COMPLETED',
                                completed_at = NOW()
                            WHERE purchase_id = ?
                              AND status = 'APPROVED'
                            """,
                    purchase));
            assertEquals(1L, number(
                    "SELECT COUNT(*) FROM purchase_requests WHERE purchase_id=? AND status='COMPLETED' AND completed_at IS NOT NULL",
                    purchase));
            System.out.println("BEFORE ROLLBACK: existing=20/v3, new=4+6, receipt=1, lines=2, movements=2, COMPLETED");
            throw new IllegalStateException("TC38_FORCED_ROLLBACK");
        }).when(mapper).completePurchase(purchase);
        var error = assertThrows(IllegalStateException.class, () -> service.completeInbound(purchase, request));
        assertEquals("TC38_FORCED_ROLLBACK", error.getMessage());
        verify(mapper).completePurchase(purchase);
        assertFalse(TransactionSynchronizationManager.isActualTransactionActive());
        assertEquals(20L, number("SELECT quantity FROM inventory_lots WHERE lot_id=?", lot));
        assertEquals(3L, number("SELECT version FROM inventory_lots WHERE lot_id=?", lot));
        assertEquals(0L, number("SELECT COUNT(*) FROM inventory_lots WHERE item_id=? AND lot_id<>?", item, lot));
        assertEquals(0L, number("SELECT COUNT(*) FROM inbound_receipts WHERE purchase_id=?", purchase));
        assertEquals(0L, number("SELECT COUNT(*) FROM inbound_receipt_items WHERE purchase_id=?", purchase));
        assertEquals(0L, number("SELECT COUNT(*) FROM inventory_movements WHERE item_id=?", item));
        assertEquals(1L, number(
                "SELECT COUNT(*) FROM purchase_requests WHERE purchase_id=? AND status='APPROVED' AND completed_at IS NULL",
                purchase));
        assertEquals(sequenceBefore, db.queryForList(
                "SELECT period_key, last_number FROM identifier_sequences WHERE sequence_type='LOT' ORDER BY period_key"));

        System.out.println("AFTER ROLLBACK: existing=20/v3, new=0, receipt=0, lines=0, movements=0, APPROVED");
    }

    @AfterEach
    void cleanup() {
        SecurityContextHolder.clearContext();
        if (!safe)
            return;
        if (item != null)
            db.update("DELETE FROM inventory_movements WHERE item_id=?", item);
        if (purchase != null) {
            db.update("DELETE FROM inbound_receipt_items WHERE purchase_id=?", purchase);
            db.update("DELETE FROM inbound_receipts WHERE purchase_id=?", purchase);
            db.update("DELETE FROM purchase_request_items WHERE purchase_id=?", purchase);
            db.update("DELETE FROM purchase_requests WHERE purchase_id=?", purchase);
        }
        if (item != null) {
            db.update("DELETE FROM inventory_lots WHERE item_id=?", item);
            db.update("DELETE FROM items WHERE item_id=?", item);
        }
        if (supplier != null)
            db.update("DELETE FROM suppliers WHERE supplier_id=?", supplier);
        if (staff != null)
            db.update("DELETE FROM users WHERE user_id=?", staff);
        if (manager != null)
            db.update("DELETE FROM users WHERE user_id=?", manager);
    }
}
