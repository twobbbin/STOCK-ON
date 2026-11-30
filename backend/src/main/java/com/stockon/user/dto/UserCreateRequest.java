package com.stockon.user.dto;

import com.stockon.user.domain.Role;
import jakarta.validation.constraints.*;

public record UserCreateRequest(

        @NotBlank(message = "로그인 아이디는 필수입니다.")
        @Size(max = 50)
        String loginId,

        @NotBlank(message = "비밀번호는 필수입니다.")
        @Size(min = 8, max = 72)
        String password,

        @NotBlank(message = "이름은 필수입니다.")
        @Size(max = 50)
        String name,

        @NotBlank(message = "사원번호는 필수입니다.")
        @Size(max = 30)
        String employeeNo,

        @NotNull(message = "권한은 필수입니다.")
        Role role,

        Long departmentId

) {
}