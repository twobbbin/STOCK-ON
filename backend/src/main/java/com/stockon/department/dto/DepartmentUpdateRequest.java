package com.stockon.department.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record DepartmentUpdateRequest(

        @NotBlank(message = "부서명은 필수입니다.")
        @Size(max = 50)
        String deptName,

        @Size(max = 30, message = "연락처는 30자 이하여야 합니다.")
        String phone

) {
}