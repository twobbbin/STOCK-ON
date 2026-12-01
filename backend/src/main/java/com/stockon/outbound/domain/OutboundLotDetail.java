package com.stockon.outbound.domain;

import lombok.Data;

@Data
public class OutboundLotDetail {

    private Long detailId;
    private Long orItemId;
    private Long itemId;
    private Long lotId;
    private Integer deductedQty;

}