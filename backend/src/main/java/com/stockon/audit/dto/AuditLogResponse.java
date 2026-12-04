package com.stockon.audit.dto;

import com.stockon.audit.domain.AuditLog;

import java.time.LocalDateTime;

public record AuditLogResponse(

        Long logId,
        Long actorId,
        String actorName,
        String actionType,
        String targetEntity,
        Long targetId,
        String detail,
        String beforeData,
        String afterData,
        LocalDateTime createdAt

) {

    public static AuditLogResponse from(AuditLog auditLog) {

        return new AuditLogResponse(
                auditLog.getLogId(),
                auditLog.getActorId(),
                auditLog.getActorName(),
                auditLog.getActionType(),
                auditLog.getTargetEntity(),
                auditLog.getTargetId(),
                auditLog.getDetail(),
                auditLog.getBeforeData(),
                auditLog.getAfterData(),
                auditLog.getCreatedAt()
        );
    }
}