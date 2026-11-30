package com.stockon.user.controller;

import com.stockon.common.response.ApiResponse;
import com.stockon.common.security.CustomUserDetails;

import com.stockon.user.dto.*;
import com.stockon.user.service.UserService;

import jakarta.validation.Valid;

import lombok.RequiredArgsConstructor;

import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/users")
@RequiredArgsConstructor
@PreAuthorize("hasRole('SYS_ADMIN')")
public class UserController {

    private final UserService userService;

    // 전체 사원 조회
    @GetMapping
    public ApiResponse<List<UserResponse>> findAll() {

        return ApiResponse.success(
                userService.findAll()
        );
    }

    // 사원 상세 조회
    @GetMapping("/{userId}")
    public ApiResponse<UserResponse> findById(
            @PathVariable Long userId
    ) {

        return ApiResponse.success(
                userService.findById(userId)
        );
    }

    // 사원 등록
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<UserResponse> create(
            @Valid @RequestBody UserCreateRequest request,
            @AuthenticationPrincipal CustomUserDetails actor
    ) {

        return ApiResponse.success(
                "사원 등록이 완료되었습니다.",
                userService.create(request, actor.getUserId())
        );
    }

    // 사원 정보 수정
    @PutMapping("/{userId}")
    public ApiResponse<UserResponse> update(
            @PathVariable Long userId,
            @Valid @RequestBody UserUpdateRequest request,
            @AuthenticationPrincipal CustomUserDetails actor
    ) {

        return ApiResponse.success(
                "사원 정보가 수정되었습니다.",
                userService.update(
                        userId,
                        request,
                        actor.getUserId()
                )
        );
    }

    // 계정 상태 변경
    @PatchMapping("/{userId}/status")
    public ApiResponse<UserResponse> updateStatus(
            @PathVariable Long userId,
            @Valid @RequestBody UserStatusRequest request,
            @AuthenticationPrincipal CustomUserDetails actor
    ) {

        return ApiResponse.success(
                "계정 상태가 변경되었습니다.",
                userService.updateStatus(
                        userId,
                        request.isActive(),
                        actor.getUserId()
                )
        );
    }

    // 비밀번호 초기화
    @PatchMapping("/{userId}/password")
    public ApiResponse<Void> resetPassword(
            @PathVariable Long userId,
            @Valid @RequestBody UserPasswordRequest request,
            @AuthenticationPrincipal CustomUserDetails actor
    ) {

        userService.resetPassword(
                userId,
                request.password(),
                actor.getUserId()
        );

        return ApiResponse.success(
                "비밀번호가 초기화되었습니다.",
                null
        );
    }
}
