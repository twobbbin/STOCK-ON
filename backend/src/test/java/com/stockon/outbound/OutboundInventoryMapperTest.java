
package com.stockon.outbound;

import com.stockon.outbound.domain.OutboundInventoryLot;
import com.stockon.outbound.mapper.OutboundInventoryMapper;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
@Transactional
class OutboundInventoryMapperTest {

    @Autowired
    private OutboundInventoryMapper outboundInventoryMapper;


    // 1. 존재하지 않는 품목 검증 테스트
    @Test
    void countAvailableItemTest() {

        int count = outboundInventoryMapper
                .countAvailableItem(-1L, -1L);

        assertEquals(0, count);

        System.out.println("===== 품목 유효성 검증 =====");
        System.out.println("품목 검증 SQL 실행 성공!");
    }


    // 2. 유통기한 관리 여부 조회 테스트
    @Test
    void findHasExpirationTest() {

        Boolean hasExpiration = outboundInventoryMapper
                .findHasExpiration(-1L);

        assertNull(hasExpiration);

        System.out.println("===== 유통기한 관리 여부 조회 =====");
        System.out.println("유통기한 관리 조회 SQL 실행 성공!");
    }


    // 3. 가용 재고 수량 조회 테스트
    @Test
    void sumAvailableQuantityTest() {

        long quantity = outboundInventoryMapper
                .sumAvailableQuantity(-1L);

        assertEquals(0L, quantity);

        System.out.println("===== 가용 재고 수량 조회 =====");
        System.out.println("가용 재고 수량: " + quantity);
        System.out.println("가용 재고 조회 SQL 실행 성공!");
    }


    // 4. FEFO 방식 LOT 조회 테스트
    @Test
    void findLotsByFefoForUpdateTest() {

        List<OutboundInventoryLot> lots =
                outboundInventoryMapper
                        .findLotsByFefoForUpdate(-1L);

        assertNotNull(lots);
        assertTrue(lots.isEmpty());

        System.out.println("===== FEFO LOT 조회 =====");
        System.out.println("조회된 LOT 수: " + lots.size());
        System.out.println("FEFO FOR UPDATE SQL 실행 성공!");
    }


    // 5. FIFO 방식 LOT 조회 테스트
    @Test
    void findLotsByFifoForUpdateTest() {

        List<OutboundInventoryLot> lots =
                outboundInventoryMapper
                        .findLotsByFifoForUpdate(-1L);

        assertNotNull(lots);
        assertTrue(lots.isEmpty());

        System.out.println("===== FIFO LOT 조회 =====");
        System.out.println("조회된 LOT 수: " + lots.size());
        System.out.println("FIFO FOR UPDATE SQL 실행 성공!");
    }


    // 6. 존재하지 않는 LOT 차감 방지 테스트
    @Test
    void deductLotQuantityTest() {

        int updatedRows = outboundInventoryMapper
                .deductLotQuantity(-1L, 10, 0);

        assertEquals(0, updatedRows);

        System.out.println("===== LOT 재고 차감 검증 =====");
        System.out.println("변경된 행 수: " + updatedRows);
        System.out.println("존재하지 않는 LOT 차감 방지 성공!");
    }

}
