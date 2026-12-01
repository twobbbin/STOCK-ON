package com.stockon.outbound.dto;
public record OutboundItemOption(Long itemId, String sku, String itemName, String unit, Boolean hasExpiration, Long availableQty) {}
