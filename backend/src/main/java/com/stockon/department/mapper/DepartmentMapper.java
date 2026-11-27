package com.stockon.department.mapper;

import com.stockon.department.domain.Department;
import org.apache.ibatis.annotations.Mapper;
import java.util.List;

@Mapper
public interface DepartmentMapper {

    List<Department> findAll();
}