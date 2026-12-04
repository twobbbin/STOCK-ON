
package com.stockon.inbound.service;

import com.stockon.inbound.dto.InboundCompleteRequest;
import com.stockon.inbound.dto.InboundLotRequest;
import com.stockon.inbound.dto.InboundReceiptHeader;
import com.stockon.inbound.dto.InboundReceiptLine;
import com.stockon.inbound.dto.InventoryLotInfo;
import com.stockon.inbound.dto.PurchaseItemInfo;
import com.stockon.inbound.mapper.InboundMapper;
import com.stockon.common.exception.BusinessException;
import com.stockon.common.exception.ErrorCode;

import org.springframework.stereotype.Service;
import com.stockon.common.security.InventoryAccess;
import org.springframework.transaction.annotation.Transactional;

import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@Service
public class InboundService {

    private final InboundMapper inboundMapper;

    public InboundService(InboundMapper inboundMapper) {
        this.inboundMapper = inboundMapper;
    }

    public List<Map<String, Object>> getApprovedPurchases() {
        var actor = InventoryAccess.manager();
        return inboundMapper.findApprovedPurchases().stream()
                .filter(p -> p.get("departmentId") instanceof Number n && n.longValue() == actor.getDepartmentId())
                .toList();
    }

    public Map<String, Object> getPurchaseDetail(Long purchaseId) {

        Map<String, Object> purchase = inboundMapper.findPurchaseDetail(purchaseId);

        if (purchase == null) {
            throw new IllegalArgumentException("존재하지 않는 발주입니다.");
        }

        InventoryAccess.own(purchase.get("departmentId"));
        List<PurchaseItemInfo> items = inboundMapper.findPurchaseItems(purchaseId);

        purchase.put("items", items);

        return purchase;
    }

