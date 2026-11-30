
package com.stockon.item.dto;

import jakarta.validation.constraints.NotNull;

public class ItemStatusRequest {

    @NotNull
    private Boolean active;

    public Boolean getActive() {
        return active;
    }

    public void setActive(Boolean active) {
        this.active = active;
    }
}
