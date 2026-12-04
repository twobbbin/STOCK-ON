package com.stockon.approval.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.Getter;
import lombok.Setter;
import jakarta.validation.constraints.Size;
import jakarta.validation.constraints.Positive;

public class ApprovalDto {

    @Getter
    @Setter
    public static class ProcessRequest {
        @NotBlank(message = "문서 유형(PO 또는 OUTBOUND)은 필수입니다.")
        private String docType;

        @NotNull(message = "문서 ID는 필수입니다.")
        @Positive(message = "문서 ID는 양수여야 합니다.")
        private Long docId;

        @NotBlank(message = "결재 결정(APPROVE 또는 REJECT)은 필수입니다.")
        private String decision;

        @Size(max = 500, message = "결재 의견은 500자 이하여야 합니다.")
        private String comment;
    }

    @Getter
    @Setter
    public static class DelegationCreateRequest {
        @NotNull(message = "위임자 ID는 필수입니다.")
        private Long delegatorId;

        @NotNull(message = "대결자 ID는 필수입니다.")
        private Long delegateId;

        @NotBlank(message = "시작일은 필수입니다.")
        private String startDate;

        @NotBlank(message = "종료일은 필수입니다.")
        private String endDate;

        @NotBlank(message = "위임 사유는 필수입니다.")
        private String reason;

        private Boolean active = true;
    }

    @Getter
    @Setter
    public static class DelegationResponse {
        private String id;
        private String delegatorId;
        private String delegatorName;
        private String delegatorRole;
        private String delegateId;
        private String delegateName;
        private String delegateDepartment;
        private String startDate;
        private String endDate;
        private String reason;
        private Boolean active;
        private String createdAt;
    }

    @Getter
    @Setter
    public static class DocHeader {
        private Long docId;
        private Long requesterId;
        private String approvalRequestMode;
        private String emergencyReason;
        private String docNo;
        private Long departmentId;
        private String status;
    }

    @Getter
    @Setter
    public static class OutboundItemRow {
        private Long orItemId;
        private Long itemId;
        private String itemName;
        private String unit;
        private Integer requestedQty;
    }

    @Getter
    @Setter
    public static class LotRow {
        private Long lotId;
        private Long itemId;
        private String lotNumber;
        private Integer quantity;
        private String expirationDate;
    }

    @Getter
    @Setter
    public static class ProcessResponse {
        private String docType;
        private String docId;
        private String docNo;
        private String status;
        private Boolean isDelegated;
        private String approverName;
    }
}
