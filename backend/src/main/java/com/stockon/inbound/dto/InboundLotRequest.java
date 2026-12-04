
package com.stockon.inbound.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;

public class InboundLotRequest {

    @NotNull
    private Long prItemId;

    @NotNull
    private Long itemId;

    @NotBlank
    @Size(max = 100)
    private String lotNumber;

    private LocalDate manufactureDate;

    private LocalDate expirationDate;

    @NotNull
    @Positive
    private Long receivedQty;

    public Long getPrItemId() {
        return prItemId;
    }

    public void setPrItemId(Long prItemId) {
        this.prItemId = prItemId;
    }

    public Long getItemId() {
        return itemId;
    }

    public void setItemId(Long itemId) {
        this.itemId = itemId;
    }

    public String getLotNumber() {
        return lotNumber;
    }

    public void setLotNumber(String lotNumber) {
        this.lotNumber = lotNumber;
    }

    public LocalDate getManufactureDate() {
        return manufactureDate;
    }

    public void setManufactureDate(LocalDate manufactureDate) {
        this.manufactureDate = manufactureDate;
    }

    public LocalDate getExpirationDate() {
        return expirationDate;
    }

    public void setExpirationDate(LocalDate expirationDate) {
        this.expirationDate = expirationDate;
    }

    public Long getReceivedQty() {
        return receivedQty;
    }

    public void setReceivedQty(Long receivedQty) {
        this.receivedQty = receivedQty;
    }
}
