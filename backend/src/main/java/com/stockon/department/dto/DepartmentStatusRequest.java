package com.stockon.department.dto;

import jakarta.validation.constraints.NotNull;

public record DepartmentStatusRequest(

        @NotNull(message = "부서 상태는 필수입니다.")
        Boolean isActive

) {
}