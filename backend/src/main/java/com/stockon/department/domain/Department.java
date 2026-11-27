package com.stockon.department.domain;

import lombok.Data;
import java.time.LocalDateTime;

@Data
public class Department {

    private Long departmentId;
    private String deptCode;
    private String deptName;
    private Boolean isActive;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
}