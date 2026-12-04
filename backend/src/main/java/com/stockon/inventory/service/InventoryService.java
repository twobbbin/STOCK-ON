
package com.stockon.inventory.service;

import com.stockon.inventory.dto.SafetyStockUpdateRequest;
import com.stockon.inventory.mapper.InventoryMapper;

import org.springframework.stereotype.Service;
import com.stockon.common.security.InventoryAccess;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

@Service
public class InventoryService {

    private final InventoryMapper inventoryMapper;

    public InventoryService(InventoryMapper inventoryMapper) {
        this.inventoryMapper = inventoryMapper;
    }

    // LOT별 재고 조회
    public List<Map<String, Object>> getInventoryLots(
        Long departmentId,
        Long itemId,
        String keyword,
        String expirationStatus,
        String stockStatus
    ) {
        validateExpirationStatus(expirationStatus);
        validateStockStatus(stockStatus);

        return inventoryMapper.findInventoryLots(
            departmentId,
            itemId,
            normalize(keyword),
            expirationStatus,
            stockStatus
        );
    }

    // 품목별 재고 요약
    public List<Map<String, Object>> getInventorySummary(
        Long departmentId,
        String keyword,
        String stockStatus
    ) {
        validateStockStatus(stockStatus);

        return inventoryMapper.findInventorySummary(
            departmentId,
            normalize(keyword),
            stockStatus
        );
    }

    // 재고 이동 이력
    public List<Map<String, Object>> getInventoryMovements(
        Long departmentId,
        Long itemId,
        String movementType,
        LocalDate fromDate,
        LocalDate toDate
    ) {
        validateMovementType(movementType);

        if (fromDate != null && toDate != null
            && fromDate.isAfter(toDate)) {
            throw new IllegalArgumentException(
                "시작일은 종료일보다 늦을 수 없습니다."
            );
        }

        return inventoryMapper.findInventoryMovements(
            departmentId,
            itemId,
            movementType,
            fromDate,
            toDate
        );
    }

    // 안전재고 변경
    @Transactional
    public void updateSafetyStock(
        Long itemId,
        SafetyStockUpdateRequest request
    ) {
        InventoryAccess.own(inventoryMapper.findItemDepartment(itemId));
        if (inventoryMapper.countItemById(itemId) == 0) {
            throw new IllegalArgumentException(
                "존재하지 않는 품목입니다."
            );
        }

        int updatedRows = inventoryMapper.updateSafetyStock(
            itemId,
            request.getSafetyStock()
        );

        if (updatedRows != 1) {
            throw new IllegalStateException(
                "안전재고 변경에 실패했습니다."
            );
        }
    }

    private String normalize(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }

        return value.trim();
    }

    private void validateExpirationStatus(String status) {
        if (status == null || status.isBlank()) {
            return;
        }

        if (!List.of(
            "NO_EXPIRATION",
            "EXPIRED",
            "EXPIRING",
            "NORMAL"
        ).contains(status)) {
            throw new IllegalArgumentException(
                "올바르지 않은 유통기한 상태입니다."
            );
        }
    }

    private void validateStockStatus(String status) {
        if (status == null || status.isBlank()) {
            return;
        }

        if (!List.of("LOW", "NORMAL").contains(status)) {
            throw new IllegalArgumentException(
                "올바르지 않은 재고 상태입니다."
            );
        }
    }

    private void validateMovementType(String type) {
        if (type == null || type.isBlank()) {
            return;
        }

        if (!List.of(
            "INBOUND",
            "OUTBOUND",
            "ADJUSTMENT"
        ).contains(type)) {
            throw new IllegalArgumentException(
                "올바르지 않은 재고 이동 유형입니다."
            );
        }
    }
}
