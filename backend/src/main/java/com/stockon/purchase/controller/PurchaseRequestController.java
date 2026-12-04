package com.stockon.purchase.controller;

import com.stockon.common.response.ApiResponse;
import com.stockon.common.security.CustomUserDetails;
import com.stockon.purchase.dto.PurchaseRequestDto;
import com.stockon.purchase.service.PurchaseRequestService;
import jakarta.validation.Valid;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/purchase-orders")
@RequiredArgsConstructor
public class PurchaseRequestController {

    private final PurchaseRequestService purchaseRequestService;

    @PreAuthorize("hasAnyRole('STAFF', 'MANAGER')")
    @PostMapping
    public ResponseEntity<ApiResponse<PurchaseRequestDto.Response>> create(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @Valid @RequestBody PurchaseRequestDto.CreateRequest req) {
        Long userId = (userDetails != null) ? userDetails.getUserId() : null;
        PurchaseRequestDto.Response created = purchaseRequestService.createPurchaseOrder(userId, req);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success("발주요청서(" + created.getPoNo() + ")가 전자결재에 상신되었습니다.", created));
    }

    @GetMapping
    public ResponseEntity<ApiResponse<List<PurchaseRequestDto.Response>>> getList(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @RequestParam(required = false) String status) {
        Long userId = (userDetails != null) ? userDetails.getUserId() : null;
        return ResponseEntity.ok(ApiResponse.success(purchaseRequestService.getPurchaseOrders(userId, status)));
    }

    @GetMapping("/{purchaseId}")
    public ResponseEntity<ApiResponse<PurchaseRequestDto.Response>> getDetail(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @PathVariable Long purchaseId) {
        Long userId = (userDetails != null) ? userDetails.getUserId() : null;
        return ResponseEntity.ok(ApiResponse.success(purchaseRequestService.getPurchaseOrderDetail(userId, purchaseId)));
    }

    @PreAuthorize("hasAnyRole('STAFF', 'MANAGER')")
    @PatchMapping("/{purchaseId}/cancel")
    public ResponseEntity<ApiResponse<PurchaseRequestDto.Response>> cancel(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @PathVariable Long purchaseId) {
        Long userId = (userDetails != null) ? userDetails.getUserId() : null;
        return ResponseEntity.ok(
                ApiResponse.success("발주 요청이 취소되었습니다.", purchaseRequestService.cancelPurchaseOrder(userId, purchaseId)));
    }
}
