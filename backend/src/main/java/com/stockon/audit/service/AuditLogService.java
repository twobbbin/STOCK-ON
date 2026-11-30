package com.stockon.audit.service;

import com.stockon.audit.domain.AuditLog;
import com.stockon.audit.dto.AuditLogResponse;
import com.stockon.audit.dto.AuditLogPageResponse;
import com.stockon.audit.mapper.AuditLogMapper;

import com.stockon.common.exception.BusinessException;
import com.stockon.common.exception.ErrorCode;

import lombok.RequiredArgsConstructor;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import tools.jackson.databind.ObjectMapper;

import java.util.List;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class AuditLogService {

    private final AuditLogMapper auditLogMapper;

    private final ObjectMapper objectMapper;

    // 감사 로그 저장
    @Transactional
    public void record(
            Long actorId,
            String actionType,
            String targetEntity,
            Long targetId,
            String detail,
            Object beforeData,
            Object afterData
    ) {

        AuditLog auditLog = new AuditLog();

        auditLog.setActorId(actorId);
        auditLog.setActionType(actionType);
        auditLog.setTargetEntity(targetEntity);
        auditLog.setTargetId(targetId);
        auditLog.setDetail(detail);

        auditLog.setBeforeData(toJson(beforeData));
        auditLog.setAfterData(toJson(afterData));

        auditLogMapper.insert(auditLog);
    }

    // 감사 로그 상세 조회
    public AuditLogResponse findById(Long logId) {

        AuditLog auditLog = auditLogMapper.findById(logId)
                .orElseThrow(() ->
                        new BusinessException(
                                ErrorCode.AUDIT_LOG_NOT_FOUND
                        )
                );

        return AuditLogResponse.from(auditLog);
    }

    // 감사 로그 목록 조회
    public AuditLogPageResponse findAll(
            Long actorId,
            String actionType,
            String targetEntity,
            int page,
            int size
    ) {

        if (page < 0 || size < 1 || size > 100) {

            throw new BusinessException(
                    ErrorCode.INVALID_INPUT
            );
        }

        long offset = (long) page * size;

        List<AuditLogResponse> content =
                auditLogMapper.findAll(
                        actorId,
                        actionType,
                        targetEntity,
                        size,
                        offset
                )
                .stream()
                .map(AuditLogResponse::from)
                .toList();

        long totalElements = auditLogMapper.countAll(
                actorId,
                actionType,
                targetEntity
        );

        long totalPages =
                (long) Math.ceil(
                        (double) totalElements / size
                );

        return new AuditLogPageResponse(
                content,
                page,
                size,
                totalElements,
                totalPages
        );
    }

    // 객체를 JSON 문자열로 변환
    private String toJson(Object data) {

        if (data == null) {
            return null;
        }

        try {

            return objectMapper.writeValueAsString(data);

        } catch (Exception e) {

            throw new BusinessException(
                    ErrorCode.AUDIT_LOG_SERIALIZATION_FAILED
            );
        }
    }
}