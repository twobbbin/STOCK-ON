
package com.stockon.outbound;

import com.stockon.department.domain.Department;
import com.stockon.department.mapper.DepartmentMapper;

import com.stockon.outbound.dto.OutboundResponse;
import com.stockon.outbound.dto.OutboundDetailResponse;
import com.stockon.outbound.domain.OutboundRequest;
import com.stockon.outbound.domain.OutboundRequestItem;
import com.stockon.outbound.mapper.OutboundMapper;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.transaction.annotation.Transactional;

import javax.sql.DataSource;
import java.sql.Connection;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(properties = {
    "admin.init.enabled=false",
    "spring.datasource.url=jdbc:mysql://${DB_HOST}:${DB_PORT}/stockon_test?serverTimezone=Asia/Seoul&characterEncoding=UTF-8"
})
@Transactional
class OutboundMapperTest {

    @Autowired
    private DataSource dataSource;

    @Autowired
    private DepartmentMapper departmentMapper;

    @Autowired
    private OutboundMapper outboundMapper;


    // 1. MySQL 연결 테스트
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


    // 2. 전체 출고 요청 목록 조회 테스트
    @Test
    void findAllTest() {

        List<OutboundResponse> requests =
                outboundMapper.findAll();

        assertNotNull(requests);

        System.out.println("===== 전체 출고 요청 조회 =====");
        System.out.println("출고 요청 건수: " + requests.size());

        requests.forEach(request ->
                System.out.println(request)
        );

        System.out.println("전체 출고 요청 조회 성공!");
    }


    // 3. 부서별 출고 요청 목록 조회 테스트
    @Test
    void findByDepartmentIdTest() {

        List<Department> departments =
                departmentMapper.findAll();

        assertNotNull(departments);
        assertFalse(departments.isEmpty());

        for (Department department : departments) {

            List<OutboundResponse> requests =
                    outboundMapper.findByDepartmentId(
                            department.getDepartmentId()
                    );

            assertNotNull(requests);

            requests.forEach(request ->
                    assertEquals(
                            department.getDepartmentId(),
                            request.getDepartmentId()
                    )
            );

            System.out.println(
                    department.getDeptName()
                    + " | 출고 요청 건수: "
                    + requests.size()
            );
        }

        System.out.println("부서별 출고 요청 조회 성공!");
    }


    // 4. 존재하지 않는 출고 요청 조회 테스트
    @Test
    void findByIdNotFoundTest() {

        OutboundRequest request =
                outboundMapper.findById(-1L);

        assertNull(request);

        System.out.println("존재하지 않는 출고 요청 조회 성공!");
    }


    // 5. 존재하지 않는 출고 상세 조회 테스트
    @Test
    void findDetailByIdNotFoundTest() {

        OutboundDetailResponse detail =
                outboundMapper.findDetailById(-1L);

        assertNull(detail);

        System.out.println("출고 상세 조회 SQL 실행 성공!");
    }


    // 6. 출고 요청 품목 조회 테스트
    @Test
    void findItemsByOutboundIdTest() {

        List<OutboundRequestItem> items =
                outboundMapper.findItemsByOutboundId(-1L);

        assertNotNull(items);
        assertTrue(items.isEmpty());

        System.out.println("출고 요청 품목 조회 SQL 실행 성공!");
    }


    // 7. 출고 요청 Row Lock SQL 테스트
    @Test
    void findByIdForUpdateTest() {

        OutboundRequest request =
                outboundMapper.findByIdForUpdate(-1L);

        assertNull(request);

        System.out.println("FOR UPDATE SQL 실행 성공!");
    }

}