    @Transactional
    public Map<String, Object> completeInbound(
            Long purchaseId,
            InboundCompleteRequest request) {

        request.setReceiverId(InventoryAccess.manager().getUserId());
        Long approvedPurchaseId = inboundMapper.findApprovedPurchaseForUpdate(purchaseId);

        if (approvedPurchaseId == null) {
            throw new BusinessException(
                    ErrorCode.INVALID_DOCUMENT_STATUS,
                    "이미 입고가 완료되었거나 입고 가능한 발주 상태가 아닙니다.");
        }
        getPurchaseDetail(purchaseId);
        if (inboundMapper.countActiveReceiver(request.getReceiverId()) == 0) {
            throw new IllegalArgumentException(
                    "유효한 입고 담당자 정보가 없습니다.");
        }

        List<PurchaseItemInfo> purchaseItems = inboundMapper.findPurchaseItemsForUpdate(purchaseId);

        if (purchaseItems.isEmpty()) {
            throw new IllegalStateException(
                    "발주에 등록된 품목이 없습니다.");
        }

        Map<Long, PurchaseItemInfo> purchaseItemMap = new HashMap<>();

        for (PurchaseItemInfo item : purchaseItems) {
            purchaseItemMap.put(item.getPrItemId(), item);
        }

        Map<Long, Long> receivedTotals = new HashMap<>();
        Set<String> duplicateLotCheck = new HashSet<>();

        if (request.getItems() == null || request.getItems().isEmpty()) {
            throw new IllegalArgumentException(
                    "입고할 품목 정보를 입력해야 합니다.");
        }

        for (InboundLotRequest line : request.getItems()) {

            PurchaseItemInfo purchaseItem = purchaseItemMap.get(line.getPrItemId());

            if (purchaseItem == null) {
                throw new IllegalArgumentException(
                        "발주에 포함되지 않은 품목이 있습니다.");
            }

            if (!purchaseItem.getItemId().equals(line.getItemId())) {
                throw new IllegalArgumentException(
                        "발주 품목과 입고 품목이 일치하지 않습니다.");
            }

            if (line.getLotNumber() == null ||
                    line.getLotNumber().isBlank()) {
                throw new IllegalArgumentException(
                        "LOT 번호를 입력해야 합니다.");
            }

            if (line.getReceivedQty() == null ||
                    line.getReceivedQty() <= 0) {
                throw new IllegalArgumentException(
                        "입고 수량은 1개 이상이어야 합니다.");
            }

            if (Boolean.TRUE.equals(purchaseItem.getHasExpiration())
                    && line.getExpirationDate() == null) {
                throw new IllegalArgumentException(
                        purchaseItem.getItemName()
                                + "은(는) 유통기한 입력이 필요합니다.");
            }

            if (line.getManufactureDate() != null
                    && line.getExpirationDate() != null
                    && line.getExpirationDate()
                            .isBefore(line.getManufactureDate())) {
                throw new IllegalArgumentException(
                        "유통기한은 제조일보다 빠를 수 없습니다.");
            }

            String lotKey = line.getPrItemId() + "|"
                    + line.getItemId() + "|"
                    + line.getLotNumber().trim() + "|"
                    + line.getManufactureDate() + "|"
                    + line.getExpirationDate();

            if (!duplicateLotCheck.add(lotKey)) {
                throw new IllegalArgumentException(
                        "동일한 발주 품목과 LOT 정보가 중복 입력되었습니다. "
                                + "수량을 합쳐서 입력해 주세요.");
            }

            receivedTotals.merge(
                    line.getPrItemId(),
                    line.getReceivedQty(),
                    Long::sum);
        }

        for (PurchaseItemInfo purchaseItem : purchaseItems) {

            Long receivedQty = receivedTotals.getOrDefault(purchaseItem.getPrItemId(), 0L);

            if (!receivedQty.equals(purchaseItem.getRequestedQty())) {
                throw new IllegalArgumentException(
                        purchaseItem.getItemName()
                                + "의 입고 수량이 발주 수량과 다릅니다. "
                                + "발주 수량: " + purchaseItem.getRequestedQty()
                                + ", 입고 수량: " + receivedQty);
            }
        }

        InboundReceiptHeader receipt = new InboundReceiptHeader();

        receipt.setPurchaseId(purchaseId);
        receipt.setReceiverId(request.getReceiverId());
        receipt.setInboundNo(
                "IN-" + UUID.randomUUID()
                        .toString()
                        .replace("-", "")
                        .substring(0, 16)
                        .toUpperCase());
        receipt.setNote(request.getNote());

        if (inboundMapper.insertReceipt(receipt) != 1) {
            throw new IllegalStateException(
                    "입고 기본 정보 등록에 실패했습니다.");
        }

        Long inboundId = receipt.getInboundId();

        if (inboundId == null) {
            throw new IllegalStateException(
                    "입고 기본 정보의 생성 ID를 가져오지 못했습니다.");
        }

        long totalReceived = 0L;

        for (InboundLotRequest line : request.getItems()) {

            String lotNumber = line.getLotNumber().trim();

            InventoryLotInfo lot = inboundMapper.findLotForUpdate(
                    line.getItemId(),
                    lotNumber,
                    line.getManufactureDate(),
                    line.getExpirationDate());

            if (lot != null && (!java.util.Objects.equals(lot.getManufactureDate(), line.getManufactureDate())
                    || !java.util.Objects.equals(lot.getExpirationDate(), line.getExpirationDate()))) {
                throw new com.stockon.common.exception.BusinessException(
                        com.stockon.common.exception.ErrorCode.INVALID_INPUT, "기존 LOT 날짜와 일치하지 않습니다.");
            }
            if (lot == null) {

                InventoryLotInfo newLot = new InventoryLotInfo();

                newLot.setItemId(line.getItemId());
                newLot.setLotNumber(lotNumber);
                newLot.setManufactureDate(line.getManufactureDate());
                newLot.setExpirationDate(line.getExpirationDate());
                newLot.setQuantity(0L);
                newLot.setVersion(0L);

                if (inboundMapper.insertLot(newLot) != 1
                        || newLot.getLotId() == null) {
                    throw new IllegalStateException(
                            "LOT 등록 또는 생성 ID 확인에 실패했습니다.");
                }

                lot = newLot;
            }

            Long beforeQty = lot.getQuantity();

            if (beforeQty == null) {
                throw new IllegalStateException(
                        "LOT의 현재 재고 수량을 확인할 수 없습니다.");
            }

            if (inboundMapper.increaseLotQuantity(
                    lot.getLotId(),
                    line.getReceivedQty()) != 1) {
                throw new IllegalStateException(
                        "LOT 재고 수량 변경에 실패했습니다.");
            }

            Long afterQty = beforeQty + line.getReceivedQty();

            InboundReceiptLine receiptLine = new InboundReceiptLine();

            receiptLine.setInboundId(inboundId);
            receiptLine.setPurchaseId(purchaseId);
            receiptLine.setPrItemId(line.getPrItemId());
            receiptLine.setItemId(line.getItemId());
            receiptLine.setLotId(lot.getLotId());
            receiptLine.setReceivedQty(line.getReceivedQty());

            if (inboundMapper.insertReceiptLine(receiptLine) != 1
                    || receiptLine.getIrItemId() == null) {
                throw new IllegalStateException(
                        "입고 상세 정보 등록에 실패했습니다.");
            }

            if (inboundMapper.insertInboundMovement(
                    line.getItemId(),
                    lot.getLotId(),
                    receiptLine.getIrItemId(),
                    request.getReceiverId(),
                    beforeQty,
                    line.getReceivedQty(),
                    afterQty) != 1) {
                throw new IllegalStateException(
                        "입고 재고 이동 이력 등록에 실패했습니다.");
            }

            totalReceived += line.getReceivedQty();
        }

        if (inboundMapper.completePurchase(purchaseId) != 1) {
            throw new IllegalStateException(
                    "발주 완료 상태 변경에 실패했습니다.");
        }

        Map<String, Object> result = new HashMap<>();

        result.put("inboundId", inboundId);
        result.put("inboundNo", receipt.getInboundNo());
        result.put("purchaseId", purchaseId);
        result.put("totalReceivedQty", totalReceived);
        result.put("status", "COMPLETED");
        result.put("message", "입고 처리가 완료되었습니다.");

        return result;
    }
}
