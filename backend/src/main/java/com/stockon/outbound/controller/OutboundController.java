package com.stockon.outbound.controller;

import com.stockon.common.response.ApiResponse;
import com.stockon.common.security.CustomUserDetails;
import com.stockon.common.exception.BusinessException;
import com.stockon.common.exception.ErrorCode;
import com.stockon.outbound.dto.*;
import com.stockon.outbound.service.OutboundService;
import com.stockon.outbound.mapper.OutboundMapper;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/api/outbound")
@RequiredArgsConstructor
@PreAuthorize("hasAnyRole('STAFF','MANAGER','DIRECTOR')")
public class OutboundController {
    private final OutboundService outboundService;
    private final OutboundMapper outboundMapper;

    @GetMapping
    public ApiResponse<List<OutboundResponse>> list(@AuthenticationPrincipal CustomUserDetails user) {
        return ApiResponse.success(user.getRole().name().equals("ROLE_DIRECTOR")
            ? outboundService.getAllOutboundRequests() : outboundService.getOutboundRequests(department(user)));
    }
    @GetMapping("/items")
    @PreAuthorize("hasAnyRole('STAFF','MANAGER')")
    public ApiResponse<List<OutboundItemOption>> items(@AuthenticationPrincipal CustomUserDetails user) {
        return ApiResponse.success(outboundMapper.findAvailableItems(department(user)));
    }
    @GetMapping("/{id}")
    public ApiResponse<OutboundDetailResponse> detail(@PathVariable("id") Long id, @AuthenticationPrincipal CustomUserDetails user) {
        return ApiResponse.success(user.getRole().name().equals("ROLE_DIRECTOR")
            ? outboundService.getAllOutboundDetail(id) : outboundService.getOutboundDetail(id, department(user)));
    }
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('STAFF','MANAGER')")
    public ApiResponse<OutboundDetailResponse> create(@Valid @RequestBody OutboundCreateRequest request, @AuthenticationPrincipal CustomUserDetails user) {
        return ApiResponse.success("출고 요청 등록 성공", outboundService.createOutboundRequest(department(user), user.getUserId(), request));
    }
    @PatchMapping("/{id}/cancel")
    @PreAuthorize("hasAnyRole('STAFF','MANAGER')")
    public ApiResponse<Void> cancel(@PathVariable("id") Long id, @AuthenticationPrincipal CustomUserDetails user) {
        outboundService.getOutboundDetail(id, department(user));
        outboundService.cancelOutboundRequest(id, user.getUserId());
        return ApiResponse.success("출고 요청 취소 성공", null);
    }
    private Long department(CustomUserDetails user) {
        if (user.getDepartmentId() == null || user.getDepartmentId() <= 0) throw new BusinessException(ErrorCode.ACCESS_DENIED);
        return user.getDepartmentId();
    }
}
