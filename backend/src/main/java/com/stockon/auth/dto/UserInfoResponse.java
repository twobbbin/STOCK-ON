package com.stockon.auth.dto;

import com.stockon.user.domain.Role;
import com.stockon.user.domain.User;

public record UserInfoResponse(

        Long userId,
        Long departmentId,
        String loginId,
        String name,
        String employeeNo,
        Role role

) {

    public static UserInfoResponse from(User user) {

        return new UserInfoResponse(
                user.getUserId(),
                user.getDepartmentId(),
                user.getLoginId(),
                user.getName(),
                user.getEmployeeNo(),
                user.getRole()
        );
    }
}