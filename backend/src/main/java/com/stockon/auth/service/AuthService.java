package com.stockon.auth.service;

import com.stockon.audit.service.LoginAuditService;
import com.stockon.auth.dto.LoginRequest;
import com.stockon.auth.dto.LoginResponse;
import com.stockon.auth.dto.UserInfoResponse;

import com.stockon.common.exception.BusinessException;
import com.stockon.common.exception.ErrorCode;
import com.stockon.common.security.JwtTokenProvider;

import com.stockon.user.domain.User;
import com.stockon.user.mapper.UserMapper;

import lombok.RequiredArgsConstructor;

import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class AuthService {

    private final UserMapper userMapper;
    private final PasswordEncoder passwordEncoder;
    private final JwtTokenProvider jwtTokenProvider;
    private final LoginAuditService loginAuditService;

    // 로그인
    public LoginResponse login(LoginRequest request) {

        if (request.password().getBytes(StandardCharsets.UTF_8).length > 72) {
            loginAuditService.failure(null, "INVALID_CREDENTIALS");
            throw new BusinessException(ErrorCode.INVALID_CREDENTIALS);
        }

        User user = userMapper.findByLoginId(request.loginId()).orElse(null);

        if (user == null) {
            loginAuditService.failure(null, "INVALID_CREDENTIALS");
            throw new BusinessException(ErrorCode.INVALID_CREDENTIALS);
        }

        if (!passwordEncoder.matches(request.password(), user.getPasswordHash())) {
            loginAuditService.failure(user.getUserId(), "INVALID_CREDENTIALS");
            throw new BusinessException(ErrorCode.INVALID_CREDENTIALS);
        }

        if (!Boolean.TRUE.equals(user.getIsActive())) {
            loginAuditService.failure(user.getUserId(), "INACTIVE_USER");
            throw new BusinessException(ErrorCode.INACTIVE_USER);
        }

        // JWT 발급
        String accessToken =
                jwtTokenProvider.generateToken(user.getUserId());

        loginAuditService.success(user.getUserId());

        return new LoginResponse(
                accessToken,
                "Bearer",
                jwtTokenProvider.getAccessExpiration() / 1000,
                UserInfoResponse.from(user)
        );
    }

    // 현재 로그인 사용자 정보 조회
    public UserInfoResponse getCurrentUser(Long userId) {

        User user = userMapper.findById(userId)
                .orElseThrow(() ->
                        new BusinessException(
                                ErrorCode.USER_NOT_FOUND
                        )
                );

        if (!Boolean.TRUE.equals(user.getIsActive())) {
            throw new BusinessException(
                    ErrorCode.INACTIVE_USER
            );
        }

        return UserInfoResponse.from(user);
    }
}
