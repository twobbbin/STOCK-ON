package com.stockon.department.mapper;

import com.stockon.department.domain.Department;

import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.List;
import java.util.Optional;

@Mapper
public interface DepartmentMapper {

    List<Department> findAll();

    Optional<Department> findById(
            @Param("departmentId") Long departmentId
    );

    boolean existsActiveById(
            @Param("departmentId") Long departmentId
    );

    boolean existsByNameExcludingDepartment(
            @Param("deptName") String deptName,
            @Param("departmentId") Long departmentId
    );

    int countActiveUsers(
            @Param("departmentId") Long departmentId
    );

    int updateInfo(
            @Param("departmentId") Long departmentId,
            @Param("deptName") String deptName,
            @Param("phone") String phone
    );

    int updateStatus(
            @Param("departmentId") Long departmentId,
            @Param("isActive") boolean isActive
    );
}