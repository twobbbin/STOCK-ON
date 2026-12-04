package com.stockon.outbound.domain;

import lombok.Data;

import java.time.LocalDate;
import java.time.LocalDateTime;

@Data
public class OutboundInventoryLot {

    private Long lotId;
    private Long itemId;

    private String lotNumber;

    private LocalDate manufactureDate;
    private LocalDate expirationDate;

    private Integer quantity;

    private LocalDateTime receivedAt;
    private LocalDateTime updatedAt;

    private Integer version;

}