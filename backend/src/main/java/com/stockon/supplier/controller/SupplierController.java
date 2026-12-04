package com.stockon.supplier.controller;

import com.stockon.common.response.ApiResponse;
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

    @PostMapping
    public ResponseEntity<ApiResponse<SupplierDto.Response>> createSupplier(
            @Valid @RequestBody SupplierDto.SaveRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success("신규 거래처가 등록되었습니다.", supplierService.createSupplier(req)));
    }

    @PutMapping("/{supplierId}")
    public ResponseEntity<ApiResponse<SupplierDto.Response>> updateSupplier(
            @PathVariable Long supplierId,
            @Valid @RequestBody SupplierDto.SaveRequest req) {
        return ResponseEntity.ok(
                ApiResponse.success("거래처 정보가 수정되었습니다.", supplierService.updateSupplier(supplierId, req)));
    }

    @DeleteMapping("/{supplierId}")
    public ResponseEntity<ApiResponse<Void>> deactivateSupplier(@PathVariable Long supplierId) {
        supplierService.deactivateSupplier(supplierId);
        return ResponseEntity.ok(ApiResponse.success("거래처가 비활성화되었습니다.", null));
    }
}
