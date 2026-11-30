package com.stockon.audit.controller;

import com.stockon.audit.dto.AuditLogResponse;
import com.stockon.audit.dto.AuditLogPageResponse;
import com.stockon.audit.service.AuditLogService;

import com.stockon.common.response.ApiResponse;

import lombok.RequiredArgsConstructor;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/audit-logs")
@RequiredArgsConstructor
@PreAuthorize("hasRole('SYS_ADMIN')")
public class AuditLogController {

    private final AuditLogService auditLogService;

    // 감사 로그 목록 및 검색
    @GetMapping
    public ApiResponse<AuditLogPageResponse> findAll(

            @RequestParam(required = false)
            Long actorId,

            @RequestParam(required = false)
            String actionType,

            @RequestParam(required = false)
            String targetEntity,

            @RequestParam(defaultValue = "0")
            int page,

            @RequestParam(defaultValue = "20")
            int size

    ) {

        return ApiResponse.success(
                auditLogService.findAll(
                        actorId,
                        actionType,
                        targetEntity,
                        page,
                        size
                )
        );
    }

    // 감사 로그 상세 조회
    @GetMapping("/{logId}")
    public ApiResponse<AuditLogResponse> findById(
            @PathVariable Long logId
    ) {

        return ApiResponse.success(
                auditLogService.findById(logId)
        );
    }
}