package com.stockon.outbound.dto;

import lombok.Data;
import lombok.EqualsAndHashCode;

import java.util.List;

@Data
@EqualsAndHashCode(callSuper = true)
public class OutboundDetailResponse extends OutboundResponse {

    private java.time.LocalDateTime approvalActedAt;
    private String approvalComment;
    private List<ItemDetail> items;

    @Data
    public static class ItemDetail {

        private Long orItemId;
        private Long itemId;

        private String sku;
        private String itemName;
        private String unit;

        private Integer requestedQty;

        private List<LotDetail> lots;

    }

    @Data
    public static class LotDetail {

        private Long detailId;
        private Long lotId;

        private String lotNo;
        private Integer deductedQty;

    }

}