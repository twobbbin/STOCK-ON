package com.stockon.department.dto;

import com.stockon.department.domain.Department;

import java.time.LocalDateTime;

public record DepartmentResponse(

        Long departmentId,
        String deptCode,
        String deptName,
        Boolean isActive,
        LocalDateTime createdAt,
        LocalDateTime updatedAt

) {

    public static DepartmentResponse from(
            Department department
    ) {

        return new DepartmentResponse(
                department.getDepartmentId(),
                department.getDeptCode(),
                department.getDeptName(),
                department.getIsActive(),
                department.getCreatedAt(),
                department.getUpdatedAt()
        );
    }
}