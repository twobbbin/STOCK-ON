
package com.stockon.outbound.service;

import com.stockon.outbound.domain.OutboundInventoryLot;
import com.stockon.outbound.domain.OutboundLotDetail;
import com.stockon.outbound.domain.OutboundRequestItem;
import com.stockon.outbound.mapper.OutboundInventoryMapper;
import com.stockon.outbound.mapper.OutboundMapper;

import lombok.RequiredArgsConstructor;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import com.stockon.common.exception.BusinessException;
import com.stockon.common.exception.ErrorCode;

import java.util.List;

@Service
@RequiredArgsConstructor
public class OutboundStockService {

        private final OutboundInventoryMapper outboundInventoryMapper;
        private final OutboundMapper outboundMapper;

        // 1. 출고 품목 및 가용 재고 검증
        public void validateStock(
                        Long departmentId,
                        Long itemId,
                        Integer requestedQty) {

                if (departmentId == null || departmentId <= 0) {
                        throw new IllegalArgumentException(
                                        "유효하지 않은 부서입니다.");
                }

                if (itemId == null || itemId <= 0) {
                        throw new IllegalArgumentException(
                                        "유효하지 않은 품목입니다.");
                }

                if (requestedQty == null || requestedQty <= 0) {
                        throw new IllegalArgumentException(
                                        "출고 요청 수량은 1개 이상이어야 합니다.");
                }

                int availableItem = outboundInventoryMapper.countAvailableItem(
                                itemId,
                                departmentId);

                if (availableItem == 0) {
                        Long itemDepartment = outboundInventoryMapper.findItemDepartment(itemId);
                        if (itemDepartment != null && !itemDepartment.equals(departmentId)) {
                                throw new BusinessException(ErrorCode.ACCESS_DENIED,
                                                "타 부서 품목은 출고 신청할 수 없습니다. itemId=" + itemId);
                        }
                        throw new IllegalArgumentException(
                                        "해당 부서의 활성 품목이 아닙니다. itemId=" + itemId);
                }

                long availableQuantity = outboundInventoryMapper.sumAvailableQuantity(itemId);

                if (availableQuantity < requestedQty) {
                        throw new BusinessException(
                                        ErrorCode.INSUFFICIENT_STOCK,
                                        "가용 재고가 부족합니다. itemId=" + itemId
                                                        + ", 요청 수량=" + requestedQty
                                                        + ", 가용 수량=" + availableQuantity);
                }
        }

        // 2. FEFO/FIFO 방식으로 LOT 재고 차감
        @Transactional(propagation = Propagation.MANDATORY)
        public void deductStock(
                        Long departmentId,
                        OutboundRequestItem requestItem,
                        Long actorId) {

                if (requestItem == null
                                || requestItem.getOrItemId() == null
                                || requestItem.getOrItemId() <= 0) {

                        throw new IllegalArgumentException(
                                        "유효하지 않은 출고 요청 품목입니다.");
                }

                if (actorId == null || actorId <= 0) {
                        throw new IllegalArgumentException(
                                        "유효하지 않은 처리자입니다.");
                }

                Long itemId = requestItem.getItemId();
                Integer requestedQty = requestItem.getRequestedQty();

                validateStock(
                                departmentId,
                                itemId,
                                requestedQty);

                // 유통기한 관리 여부 확인
                Boolean hasExpiration = outboundInventoryMapper.findHasExpiration(itemId);

                if (hasExpiration == null) {
                        throw new IllegalStateException(
                                        "품목 정보를 조회할 수 없습니다. itemId=" + itemId);
                }

                // FEFO 또는 FIFO 방식 선택 및 Row Lock
                List<OutboundInventoryLot> lots;

                if (hasExpiration) {

                        lots = outboundInventoryMapper
                                        .findLotsByFefoForUpdate(itemId);

                } else {

                        lots = outboundInventoryMapper
                                        .findLotsByFifoForUpdate(itemId);
                }

                // Row Lock 획득 후 실제 가용 재고 재검증
                long lockedAvailableQuantity = lots.stream()
                                .mapToLong(OutboundInventoryLot::getQuantity)
                                .sum();

                if (lockedAvailableQuantity < requestedQty) {
                        throw new BusinessException(
                                        ErrorCode.INSUFFICIENT_STOCK,
                                        "출고 승인 시점의 재고가 부족합니다."
                                                        + " itemId=" + itemId
                                                        + ", 요청 수량=" + requestedQty
                                                        + ", 가용 수량=" + lockedAvailableQuantity);
                }

                // 남은 출고 요청 수량
                int remainingQty = requestedQty;

                // 정렬된 LOT 순서대로 재고 차감
                for (OutboundInventoryLot lot : lots) {

                        if (remainingQty == 0) {
                                break;
                        }

                        int beforeQty = lot.getQuantity();

                        if (beforeQty <= 0) {
                                continue;
                        }

                        int deductedQty = Math.min(
                                        beforeQty,
                                        remainingQty);

                        int afterQty = beforeQty - deductedQty;

                        // LOT 재고 차감 및 version 증가
                        int updatedRows = outboundInventoryMapper.deductLotQuantity(
                                        lot.getLotId(),
                                        deductedQty,
                                        lot.getVersion());

                        if (updatedRows != 1) {
                                throw new IllegalStateException(
                                                "LOT 재고 차감에 실패했습니다."
                                                                + " lotId=" + lot.getLotId());
                        }

                        // 출고 LOT 차감 상세 내역 생성
                        OutboundLotDetail detail = new OutboundLotDetail();

                        detail.setOrItemId(requestItem.getOrItemId());
                        detail.setItemId(itemId);
                        detail.setLotId(lot.getLotId());
                        detail.setDeductedQty(deductedQty);

                        int insertedDetail = outboundMapper.insertOutboundLotDetail(detail);

                        if (insertedDetail != 1
                                        || detail.getDetailId() == null) {

                                throw new IllegalStateException(
                                                "출고 LOT 상세 내역 등록에 실패했습니다.");
                        }

                        // 재고 이동 이력 등록
                        int insertedMovement = outboundInventoryMapper.insertOutboundMovement(
                                        itemId,
                                        lot.getLotId(),
                                        detail.getDetailId(),
                                        actorId,
                                        beforeQty,
                                        -deductedQty,
                                        afterQty);

                        if (insertedMovement != 1) {
                                throw new IllegalStateException(
                                                "재고 이동 이력 등록에 실패했습니다.");
                        }

                        // 남은 요청 수량 갱신
                        remainingQty -= deductedQty;
                }

                // 모든 요청 수량이 정상적으로 차감되었는지 확인
                if (remainingQty != 0) {
                        throw new IllegalStateException(
                                        "출고 요청 수량을 모두 차감하지 못했습니다."
                                                        + " 남은 수량=" + remainingQty);
                }
        }
}
