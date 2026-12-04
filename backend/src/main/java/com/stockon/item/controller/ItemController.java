
package com.stockon.item.controller;

import com.stockon.item.dto.ItemCreateRequest;
import com.stockon.item.dto.ItemStatusRequest;
import com.stockon.item.dto.ItemUpdateRequest;
import com.stockon.item.service.ItemService;

import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/items")
public class ItemController {

    private final ItemService itemService;

    public ItemController(ItemService itemService) {
        this.itemService = itemService;
    }

    @GetMapping
    public ResponseEntity<?> getItems(
        @RequestParam(required = false) String keyword,
        @RequestParam(required = false) Long departmentId,
        @RequestParam(required = false) Boolean isActive
    ) {
        return ResponseEntity.ok(
            itemService.getItemList(keyword, departmentId, isActive)
        );
    }

    @GetMapping("/{itemId}")
    public ResponseEntity<?> getItemDetail(
        @PathVariable Long itemId
    ) {
        return ResponseEntity.ok(
            itemService.getItemDetail(itemId)
        );
    }

    @PostMapping
    public ResponseEntity<?> createItem(
        @Valid @RequestBody ItemCreateRequest request
    ) {
        Long itemId = itemService.createItem(request);

        Map<String, Object> result = new HashMap<>();
        result.put("itemId", itemId);
        result.put("message", "품목 등록이 완료되었습니다.");

        return ResponseEntity
            .status(HttpStatus.CREATED)
            .body(result);
    }

    @PutMapping("/{itemId}")
    public ResponseEntity<?> updateItem(
        @PathVariable Long itemId,
        @Valid @RequestBody ItemUpdateRequest request
    ) {
        itemService.updateItem(itemId, request);

        Map<String, Object> result = new HashMap<>();
        result.put("itemId", itemId);
        result.put("message", "품목 정보가 수정되었습니다.");

        return ResponseEntity.ok(result);
    }

    @PatchMapping("/{itemId}/status")
    public ResponseEntity<?> updateItemStatus(
        @PathVariable Long itemId,
        @Valid @RequestBody ItemStatusRequest request
    ) {
        itemService.updateItemStatus(itemId, request.getActive());

        Map<String, Object> result = new HashMap<>();
        result.put("itemId", itemId);
        result.put("active", request.getActive());
        result.put("message", "품목 상태가 변경되었습니다.");

        return ResponseEntity.ok(result);
    }
}
