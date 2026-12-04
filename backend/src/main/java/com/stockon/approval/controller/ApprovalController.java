package com.stockon.approval.controller;

import com.stockon.approval.dto.ApprovalDto;
import com.stockon.approval.service.ApprovalService;
import com.stockon.common.response.ApiResponse;
import com.stockon.common.security.CustomUserDetails;
import jakarta.validation.Valid;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.security.access.prepost.PreAuthorize;

@RestController
@RequestMapping("/api/approvals")
@RequiredArgsConstructor
public class ApprovalController {

    private final ApprovalService approvalService;

    @PostMapping
    @PreAuthorize("hasAnyRole('MANAGER', 'DIRECTOR')")
    public ResponseEntity<ApiResponse<ApprovalDto.ProcessResponse>> process(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @Valid @RequestBody ApprovalDto.ProcessRequest req) {

        Long userId = userDetails != null
                ? userDetails.getUserId()
                : null;

        ApprovalDto.ProcessResponse result = approvalService.processApproval(userId, req);

        return ResponseEntity.ok(
                ApiResponse.success("결재 처리가 완료되었습니다.", result));
    }

    @GetMapping("/delegations")
    public ResponseEntity<ApiResponse<List<ApprovalDto.DelegationResponse>>> getDelegations(
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        Long userId = userDetails != null ? userDetails.getUserId() : null;
        return ResponseEntity.ok(ApiResponse.success(approvalService.getDelegations(userId)));
    }

    @PostMapping("/delegations")
    public ResponseEntity<ApiResponse<ApprovalDto.DelegationResponse>> createDelegation(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @Valid @RequestBody ApprovalDto.DelegationCreateRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success("비상대결 설정이 저장되었습니다.",
                        approvalService.createDelegation(userDetails != null ? userDetails.getUserId() : null, req)));
    }

    @PatchMapping("/delegations/{delegationId}/toggle")
    public ResponseEntity<ApiResponse<ApprovalDto.DelegationResponse>> toggleDelegation(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @PathVariable Long delegationId) {
        ApprovalDto.DelegationResponse updated = approvalService
                .toggleDelegation(userDetails != null ? userDetails.getUserId() : null, delegationId);
        String msg = Boolean.TRUE.equals(updated.getActive())
                ? "비상대결이 활성화되었습니다."
                : "비상대결이 비활성화되었습니다.";
        return ResponseEntity.ok(ApiResponse.success(msg, updated));
    }

}