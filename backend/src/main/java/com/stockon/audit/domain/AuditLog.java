package com.stockon.audit.domain;

import lombok.Getter;
import lombok.Setter;

import java.time.LocalDateTime;

@Getter
@Setter
public class AuditLog {

    private Long logId;

    private Long actorId;

    private String actorName;

    private String actionType;

    private String targetEntity;

    private Long targetId;

    private String detail;

    private String beforeData;

    private String afterData;

    private LocalDateTime createdAt;
}