package com.stockon.user.dto;

import com.stockon.user.domain.Role;
import jakarta.validation.constraints.*;

public record UserUpdateRequest(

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