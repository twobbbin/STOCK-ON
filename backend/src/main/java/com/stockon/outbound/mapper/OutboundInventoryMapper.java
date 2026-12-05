package com.stockon.outbound.mapper;

import com.stockon.outbound.domain.OutboundInventoryLot;

import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.List;

@Mapper
public interface OutboundInventoryMapper {

    // 품목 존재 여부, 활성 상태 및 소속 부서 검증
    int countAvailableItem(
            @Param("itemId") Long itemId,
            @Param("departmentId") Long departmentId
    );

    @org.apache.ibatis.annotations.Select("SELECT department_id FROM items WHERE item_id = #{itemId}")
    Long findItemDepartment(@Param("itemId") Long itemId);

    // 유효기간 관리 대상 품목 여부 조회
    Boolean findHasExpiration(
            @Param("itemId") Long itemId
    );

    // 품목별 가용 재고 합계 조회
    long sumAvailableQuantity(
            @Param("itemId") Long itemId
    );

    // FEFO 기준 LOT 조회 및 행 잠금
    List<OutboundInventoryLot> findLotsByFefoForUpdate(
            @Param("itemId") Long itemId
    );

    // FIFO 기준 LOT 조회 및 행 잠금
    List<OutboundInventoryLot> findLotsByFifoForUpdate(
            @Param("itemId") Long itemId
    );

    // LOT 재고 차감 및 version 증가
    int deductLotQuantity(
            @Param("lotId") Long lotId,
            @Param("deductedQty") Integer deductedQty,
            @Param("version") Integer version
    );

    // 출고 재고 이동 이력 저장
    int insertOutboundMovement(
            @Param("itemId") Long itemId,
            @Param("lotId") Long lotId,
            @Param("detailId") Long detailId,
            @Param("actorId") Long actorId,
            @Param("beforeQty") Integer beforeQty,
            @Param("changeQty") Integer changeQty,
            @Param("afterQty") Integer afterQty
    );

}