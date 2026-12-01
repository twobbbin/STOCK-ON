
package com.stockon.outbound.exception;

import com.stockon.outbound.controller.OutboundController;
import com.stockon.common.response.ApiResponse;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.core.annotation.Order;

import lombok.extern.slf4j.Slf4j;

import org.springframework.dao.DataAccessException;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;

import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.server.ResponseStatusException;

import java.util.stream.Collectors;

@Slf4j
@Order(-100)
@RestControllerAdvice(
        assignableTypes = OutboundController.class
)
public class OutboundExceptionHandler {


    // 1. DTO 유효성 검증 실패
    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ApiResponse<Void>> handleValidationException(
            MethodArgumentNotValidException e
    ) {

        String message = e.getBindingResult()
                .getFieldErrors()
                .stream()
                .map(error ->
                        error.getField()
                                + ": "
                                + error.getDefaultMessage()
                )
                .distinct()
                .collect(Collectors.joining(", "));

        if (message.isBlank()) {
            message = "요청 데이터가 올바르지 않습니다.";
        }

        return errorResponse(
                HttpStatus.BAD_REQUEST,
                message
        );
    }


    // 2. 잘못된 JSON 요청
    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<ApiResponse<Void>> handleInvalidJson(
            HttpMessageNotReadableException e
    ) {

        return errorResponse(
                HttpStatus.BAD_REQUEST,
                "요청 JSON 형식이 올바르지 않습니다."
        );
    }


    // 3. 잘못된 URL 파라미터
    @ExceptionHandler(MethodArgumentTypeMismatchException.class)
    public ResponseEntity<ApiResponse<Void>> handleTypeMismatch(
            MethodArgumentTypeMismatchException e
    ) {

        return errorResponse(
                HttpStatus.BAD_REQUEST,
                "요청 파라미터 형식이 올바르지 않습니다."
        );
    }


    // 4. 잘못된 출고 요청
    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<ApiResponse<Void>> handleIllegalArgument(
            IllegalArgumentException e
    ) {

        String message = e.getMessage();

        if (message == null || message.isBlank()) {
            message = "잘못된 출고 요청입니다.";
        }

        return errorResponse(
                HttpStatus.BAD_REQUEST,
                message
        );
    }


    // 5. 재고 부족 및 출고 상태 충돌
    @ExceptionHandler(IllegalStateException.class)
    public ResponseEntity<ApiResponse<Void>> handleIllegalState(
            IllegalStateException e
    ) {

        String message = e.getMessage();

        if (message != null
                && (
                    message.contains("재고가 부족")
                    || message.contains("재고 부족")
                )) {

            return errorResponse(
                    HttpStatus.CONFLICT,
                    message
            );
        }

        if (message != null
                && (
                    message.contains("PENDING")
                    || message.contains("대기 상태")
                    || message.contains("승인 대기")
                )) {

            return errorResponse(
                    HttpStatus.CONFLICT,
                    message
            );
        }

        // 예상하지 못한 내부 처리 오류
        log.error(
                "출고 처리 중 내부 상태 오류 발생",
                e
        );

        return errorResponse(
                HttpStatus.INTERNAL_SERVER_ERROR,
                "출고 처리 중 오류가 발생했습니다."
        );
    }


    // 6. 인증 및 접근 권한 관련 예외
    @ExceptionHandler(ResponseStatusException.class)
    public ResponseEntity<ApiResponse<Void>> handleResponseStatus(
            ResponseStatusException e
    ) {

        String message = e.getReason();

        if (e.getStatusCode().is5xxServerError()) {

            log.error("출고 API 서버 오류", e);

            message = "서버 내부 오류가 발생했습니다.";

        } else if (message == null || message.isBlank()) {

            message = "요청을 처리할 수 없습니다.";
        }

        return errorResponse(
                e.getStatusCode(),
                message
        );
    }


    // 7. 데이터베이스 관련 예외
    @ExceptionHandler(DataAccessException.class)
    public ResponseEntity<ApiResponse<Void>> handleDataAccess(
            DataAccessException e
    ) {

        log.error(
                "출고 처리 중 데이터베이스 오류 발생",
                e
        );

        return errorResponse(
                HttpStatus.INTERNAL_SERVER_ERROR,
                "데이터베이스 처리 중 오류가 발생했습니다."
        );
    }


    @ExceptionHandler(AccessDeniedException.class)
    public ResponseEntity<ApiResponse<Void>> handleDenied(AccessDeniedException e) {
        return errorResponse(HttpStatus.FORBIDDEN, "해당 기능에 대한 접근 권한이 없습니다.");
    }

    // 9. 공통 오류 응답 생성
    private ResponseEntity<ApiResponse<Void>> errorResponse(
            HttpStatusCode status,
            String message
    ) {

        ApiResponse<Void> response =
                ApiResponse.error(status.value() == 403 ? "ACCESS_DENIED" : status.value() == 409 ? "CONFLICT" : status.value() == 400 ? "INVALID_INPUT" : "INTERNAL_SERVER_ERROR", message);

        return ResponseEntity
                .status(status)
                .body(response);
    }
}
