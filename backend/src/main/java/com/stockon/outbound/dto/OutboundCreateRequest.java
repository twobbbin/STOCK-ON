package com.stockon.outbound.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

import java.util.List;

@Data
public class OutboundCreateRequest {

    @NotBlank(message = "출고 목적은 필수입니다.")
    private String usagePurpose;
    private String approvalRequestMode;
        private String emergencyReason;

    @NotEmpty(message = "출고 품목을 1개 이상 등록해야 합니다.")
    @Valid
    private List<@NotNull OutboundItemRequest> items;

}