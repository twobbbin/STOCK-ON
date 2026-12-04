package com.stockon.auth.controller;

import com.stockon.auth.dto.LoginRequest;
import com.stockon.auth.dto.LoginResponse;
import com.stockon.auth.dto.UserInfoResponse;
import com.stockon.auth.service.AuthService;

import com.stockon.common.response.ApiResponse;
import com.stockon.common.security.CustomUserDetails;

import jakarta.validation.Valid;

import lombok.RequiredArgsConstructor;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthService authService;

    // 로그인
    @PostMapping("/login")
    public ApiResponse<LoginResponse> login(
            @Valid @RequestBody LoginRequest request
    ) {

        return ApiResponse.success(
                "로그인에 성공했습니다.",
                authService.login(request)
        );
    }

    // 현재 로그인 사용자 정보 조회
    @GetMapping("/me")
    public ApiResponse<UserInfoResponse> getCurrentUser(
            @AuthenticationPrincipal CustomUserDetails user
    ) {

        return ApiResponse.success(
                authService.getCurrentUser(user.getUserId())
        );
    }
}