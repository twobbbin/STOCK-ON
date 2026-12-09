package com.stockon.outbound.dto;

import com.stockon.outbound.domain.OutboundStatus;
import lombok.Data;

import java.time.LocalDateTime;

@Data
public class OutboundResponse {

    private Long outboundId;
    private String requestNo;

    private Long departmentId;
    private String departmentName;
    private String departmentPhone;

    private Long requesterId;
    private String requesterName;
    private String requesterRole;

    private Long approverId;
    private String approverName;

    private String usagePurpose;
    private String approvalRequestMode;
        private String emergencyReason;
    private OutboundStatus status;

    private LocalDateTime requestedAt;
    private LocalDateTime approvedAt;
    private LocalDateTime cancelledAt;

    private Integer itemCount;

}