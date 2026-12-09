package com.stockon.user.dto;

import com.stockon.user.domain.Role;
import jakarta.validation.constraints.*;

public record UserUpdateRequest(

        @NotBlank(message = "이름은 필수입니다.")
        @Size(max = 50)
        String name,

        // 기존 요청 호환용: 수정 시 사용하지 않음
        String employeeNo,

        @NotNull(message = "권한은 필수입니다.")
        Role role,

        Long departmentId

) {
}