package com.stockon.common.exception;

import lombok.Getter;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;

@Getter
@RequiredArgsConstructor
public enum ErrorCode {

        // 공통
        INVALID_INPUT(HttpStatus.BAD_REQUEST, "잘못된 요청입니다."),
        UNAUTHORIZED(HttpStatus.UNAUTHORIZED, "인증이 필요합니다."),
        ACCESS_DENIED(HttpStatus.FORBIDDEN, "접근 권한이 없습니다."),
        NOT_FOUND(HttpStatus.NOT_FOUND, "데이터를 찾을 수 없습니다."),
        DUPLICATE_DATA(HttpStatus.CONFLICT, "이미 존재하는 데이터입니다."),

        INTERNAL_SERVER_ERROR(
                        HttpStatus.INTERNAL_SERVER_ERROR,
                        "서버 내부 오류가 발생했습니다."),
        DUPLICATE_LOGIN_ID(
                        HttpStatus.CONFLICT,
                        "이미 사용 중인 로그인 아이디입니다."),

        DUPLICATE_EMPLOYEE_NO(
                        HttpStatus.CONFLICT,
                        "이미 사용 중인 사원번호입니다."),

        INVALID_DEPARTMENT(
                        HttpStatus.BAD_REQUEST,
                        "권한에 따른 부서 설정이 올바르지 않습니다."),

        DIRECTOR_ALREADY_EXISTS(
                        HttpStatus.CONFLICT,
                        "활성화된 총괄 책임자가 이미 존재합니다."),

        SELF_ACCOUNT_MODIFICATION(
                        HttpStatus.FORBIDDEN,
                        "본인의 권한 또는 계정 상태를 변경할 수 없습니다."),

        INVALID_PASSWORD(
                        HttpStatus.BAD_REQUEST,
                        "비밀번호 길이가 올바르지 않습니다."),

        DUPLICATE_DEPARTMENT_NAME(
                        HttpStatus.CONFLICT,
                        "이미 사용 중인 부서명입니다."),

        DEPARTMENT_HAS_ACTIVE_USERS(
                        HttpStatus.CONFLICT,
                        "활성 사원이 존재하는 부서는 비활성화할 수 없습니다."),
        AUDIT_LOG_NOT_FOUND(
                        HttpStatus.NOT_FOUND,
                        "감사 로그를 찾을 수 없습니다."),

                        AUDIT_LOG_SERIALIZATION_FAILED(
                        HttpStatus.INTERNAL_SERVER_ERROR,
                        "감사 로그 데이터 변환에 실패했습니다."),

        // 인증 및 사용자
        INVALID_CREDENTIALS(
                        HttpStatus.UNAUTHORIZED,
                        "아이디 또는 비밀번호가 일치하지 않습니다."),
        INACTIVE_USER(HttpStatus.FORBIDDEN, "비활성화된 계정입니다."),
        INVALID_TOKEN(HttpStatus.UNAUTHORIZED, "유효하지 않은 토큰입니다."),
        EXPIRED_TOKEN(HttpStatus.UNAUTHORIZED, "만료된 토큰입니다."),
        USER_NOT_FOUND(HttpStatus.NOT_FOUND, "사용자를 찾을 수 없습니다."),
        DEPARTMENT_NOT_FOUND(HttpStatus.NOT_FOUND, "부서를 찾을 수 없습니다."),

        // 전자결재
        INVALID_DOCUMENT_STATUS(HttpStatus.CONFLICT, "처리할 수 없는 문서 상태입니다."),
        SELF_APPROVAL_NOT_ALLOWED(HttpStatus.FORBIDDEN, "본인의 문서는 결재할 수 없습니다."),
        ALREADY_PROCESSED(HttpStatus.CONFLICT, "이미 처리된 요청입니다."),

        // 재고
        ITEM_NOT_FOUND(HttpStatus.NOT_FOUND, "품목을 찾을 수 없습니다."),
        LOT_NOT_FOUND(HttpStatus.NOT_FOUND, "LOT를 찾을 수 없습니다."),
        INSUFFICIENT_STOCK(HttpStatus.CONFLICT, "출고 가능한 재고가 부족합니다."),
        STOCK_CONFLICT(HttpStatus.CONFLICT, "재고가 변경되었습니다. 다시 조회해 주세요."),
        EXPIRED_LOT(HttpStatus.CONFLICT, "유효기간이 만료된 LOT입니다.");

        private final HttpStatus status;
        private final String message;
}