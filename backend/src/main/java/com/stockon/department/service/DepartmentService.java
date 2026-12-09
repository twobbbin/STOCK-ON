package com.stockon.department.service;

import com.stockon.audit.service.AuditLogService;
import com.stockon.common.exception.BusinessException;
import com.stockon.common.exception.ErrorCode;

import com.stockon.department.domain.Department;
import com.stockon.department.dto.*;
import com.stockon.department.mapper.DepartmentMapper;

import lombok.RequiredArgsConstructor;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class DepartmentService {

    private final DepartmentMapper departmentMapper;
    private final AuditLogService auditLogService;

    // 전체 부서 조회
    public List<DepartmentResponse> findAll() {

        return departmentMapper.findAll()
                .stream()
                .map(DepartmentResponse::from)
                .toList();
    }

    // 부서 상세 조회
    public DepartmentResponse findById(Long departmentId) {

        return DepartmentResponse.from(
                getDepartment(departmentId)
        );
    }

    // 부서 정보 수정
    @Transactional
    public DepartmentResponse update(
            Long departmentId,
            DepartmentUpdateRequest request,
            Long actorId
    ) {

        DepartmentResponse before = findById(departmentId);

        String deptName = request.deptName().trim();

        if (departmentMapper.existsByNameExcludingDepartment(
                deptName,
                departmentId
        )) {

            throw new BusinessException(
                    ErrorCode.DUPLICATE_DEPARTMENT_NAME
            );
        }

        String phone = request.phone() == null
                ? before.phone()
                : request.phone().trim();

        if (phone != null && phone.isBlank()) {
            phone = null;
        }

        departmentMapper.updateInfo(
                departmentId,
                deptName,
                phone
        );

        DepartmentResponse after = findById(departmentId);
        auditLogService.record(actorId, "DEPARTMENT_UPDATE", "departments",
                departmentId, "부서 정보 수정", before, after);
        return after;
    }

    // 부서 활성화 및 비활성화
    @Transactional
    public DepartmentResponse updateStatus(
            Long departmentId,
            boolean isActive,
            Long actorId
    ) {

        DepartmentResponse before = findById(departmentId);

        if (!isActive
                && departmentMapper.countActiveUsers(
                        departmentId
                ) > 0) {

            throw new BusinessException(
                    ErrorCode.DEPARTMENT_HAS_ACTIVE_USERS
            );
        }

        departmentMapper.updateStatus(
                departmentId,
                isActive
        );

        DepartmentResponse after = findById(departmentId);
        auditLogService.record(actorId, "DEPARTMENT_STATUS_CHANGE", "departments",
                departmentId, "부서 상태 변경", before, after);
        return after;
    }

    // 부서 존재 여부 확인
    private Department getDepartment(Long departmentId) {

        return departmentMapper.findById(departmentId)
                .orElseThrow(() ->
                        new BusinessException(
                                ErrorCode.DEPARTMENT_NOT_FOUND
                        )
                );
    }
}
