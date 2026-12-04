package com.stockon.department.controller;

import com.stockon.common.response.ApiResponse;
import com.stockon.common.security.CustomUserDetails;
import org.springframework.security.core.annotation.AuthenticationPrincipal;

import com.stockon.department.dto.*;
import com.stockon.department.service.DepartmentService;

import jakarta.validation.Valid;

import lombok.RequiredArgsConstructor;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/departments")
@RequiredArgsConstructor
public class DepartmentController {

    private final DepartmentService departmentService;

    // 전체 부서 조회
    @GetMapping
    public ApiResponse<List<DepartmentResponse>> findAll() {

        return ApiResponse.success(
                departmentService.findAll()
        );
    }

    // 부서 상세 조회
    @GetMapping("/{departmentId}")
    public ApiResponse<DepartmentResponse> findById(
            @PathVariable Long departmentId
    ) {

        return ApiResponse.success(
                departmentService.findById(departmentId)
        );
    }

    // 부서 정보 수정
    @PutMapping("/{departmentId}")
    @PreAuthorize("hasRole('SYS_ADMIN')")
    public ApiResponse<DepartmentResponse> update(
            @PathVariable Long departmentId,
            @Valid @RequestBody DepartmentUpdateRequest request,
            @AuthenticationPrincipal CustomUserDetails actor
    ) {

        return ApiResponse.success(
                "부서 정보가 수정되었습니다.",
                departmentService.update(
                        departmentId,
                        request,
                        actor.getUserId()
                )
        );
    }

    // 부서 상태 변경
    @PatchMapping("/{departmentId}/status")
    @PreAuthorize("hasRole('SYS_ADMIN')")
    public ApiResponse<DepartmentResponse> updateStatus(
            @PathVariable Long departmentId,
            @Valid @RequestBody DepartmentStatusRequest request,
            @AuthenticationPrincipal CustomUserDetails actor
    ) {

        return ApiResponse.success(
                "부서 상태가 변경되었습니다.",
                departmentService.updateStatus(
                        departmentId,
                        request.isActive(),
                        actor.getUserId()
                )
        );  
    }
}
