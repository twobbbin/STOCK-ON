package com.stockon.audit;

import com.stockon.audit.domain.AuditLog;
import com.stockon.audit.mapper.AuditLogMapper;
import com.stockon.audit.service.AuditLogService;
import com.stockon.audit.dto.AuditLogPageResponse;

import org.junit.jupiter.api.Test;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.transaction.annotation.Transactional;

import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
@Transactional
class AuditLogServiceTest {

    @Autowired
    private AuditLogService auditLogService;

    @Autowired
    private AuditLogMapper auditLogMapper;

    @Test
    void recordAndFindAuditLogTest() {

        long beforeCount = auditLogMapper.countAll(
                null,
                "TEST_ACTION",
                "departments"
        );

        auditLogService.record(
                null,
                "TEST_ACTION",
                "departments",
                1L,
                "감사 로그 저장 테스트",
                Map.of("deptName", "기존 부서명"),
                Map.of("deptName", "변경 부서명")
        );

        long afterCount = auditLogMapper.countAll(
                null,
                "TEST_ACTION",
                "departments"
        );

        assertEquals(beforeCount + 1, afterCount);

        AuditLog auditLog = auditLogMapper.findAll(
                null,
                "TEST_ACTION",
                "departments",
                1,
                0
        ).get(0);

        assertNotNull(auditLog.getLogId());

        assertEquals(
                "TEST_ACTION",
                auditLog.getActionType()
        );

        assertEquals(
                "departments",
                auditLog.getTargetEntity()
        );

        assertNotNull(auditLog.getBeforeData());
        assertNotNull(auditLog.getAfterData());

        assertTrue(
                auditLog.getAfterData()
                        .contains("변경 부서명")
        );

        assertEquals(
                auditLog.getLogId(),
                auditLogService.findById(
                        auditLog.getLogId()
                ).logId()
        );
    }

    @Test
    void paginationTest() {

        AuditLogPageResponse result =
                auditLogService.findAll(
                        null,
                        null,
                        null,
                        0,
                        20
                );

        assertEquals(0, result.page());
        assertEquals(20, result.size());

        assertTrue(result.content().size() <= 20);
    }
}