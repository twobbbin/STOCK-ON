package com.stockon.user.dto;

import com.stockon.user.domain.Role;
import com.stockon.user.domain.User;

import java.time.LocalDateTime;

public record UserResponse(

        Long userId,
        Long departmentId,
        String loginId,
        String name,
        String employeeNo,
        Role role,
        Boolean isActive,
        LocalDateTime createdAt,
        LocalDateTime updatedAt

) {

    public static UserResponse from(User user) {

        return new UserResponse(
                user.getUserId(),
                user.getDepartmentId(),
                user.getLoginId(),
                user.getName(),
                user.getEmployeeNo(),
                user.getRole(),
                user.getIsActive(),
                user.getCreatedAt(),
                user.getUpdatedAt()
        );
    }
}