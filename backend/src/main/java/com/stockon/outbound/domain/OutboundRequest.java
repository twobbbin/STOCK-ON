package com.stockon.outbound.domain;

import lombok.Data;
import java.time.LocalDateTime;

@Data
public class OutboundRequest {

    private Long outboundId;
    private Long departmentId;
    private Long requesterId;
    private Long approverId;

    private String requestNo;
    private String usagePurpose;
    private String approvalRequestMode;
        private String emergencyReason;

    private OutboundStatus status;

    private LocalDateTime requestedAt;
    private LocalDateTime approvedAt;
    private LocalDateTime cancelledAt;

}