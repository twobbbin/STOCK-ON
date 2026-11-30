package com.stockon.auth.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record LoginRequest(

        @NotBlank(message = "아이디를 입력해주세요.")
        @Size(max = 50)
        String loginId,

        @NotBlank(message = "비밀번호를 입력해주세요.")
        @Size(max = 72)
        String password

) {
}