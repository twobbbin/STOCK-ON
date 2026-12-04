package com.stockon.audit.service;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class LoginAuditService {

    private final AuditLogService auditLogService;

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void success(Long userId) {
        auditLogService.record(userId, "LOGIN_SUCCESS", "users",
                userId, "로그인 성공", null, null);
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void failure(Long targetId, String reason) {
        auditLogService.record(null, "LOGIN_FAILURE", "users",
                targetId, "로그인 실패: " + reason, null, null);
    }
}
