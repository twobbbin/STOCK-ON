package com.stockon.supplier.controller;

import com.stockon.common.response.ApiResponse;
import com.stockon.common.security.CustomUserDetails;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.access.prepost.PreAuthorize;
import com.stockon.supplier.dto.SupplierDto;
import com.stockon.supplier.service.SupplierService;
import jakarta.validation.Valid;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/suppliers")
@RequiredArgsConstructor
public class SupplierController {

    private final SupplierService supplierService;

    @GetMapping
    public ResponseEntity<ApiResponse<List<SupplierDto.Response>>> getSuppliers(
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) String status) {
        return ResponseEntity.ok(ApiResponse.success(supplierService.getSuppliers(keyword, status)));
    }

    @GetMapping("/{supplierId}")
    public ResponseEntity<ApiResponse<SupplierDto.Response>> getSupplier(@PathVariable Long supplierId) {
        return ResponseEntity.ok(ApiResponse.success(supplierService.getSupplier(supplierId)));
    }

    @PreAuthorize("hasRole('MANAGER')")
    @PostMapping
    public ResponseEntity<ApiResponse<SupplierDto.Response>> createSupplier(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @Valid @RequestBody SupplierDto.SaveRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success("신규 거래처가 등록되었습니다.", supplierService.createSupplier(userDetails != null ? userDetails.getUserId() : null, req)));
    }

    @PreAuthorize("hasRole('MANAGER')")
    @PutMapping("/{supplierId}")
    public ResponseEntity<ApiResponse<SupplierDto.Response>> updateSupplier(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @PathVariable Long supplierId,
            @Valid @RequestBody SupplierDto.SaveRequest req) {
        return ResponseEntity.ok(
                ApiResponse.success("거래처 정보가 수정되었습니다.", supplierService.updateSupplier(userDetails != null ? userDetails.getUserId() : null, supplierId, req)));
    }

    @PreAuthorize("hasRole('MANAGER')")
    @DeleteMapping("/{supplierId}")
    public ResponseEntity<ApiResponse<Void>> deactivateSupplier(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @PathVariable Long supplierId) {
        supplierService.deactivateSupplier(userDetails != null ? userDetails.getUserId() : null, supplierId);
        return ResponseEntity.ok(ApiResponse.success("거래처가 비활성화되었습니다.", null));
    }
    @PreAuthorize("hasAnyRole('STAFF','MANAGER','DIRECTOR')")
    @GetMapping("/{supplierId}/items")
    public ResponseEntity<ApiResponse<List<SupplierDto.ItemResponse>>> getItems(@PathVariable Long supplierId) {
        return ResponseEntity.ok(ApiResponse.success(supplierService.getItems(supplierId)));
    }
    @PreAuthorize("hasRole('MANAGER')")
    @PostMapping("/{supplierId}/items")
    public ResponseEntity<ApiResponse<Void>> registerItems(@AuthenticationPrincipal CustomUserDetails user,
            @PathVariable Long supplierId, @Valid @RequestBody SupplierDto.ItemRegistration req) {
        supplierService.registerItems(user.getUserId(),supplierId,req);
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success("취급 품목이 등록되었습니다.",null));
    }
    @PreAuthorize("hasRole('MANAGER')")
    @DeleteMapping("/{supplierId}/items/{itemId}")
    public ResponseEntity<ApiResponse<Void>> removeItem(@AuthenticationPrincipal CustomUserDetails user,
            @PathVariable Long supplierId,@PathVariable Long itemId) {
        supplierService.removeItem(user.getUserId(),supplierId,itemId);
        return ResponseEntity.ok(ApiResponse.success("취급 품목이 삭제되었습니다.",null));
    }

}
