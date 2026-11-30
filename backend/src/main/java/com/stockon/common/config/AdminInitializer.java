package com.stockon.common.config;

import com.stockon.user.domain.Role;
import com.stockon.user.domain.User;
import com.stockon.user.mapper.UserMapper;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import java.nio.charset.StandardCharsets;

@Slf4j
@Component
@RequiredArgsConstructor
@ConditionalOnProperty(
        name = "admin.init.enabled",
        havingValue = "true"
)
public class AdminInitializer implements CommandLineRunner {

    private final UserMapper userMapper;
    private final PasswordEncoder passwordEncoder;

    @Value("${admin.init.login-id}")
    private String loginId;

    @Value("${admin.init.password}")
    private String password;

    @Value("${admin.init.name}")
    private String name;

    @Value("${admin.init.employee-no}")
    private String employeeNo;

    @Override
    public void run(String... args) {

        var existing = userMapper.findByLoginId(loginId);

        if (existing.isPresent()) {

            if (existing.get().getRole() != Role.ROLE_SYS_ADMIN) {
                throw new IllegalStateException(
                        "초기 관리자 아이디가 다른 계정에서 사용 중입니다."
                );
            }

            log.info("초기 관리자 계정이 이미 존재합니다.");
            return;
        }

        if (password.isBlank()
                || password.length() < 12
                || password.getBytes(StandardCharsets.UTF_8).length > 72) {
            throw new IllegalStateException(
                    "초기 관리자 비밀번호 설정을 확인하세요."
            );
        }

        if (userMapper.existsByEmployeeNo(employeeNo)) {
            throw new IllegalStateException(
                    "초기 관리자 사원번호가 중복되었습니다."
            );
        }

        User admin = new User();

        admin.setDepartmentId(null);
        admin.setLoginId(loginId);
        admin.setPasswordHash(passwordEncoder.encode(password));
        admin.setName(name);
        admin.setEmployeeNo(employeeNo);
        admin.setRole(Role.ROLE_SYS_ADMIN);
        admin.setIsActive(true);

        userMapper.insert(admin);

        log.info("초기 시스템 관리자 계정 생성 완료");
    }
}