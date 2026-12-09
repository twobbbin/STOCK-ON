package com.stockon.user.dto;

import com.stockon.user.domain.Role;
import jakarta.validation.constraints.*;

public record UserCreateRequest(

        // 기존 요청 호환용: 서버에서 자동 발급
        String loginId,

        @NotBlank(message = "비밀번호는 필수입니다.")
        @Size(min = 8, max = 72)
        String password,

        @NotBlank(message = "이름은 필수입니다.")
        @Size(max = 50)
        String name,

        // 기존 요청 호환용: 서버에서 자동 발급
        String employeeNo,

        @NotNull(message = "권한은 필수입니다.")
        Role role,

        Long departmentId

) {
}