package com.stockon.purchase.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.util.List;
import lombok.Getter;
import lombok.Setter;

public class PurchaseRequestDto {

    @Getter
    @Setter
    public static class CreateRequest {
        private String team;
        private String approvalRequestMode;
        private String emergencyReason;

        @NotNull(message = "거래처 ID는 필수입니다.")
        private Long supplierId;


        @Size(max = 500)
        private String note;

        @NotEmpty(message = "발주 품목은 최소 1개 이상이어야 합니다.")
        @Valid
        private List<LineRequest> lines;
    }

    @Getter
    @Setter
    public static class LineRequest {
        @NotNull(message = "품목 ID는 필수입니다.")
        private Long itemId;

        @NotNull(message = "발주 수량은 필수입니다.")
        @Min(value = 1, message = "발주 수량은 1 이상이어야 합니다.")
        private Integer orderedQty;
    }

    @Getter
    @Setter
    public static class UserContext {
        private Long userId;
        private Long departmentId;
        private String departmentName;
        private String fullName;
        private String role;
        private Boolean isActive;
    }

    @Getter
    @Setter
    public static class ItemInfo {
        private Long itemId;
        private Long departmentId;
        private String sku;
        private String name;
        private String unit;
        private BigDecimal unitPrice;
        private Boolean isActive;
    }

    @Getter
    @Setter
    public static class LineResponse {
        private String itemId;
        private String sku;
        private String itemName;
        private String unit;
        private BigDecimal unitPrice;
        private Integer orderedQty;
        private Integer receivedQty;
    }

    @Getter
    @Setter
    public static class ApprovalEntry {
        private Integer step;
        private String stepName;
        private String approverId;
        private String approverName;
        private String approverRole;
        private String action;
        private String comment;
        private String timestamp;
        private Boolean isDelegated;
        private String delegatorName;
    }

    @Getter
    @Setter
    public static class Response {
        private String id;
        private String poNo;
        private String team;
        private String departmentPhone;
        private String approvalRequestMode;
        private String emergencyReason;
        private String supplierId;
        private String supplierName;
        private String requesterId;
        private String requesterName;
        private String requesterRole;
        private String requestDate;
        private String requestedAt;
        private String cancelledAt;
        private BigDecimal totalAmount;
        private String status;
        private String note;
        private List<LineResponse> lines;
        private List<ApprovalEntry> approvalHistory;
    }
}
