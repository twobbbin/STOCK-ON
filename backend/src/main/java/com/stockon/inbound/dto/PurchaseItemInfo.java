
package com.stockon.inbound.dto;

public class PurchaseItemInfo {

    private Long prItemId;
    private Long itemId;
    private String itemCode;
    private String itemName;
    private Long requestedQty;
    private Boolean hasExpiration;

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

    public String getItemCode() {
        return itemCode;
    }

    public void setItemCode(String itemCode) {
        this.itemCode = itemCode;
    }

    public String getItemName() {
        return itemName;
    }

    public void setItemName(String itemName) {
        this.itemName = itemName;
    }

    public Long getRequestedQty() {
        return requestedQty;
    }

    public void setRequestedQty(Long requestedQty) {
        this.requestedQty = requestedQty;
    }

    public Boolean getHasExpiration() {
        return hasExpiration;
    }

    public void setHasExpiration(Boolean hasExpiration) {
        this.hasExpiration = hasExpiration;
    }
}
