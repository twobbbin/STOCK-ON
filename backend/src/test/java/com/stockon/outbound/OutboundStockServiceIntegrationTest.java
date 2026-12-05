
package com.stockon.outbound;

import com.stockon.common.exception.BusinessException;
import com.stockon.common.exception.ErrorCode;
import com.stockon.outbound.domain.OutboundRequest;
import com.stockon.outbound.domain.OutboundRequestItem;
import com.stockon.outbound.mapper.OutboundMapper;
import com.stockon.outbound.service.OutboundStockService;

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
class OutboundStockServiceIntegrationTest {

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private OutboundMapper outboundMapper;

    @Autowired
    private OutboundStockService outboundStockService;

    private Long departmentId;
    private Long requesterId;
    private Long approverId;
    private Long fefoItemId;
    private Long fifoItemId;


    // 테스트용 데이터 생성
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
                "출고 테스트 사용자",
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


    // 테스트 출고 요청 및 품목 생성
    private OutboundRequestItem createOutboundItem(
            Long itemId,
            int requestedQty
    ) {

        OutboundRequest request = new OutboundRequest();

        request.setDepartmentId(departmentId);
        request.setRequesterId(requesterId);

        request.setRequestNo(
                "TEST-" + UUID.randomUUID()
                        .toString()
                        .replace("-", "")
        );

        request.setUsagePurpose("출고 Service 테스트");

        assertEquals(
                1,
                outboundMapper.insertOutboundRequest(request)
        );

        assertNotNull(request.getOutboundId());

        OutboundRequestItem requestItem =
                new OutboundRequestItem();

        requestItem.setOutboundId(request.getOutboundId());
        requestItem.setItemId(itemId);
        requestItem.setRequestedQty(requestedQty);

        assertEquals(
                1,
                outboundMapper.insertOutboundRequestItem(requestItem)
        );

        assertNotNull(requestItem.getOrItemId());

        return requestItem;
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


    // LOT 상세 내역 개수 조회
    private int getDetailCount(Long orItemId) {

        return jdbcTemplate.queryForObject(
                """
                SELECT COUNT(*)
                FROM outbound_lot_details
                WHERE or_item_id = ?
                """,
                Integer.class,
                orItemId
        );
    }


    // 1. FEFO 복수 LOT 자동 차감 테스트
    @Test
    void fefoDeductionTest() {

        OutboundRequestItem requestItem =
                createOutboundItem(fefoItemId, 45);

        outboundStockService.deductStock(
                departmentId,
                requestItem,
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
                getDetailCount(requestItem.getOrItemId())
        );

        System.out.println("FEFO 복수 LOT 차감 성공!");
    }


    // 2. FIFO 복수 LOT 자동 차감 테스트
    @Test
    void fifoDeductionTest() {

        OutboundRequestItem requestItem =
                createOutboundItem(fifoItemId, 45);

        outboundStockService.deductStock(
                departmentId,
                requestItem,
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
                getDetailCount(requestItem.getOrItemId())
        );

        System.out.println("FIFO 복수 LOT 차감 성공!");
    }


    // 3. 전체 재고 소진 테스트
    @Test
    void exactStockDeductionTest() {

        OutboundRequestItem requestItem =
                createOutboundItem(fefoItemId, 120);

        outboundStockService.deductStock(
                departmentId,
                requestItem,
                approverId
        );

        assertEquals(
                0,
                getLotQuantity(fefoItemId, "LOT-A001")
        );

        assertEquals(
                0,
                getLotQuantity(fefoItemId, "LOT-A002")
        );

        assertEquals(
                0,
                getLotQuantity(fefoItemId, "LOT-A003")
        );

        assertEquals(
                3,
                getDetailCount(requestItem.getOrItemId())
        );

        System.out.println("전체 재고 소진 테스트 성공!");
    }


    // 4. 가용 재고 부족 시 차감 방지
    @Test
    void insufficientStockTest() {

        OutboundRequestItem requestItem =
                createOutboundItem(fefoItemId, 121);

        BusinessException exception = assertThrows(
                BusinessException.class,
                () -> outboundStockService.deductStock(
                        departmentId,
                        requestItem,
                        approverId
                )
        );

        assertEquals(ErrorCode.INSUFFICIENT_STOCK, exception.getErrorCode());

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

        assertEquals(
                0,
                getDetailCount(requestItem.getOrItemId())
        );

        System.out.println("재고 부족 차감 방지 성공!");
    }


    // 5. 재고 이동 이력 검증
    @Test
    void inventoryMovementTest() {

        OutboundRequestItem requestItem =
                createOutboundItem(fefoItemId, 45);

        outboundStockService.deductStock(
                departmentId,
                requestItem,
                approverId
        );

        List<Integer> changeQuantities =
                jdbcTemplate.queryForList(
                        """
                        SELECT im.change_qty
                        FROM inventory_movements im
                        JOIN outbound_lot_details d
                          ON im.detail_id = d.detail_id
                        WHERE d.or_item_id = ?
                        ORDER BY im.movement_id
                        """,
                        Integer.class,
                        requestItem.getOrItemId()
                );

        assertEquals(
                List.of(-30, -15),
                changeQuantities
        );

        Integer totalChange = jdbcTemplate.queryForObject(
                """
                SELECT SUM(im.change_qty)
                FROM inventory_movements im
                JOIN outbound_lot_details d
                  ON im.detail_id = d.detail_id
                WHERE d.or_item_id = ?
                """,
                Integer.class,
                requestItem.getOrItemId()
        );

        assertEquals(-45, totalChange);

        Integer invalidCount = jdbcTemplate.queryForObject(
                """
                SELECT COUNT(*)
                FROM inventory_movements im
                JOIN outbound_lot_details d
                  ON im.detail_id = d.detail_id
                WHERE d.or_item_id = ?
                  AND (
                      im.before_qty + im.change_qty
                          <> im.after_qty
                      OR im.movement_type <> 'OUTBOUND'
                      OR im.actor_id <> ?
                      OR im.change_qty <> -d.deducted_qty
                  )
                """,
                Integer.class,
                requestItem.getOrItemId(),
                approverId
        );

        assertEquals(0, invalidCount);

        System.out.println("재고 이동 이력 등록 성공!");
    }


    // 6. 다른 부서 품목 출고 방지
    @Test
    void invalidDepartmentTest() {

        Long otherDepartmentId =
                jdbcTemplate.queryForObject(
                        """
                        SELECT department_id
                        FROM departments
                        WHERE dept_code = 'COSMETIC'
                        """,
                        Long.class
                );

        var error = assertThrows(
                com.stockon.common.exception.BusinessException.class,
                () -> outboundStockService.validateStock(
                        otherDepartmentId,
                        fefoItemId,
                        10
                )
        );
        assertEquals(com.stockon.common.exception.ErrorCode.ACCESS_DENIED, error.getErrorCode());

        System.out.println("타 부서 품목 출고 방지 성공!");
    }


    // 7. 유통기한 만료 LOT 출고 방지
    @Test
    void expiredLotTest() {

        createLot(
                fefoItemId,
                "LOT-EXPIRED",
                100,
                -1,
                30
        );

        OutboundRequestItem requestItem =
                createOutboundItem(fefoItemId, 45);

        outboundStockService.deductStock(
                departmentId,
                requestItem,
                approverId
        );

        assertEquals(
                100,
                getLotQuantity(fefoItemId, "LOT-EXPIRED")
        );

        assertEquals(
                0,
                getLotQuantity(fefoItemId, "LOT-A002")
        );

        assertEquals(
                25,
                getLotQuantity(fefoItemId, "LOT-A003")
        );

        System.out.println("유통기한 만료 LOT 출고 방지 성공!");
    }
}
