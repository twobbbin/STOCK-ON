package com.stockon;

import com.stockon.user.domain.Role;
import com.stockon.user.domain.User;
import com.stockon.user.mapper.UserMapper;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
@Transactional
class UserMapperTest {

    @Autowired
    private UserMapper userMapper;

    @Test
    void userMapperTest() {

        String suffix = UUID.randomUUID()
                .toString()
                .substring(0, 8);

        String loginId = "test_admin_" + suffix;
        String employeeNo = "TEST-" + suffix;

        BCryptPasswordEncoder encoder =
                new BCryptPasswordEncoder();

        User user = new User();

        user.setDepartmentId(null);
        user.setLoginId(loginId);
        user.setPasswordHash(
                encoder.encode("TestPassword123!")
        );
        user.setName("테스트 관리자");
        user.setEmployeeNo(employeeNo);
        user.setRole(Role.ROLE_SYS_ADMIN);
        user.setIsActive(true);

        // 계정 등록
        assertEquals(1, userMapper.insert(user));
        assertNotNull(user.getUserId());

        // 로그인 아이디 조회
        User found = userMapper.findByLoginId(loginId)
                .orElseThrow();

        assertEquals(user.getUserId(), found.getUserId());
        assertEquals("테스트 관리자", found.getName());
        assertEquals(Role.ROLE_SYS_ADMIN, found.getRole());
        assertTrue(found.getIsActive());
        assertNull(found.getDepartmentId());

        // 비밀번호 검증
        assertTrue(encoder.matches(
                "TestPassword123!",
                found.getPasswordHash()
        ));

        // 사용자 ID 조회
        assertTrue(
                userMapper.findById(user.getUserId()).isPresent()
        );

        // 중복 확인
        assertTrue(userMapper.existsByLoginId(loginId));
        assertTrue(userMapper.existsByEmployeeNo(employeeNo));

        System.out.println("===== 사용자 Mapper 테스트 =====");
        System.out.println("사용자 등록 성공");
        System.out.println("사용자 조회 성공");
        System.out.println("권한 매핑 성공");
        System.out.println("BCrypt 비밀번호 검증 성공");
        System.out.println("중복 확인 성공");
    }
}