
package com.stockon.inventory.controller;

import com.stockon.inventory.dto.SafetyStockUpdateRequest;
import com.stockon.inventory.service.InventoryService;

import jakarta.validation.Valid;

import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.HashMap;
import java.util.Map;

@RestController
@RequestMapping("/api/inventory")
public class InventoryController {

    private final InventoryService inventoryService;

    public InventoryController(InventoryService inventoryService) {
        this.inventoryService = inventoryService;
    }

    // LOT별 전체 재고 조회
    @GetMapping
    public ResponseEntity<?> getInventoryLots(
        @RequestParam(required = false) Long departmentId,
        @RequestParam(required = false) Long itemId,
        @RequestParam(required = false) String keyword,
        @RequestParam(required = false) String expirationStatus,
        @RequestParam(required = false) String stockStatus
    ) {
        return ResponseEntity.ok(
            inventoryService.getInventoryLots(
                departmentId,
                itemId,
                keyword,
                expirationStatus,
                stockStatus
            )
        );
    }

    // 품목별 총재고 및 안전재고 현황
    @GetMapping("/summary")
    public ResponseEntity<?> getInventorySummary(
        @RequestParam(required = false) Long departmentId,
        @RequestParam(required = false) String keyword,
        @RequestParam(required = false) String stockStatus
    ) {
        return ResponseEntity.ok(
            inventoryService.getInventorySummary(
                departmentId,
                keyword,
                stockStatus
            )
        );
    }

    // 재고 이동 이력 조회
    @GetMapping("/movements")
    public ResponseEntity<?> getInventoryMovements(
        @RequestParam(required = false) Long departmentId,
        @RequestParam(required = false) Long itemId,
        @RequestParam(required = false) String movementType,

        @RequestParam(required = false)
        @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
        LocalDate fromDate,

        @RequestParam(required = false)
        @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
        LocalDate toDate
    ) {
        return ResponseEntity.ok(
            inventoryService.getInventoryMovements(
                departmentId,
                itemId,
                movementType,
                fromDate,
                toDate
            )
        );
    }

    // 안전재고 변경
    @PatchMapping("/items/{itemId}/safety-stock")
    public ResponseEntity<?> updateSafetyStock(
        @PathVariable Long itemId,
        @Valid @RequestBody SafetyStockUpdateRequest request
    ) {
        inventoryService.updateSafetyStock(itemId, request);

        Map<String, Object> result = new HashMap<>();
        result.put("itemId", itemId);
        result.put("safetyStock", request.getSafetyStock());
        result.put("message", "안전재고가 변경되었습니다.");

        return ResponseEntity.ok(result);
    }
}
