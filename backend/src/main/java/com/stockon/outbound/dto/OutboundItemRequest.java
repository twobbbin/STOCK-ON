package com.stockon.outbound.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import lombok.Data;

@Data
public class OutboundItemRequest {

    @NotNull(message = "품목 ID는 필수입니다.")
    @Positive(message = "품목 ID는 양수여야 합니다.")
    private Long itemId;

    @NotNull(message = "출고 요청 수량은 필수입니다.")
    @Positive(message = "출고 요청 수량은 1개 이상이어야 합니다.")
    private Integer requestedQty;

}