package com.stockon;

import com.stockon.department.domain.Department;
import com.stockon.department.mapper.DepartmentMapper;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

import javax.sql.DataSource;
import java.sql.Connection;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(properties = {
    "admin.init.enabled=false",
    "spring.datasource.url=jdbc:mysql://${DB_HOST}:${DB_PORT}/stockon_test?serverTimezone=Asia/Seoul&characterEncoding=UTF-8"
})
class DatabaseConnectionTest {

    @Autowired
    private DataSource dataSource;

    @Autowired
    private DepartmentMapper departmentMapper;

    @Test
    void databaseConnectionTest() throws Exception {

        try (Connection connection = dataSource.getConnection()) {

            assertTrue(connection.isValid(5));
            assertEquals("stockon_test", connection.getCatalog());

            System.out.println("===== DB 연결 테스트 =====");
            System.out.println("MySQL 연결 성공!");
            System.out.println("Database: " + connection.getCatalog());
        }
    }

    @Test
    void departmentSelectTest() {

        List<Department> departments = departmentMapper.findAll();

        assertEquals(3, departments.size());

        assertTrue(departments.stream()
                .anyMatch(d -> "LIVING".equals(d.getDeptCode())));

        assertTrue(departments.stream()
                .anyMatch(d -> "COSMETIC".equals(d.getDeptCode())));

        assertTrue(departments.stream()
                .anyMatch(d -> "HEALTH".equals(d.getDeptCode())));

        System.out.println("===== MyBatis 조회 테스트 =====");

        departments.forEach(department ->
            System.out.println(
                department.getDepartmentId() + " | " +
                department.getDeptCode() + " | " +
                department.getDeptName()
            )
        );

        System.out.println("부서 조회 성공!");
    }
}