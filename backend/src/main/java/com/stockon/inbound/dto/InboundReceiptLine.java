
package com.stockon.inbound.dto;

public class InboundReceiptLine {

    private Long irItemId;
    private Long inboundId;
    private Long purchaseId;
    private Long prItemId;
    private Long itemId;
    private Long lotId;
    private Long receivedQty;

    public Long getIrItemId() {
        return irItemId;
    }

    public void setIrItemId(Long irItemId) {
        this.irItemId = irItemId;
    }

    public Long getInboundId() {
        return inboundId;
    }

    public void setInboundId(Long inboundId) {
        this.inboundId = inboundId;
    }

    public Long getPurchaseId() {
        return purchaseId;
    }

    public void setPurchaseId(Long purchaseId) {
        this.purchaseId = purchaseId;
    }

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

    public Long getLotId() {
        return lotId;
    }

    public void setLotId(Long lotId) {
        this.lotId = lotId;
    }

    public Long getReceivedQty() {
        return receivedQty;
    }

    public void setReceivedQty(Long receivedQty) {
        this.receivedQty = receivedQty;
    }
}
