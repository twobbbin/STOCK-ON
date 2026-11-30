package com.stockon.user.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record UserPasswordRequest(

        @NotBlank(message = "새 비밀번호는 필수입니다.")
        @Size(min = 8, max = 72)
        String password

) {
}