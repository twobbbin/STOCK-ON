package com.stockon.outbound.domain;

import lombok.Data;

@Data
public class OutboundRequestItem {

    private Long orItemId;
    private Long outboundId;
    private Long itemId;
    private Integer requestedQty;

}