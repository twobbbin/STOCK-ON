
package com.stockon.outbound;

import com.stockon.outbound.domain.OutboundInventoryLot;
import com.stockon.outbound.mapper.OutboundInventoryMapper;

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
class OutboundInventoryIntegrationTest {

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private OutboundInventoryMapper outboundInventoryMapper;

    private Long departmentId;
    private Long fefoItemId;
    private Long fifoItemId;


    // 테스트 실행 전 임시 데이터 생성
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

        String suffix = UUID.randomUUID().toString();

        fefoItemId = createItem(
                "FEFO-" + suffix,
                "FEFO 테스트 품목",
                true
        );

        fifoItemId = createItem(
                "FIFO-" + suffix,
                "FIFO 테스트 품목",
                false
        );

        // FEFO 테스트 LOT
        createFefoLot("LOT-A001", 50, 90, 20);
        createFefoLot("LOT-A002", 30, 30, 10);
        createFefoLot("LOT-A003", 40, 60, 15);

        // FIFO 테스트 LOT
        createFifoLot("LOT-B001", 50, 5);
        createFifoLot("LOT-B002", 30, 20);
        createFifoLot("LOT-B003", 40, 10);
    }


    // 테스트 품목 생성
    private Long createItem(
            String itemCode,
            String itemName,
            boolean hasExpiration
    ) {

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
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                departmentId,
                itemCode,
                itemName,
                "TEST",
                "EA",
                hasExpiration,
                10,
                1000,
                true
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


    // FEFO 테스트 LOT 생성
    private void createFefoLot(
            String lotNumber,
            int quantity,
            int expirationDays,
            int receivedDaysAgo
    ) {

        jdbcTemplate.update(
                """
                INSERT INTO inventory_lots (
                    item_id,
                    lot_number,
                    manufacture_date,
                    expiration_date,
                    quantity,
                    received_at,
                    version
                )
                VALUES (
                    ?, ?,
                    DATE_SUB(CURRENT_DATE, INTERVAL 30 DAY),
                    DATE_ADD(CURRENT_DATE, INTERVAL ? DAY),
                    ?,
                    DATE_SUB(NOW(3), INTERVAL ? DAY),
                    0
                )
                """,
                fefoItemId,
                lotNumber,
                expirationDays,
                quantity,
                receivedDaysAgo
        );
    }


    // FIFO 테스트 LOT 생성
    private void createFifoLot(
            String lotNumber,
            int quantity,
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
                    ?, ?, NULL, ?,
                    DATE_SUB(NOW(3), INTERVAL ? DAY),
                    0
                )
                """,
                fifoItemId,
                lotNumber,
                quantity,
                receivedDaysAgo
        );
    }


    // 1. 실제 품목 유효성 검증
    @Test
    void availableItemTest() {

        assertEquals(
                1,
                outboundInventoryMapper.countAvailableItem(
                        fefoItemId,
                        departmentId
                )
        );

        assertEquals(
                Boolean.TRUE,
                outboundInventoryMapper.findHasExpiration(
                        fefoItemId
                )
        );

        assertEquals(
                Boolean.FALSE,
                outboundInventoryMapper.findHasExpiration(
                        fifoItemId
                )
        );

        System.out.println("품목 유효성 검증 성공!");
    }


    // 2. 실제 가용 재고 수량 검증
    @Test
    void availableQuantityTest() {

        assertEquals(
                120L,
                outboundInventoryMapper.sumAvailableQuantity(
                        fefoItemId
                )
        );

        assertEquals(
                120L,
                outboundInventoryMapper.sumAvailableQuantity(
                        fifoItemId
                )
        );

        System.out.println("가용 재고 수량 검증 성공!");
    }


    // 3. FEFO 정렬 순서 검증
    @Test
    void fefoOrderTest() {

        List<OutboundInventoryLot> lots =
                outboundInventoryMapper
                        .findLotsByFefoForUpdate(fefoItemId);

        assertEquals(3, lots.size());

        assertEquals("LOT-A002", lots.get(0).getLotNumber());
        assertEquals("LOT-A003", lots.get(1).getLotNumber());
        assertEquals("LOT-A001", lots.get(2).getLotNumber());

        lots.forEach(lot ->
                System.out.println(
                        lot.getLotNumber() + " | "
                        + lot.getExpirationDate() + " | "
                        + lot.getQuantity()
                )
        );

        System.out.println("FEFO 정렬 검증 성공!");
    }


    // 4. FIFO 정렬 순서 검증
    @Test
    void fifoOrderTest() {

        List<OutboundInventoryLot> lots =
                outboundInventoryMapper
                        .findLotsByFifoForUpdate(fifoItemId);

        assertEquals(3, lots.size());

        assertEquals("LOT-B002", lots.get(0).getLotNumber());
        assertEquals("LOT-B003", lots.get(1).getLotNumber());
        assertEquals("LOT-B001", lots.get(2).getLotNumber());

        lots.forEach(lot ->
                System.out.println(
                        lot.getLotNumber() + " | "
                        + lot.getReceivedAt() + " | "
                        + lot.getQuantity()
                )
        );

        System.out.println("FIFO 정렬 검증 성공!");
    }


    // 5. 실제 재고 차감 및 version 증가 검증
    @Test
    void deductQuantityTest() {

        OutboundInventoryLot lot =
                outboundInventoryMapper
                        .findLotsByFefoForUpdate(fefoItemId)
                        .get(0);

        assertEquals(30, lot.getQuantity());
        assertEquals(0, lot.getVersion());

        int updatedRows =
                outboundInventoryMapper.deductLotQuantity(
                        lot.getLotId(),
                        10,
                        lot.getVersion()
                );

        assertEquals(1, updatedRows);

        Integer quantity = jdbcTemplate.queryForObject(
                """
                SELECT quantity
                FROM inventory_lots
                WHERE lot_id = ?
                """,
                Integer.class,
                lot.getLotId()
        );

        Integer version = jdbcTemplate.queryForObject(
                """
                SELECT version
                FROM inventory_lots
                WHERE lot_id = ?
                """,
                Integer.class,
                lot.getLotId()
        );

        assertEquals(20, quantity);
        assertEquals(1, version);

        System.out.println("재고 차감 및 version 증가 성공!");
    }


    // 6. 재고 초과 차감 방지 검증
    @Test
    void insufficientStockTest() {

        OutboundInventoryLot lot =
                outboundInventoryMapper
                        .findLotsByFefoForUpdate(fefoItemId)
                        .get(0);

        int updatedRows =
                outboundInventoryMapper.deductLotQuantity(
                        lot.getLotId(),
                        100,
                        lot.getVersion()
                );

        assertEquals(0, updatedRows);

        Integer quantity = jdbcTemplate.queryForObject(
                """
                SELECT quantity
                FROM inventory_lots
                WHERE lot_id = ?
                """,
                Integer.class,
                lot.getLotId()
        );

        assertEquals(30, quantity);

        System.out.println("재고 초과 차감 방지 성공!");
    }


    // 7. version 충돌 방지 검증
    @Test
    void versionConflictTest() {

        OutboundInventoryLot lot =
                outboundInventoryMapper
                        .findLotsByFefoForUpdate(fefoItemId)
                        .get(0);

        int firstUpdate =
                outboundInventoryMapper.deductLotQuantity(
                        lot.getLotId(),
                        10,
                        lot.getVersion()
                );

        assertEquals(1, firstUpdate);

        int secondUpdate =
                outboundInventoryMapper.deductLotQuantity(
                        lot.getLotId(),
                        10,
                        lot.getVersion()
                );

        assertEquals(0, secondUpdate);

        Integer quantity = jdbcTemplate.queryForObject(
                """
                SELECT quantity
                FROM inventory_lots
                WHERE lot_id = ?
                """,
                Integer.class,
                lot.getLotId()
        );

        assertEquals(20, quantity);

        System.out.println("version 충돌 방지 성공!");
    }
}
