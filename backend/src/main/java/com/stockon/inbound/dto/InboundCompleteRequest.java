
package com.stockon.inbound.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.List;

public class InboundCompleteRequest {

    @NotNull
    private Long receiverId;

    @Size(max = 500)
    private String note;

    @NotEmpty
    @Valid
    private List<InboundLotRequest> items;

    public Long getReceiverId() {
        return receiverId;
    }

    public void setReceiverId(Long receiverId) {
        this.receiverId = receiverId;
    }

    public String getNote() {
        return note;
    }

    public void setNote(String note) {
        this.note = note;
    }

    public List<InboundLotRequest> getItems() {
        return items;
    }

    public void setItems(List<InboundLotRequest> items) {
        this.items = items;
    }
}
