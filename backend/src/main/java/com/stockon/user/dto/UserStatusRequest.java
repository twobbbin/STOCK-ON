package com.stockon.user.dto;

import jakarta.validation.constraints.NotNull;

public record UserStatusRequest(

        @NotNull(message = "계정 상태는 필수입니다.")
        Boolean isActive

) {
}