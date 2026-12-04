package com.stockon.user.domain;

import lombok.Getter;
import lombok.Setter;
import lombok.ToString;
import java.time.LocalDateTime;

@Getter
@Setter
@ToString(exclude = "passwordHash")
public class User {

    private Long userId;
    private Long departmentId;

    private String loginId;
    private String passwordHash;

    private String name;
    private String employeeNo;

    private Role role;
    private Boolean isActive;

    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
}