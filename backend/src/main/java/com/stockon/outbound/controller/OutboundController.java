
package com.stockon.outbound.controller;

import com.stockon.outbound.dto.OutboundCreateRequest;
import com.stockon.outbound.dto.OutboundDetailResponse;
import com.stockon.outbound.dto.OutboundResponse;
import com.stockon.outbound.service.OutboundService;

import jakarta.validation.Valid;

import lombok.RequiredArgsConstructor;

import org.springframework.boot.autoconfigure.condition.ConditionalOnBean;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.List;

@RestController
@RequestMapping("/api/v1/outbound")
@RequiredArgsConstructor
@ConditionalOnBean(OutboundController.CurrentUserProvider.class)
@ConditionalOnProperty(
        name = "stockon.outbound.api-enabled",
        havingValue = "true",
        matchIfMissing = false
)
public class OutboundController {

    private final OutboundService outboundService;
    private final CurrentUserProvider currentUserProvider;


    // 인증된 사용자 정보
    // 추후 A 담당자의 인증 코드와 연동
    public record CurrentUser(
            Long userId,
            Long departmentId,
            String role
    ) {
    }


    // 인증 사용자 조회 인터페이스
    public interface CurrentUserProvider {

        CurrentUser getCurrentUser();
    }


    // 임시 API 공통 응답 형식
    // 추후 팀 공통 응답 형식으로 교체
    public record ApiResponse<T>(
            boolean success,
            T data,
            String message,
            String timestamp
    ) {

        public static <T> ApiResponse<T> success(
                T data,
                String message
        ) {

            return new ApiResponse<>(
                    true,
                    data,
                    message,
                    Instant.now().toString()
            );
        }
    }


    // 1. 출고 요청 목록 조회
    @GetMapping
    public ResponseEntity<ApiResponse<List<OutboundResponse>>>
            getOutboundRequests() {

        CurrentUser user = requireCurrentUser();

        List<OutboundResponse> responses;

        // 전사 조회 권한이 있는 사용자
        if ("ROLE_DIRECTOR".equals(user.role())) {

            responses =
                    outboundService.getAllOutboundRequests();

        } else {

            requireDepartment(user);

            responses =
                    outboundService.getOutboundRequests(
                            user.departmentId()
                    );
        }

        return ResponseEntity.ok(
                ApiResponse.success(
                        responses,
                        "출고 요청 목록 조회 성공"
                )
        );
    }


    // 2. 출고 요청 상세 조회
    @GetMapping("/{id}")
    public ResponseEntity<ApiResponse<OutboundDetailResponse>>
            getOutboundDetail(
                    @PathVariable("id") Long outboundId
            ) {

        CurrentUser user = requireCurrentUser();

        OutboundDetailResponse response;

        if ("ROLE_DIRECTOR".equals(user.role())) {

            response =
                    outboundService.getAllOutboundDetail(
                            outboundId
                    );

        } else {

            requireDepartment(user);

            response =
                    outboundService.getOutboundDetail(
                            outboundId,
                            user.departmentId()
                    );
        }

        return ResponseEntity.ok(
                ApiResponse.success(
                        response,
                        "출고 요청 상세 조회 성공"
                )
        );
    }


    // 3. 복수 품목 출고 요청 등록
    @PostMapping
    public ResponseEntity<ApiResponse<OutboundDetailResponse>>
            createOutboundRequest(
                    @Valid @RequestBody
                    OutboundCreateRequest request
            ) {

        CurrentUser user = requireCurrentUser();

        requireRequestPermission(user);
        requireDepartment(user);

        OutboundDetailResponse response =
                outboundService.createOutboundRequest(
                        user.departmentId(),
                        user.userId(),
                        request
                );

        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(
                        ApiResponse.success(
                                response,
                                "출고 요청 등록 성공"
                        )
                );
    }


    // 4. 출고 요청 취소
    @PatchMapping("/{id}/cancel")
    public ResponseEntity<ApiResponse<Void>>
            cancelOutboundRequest(
                    @PathVariable("id") Long outboundId
            ) {

        CurrentUser user = requireCurrentUser();

        requireRequestPermission(user);

        outboundService.cancelOutboundRequest(
                outboundId,
                user.userId()
        );

        return ResponseEntity.ok(
                ApiResponse.<Void>success(
                        null,
                        "출고 요청 취소 성공"
                )
        );
    }


    // 5. 인증 사용자 검증
    private CurrentUser requireCurrentUser() {

        CurrentUser user =
                currentUserProvider.getCurrentUser();

        if (user == null
                || user.userId() == null
                || user.userId() <= 0) {

            throw new org.springframework.web.server
                    .ResponseStatusException(
                            HttpStatus.UNAUTHORIZED,
                            "로그인이 필요합니다."
                    );
        }

        // 확인되지 않은 권한은 접근 차단
        if (!"ROLE_STAFF".equals(user.role())
                && !"ROLE_MANAGER".equals(user.role())
                && !"ROLE_DIRECTOR".equals(user.role())) {

            throw new org.springframework.web.server
                    .ResponseStatusException(
                            HttpStatus.FORBIDDEN,
                            "출고 기능 접근 권한이 없습니다."
                    );
        }

        return user;
    }


    // 6. 사용자 소속 부서 검증
    private void requireDepartment(CurrentUser user) {

        if (user.departmentId() == null
                || user.departmentId() <= 0) {

            throw new org.springframework.web.server
                    .ResponseStatusException(
                            HttpStatus.FORBIDDEN,
                            "유효한 소속 부서가 없습니다."
                    );
        }
    }


    // 7. 출고 요청 및 취소 권한 검증
    private void requireRequestPermission(
            CurrentUser user
    ) {

        if (!"ROLE_STAFF".equals(user.role())
                && !"ROLE_MANAGER".equals(user.role())) {

            throw new org.springframework.web.server
                    .ResponseStatusException(
                            HttpStatus.FORBIDDEN,
                            "출고 요청 및 취소 권한이 없습니다."
                    );
        }
    }
}
