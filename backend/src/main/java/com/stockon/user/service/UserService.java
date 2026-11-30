package com.stockon.user.service;

import com.stockon.audit.service.AuditLogService;
import com.stockon.common.exception.BusinessException;
import com.stockon.common.exception.ErrorCode;

import com.stockon.department.mapper.DepartmentMapper;

import com.stockon.user.domain.Role;
import com.stockon.user.domain.User;
import com.stockon.user.dto.*;
import com.stockon.user.mapper.UserMapper;

import lombok.RequiredArgsConstructor;

import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.util.List;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class UserService {

    private final UserMapper userMapper;
    private final DepartmentMapper departmentMapper;
    private final PasswordEncoder passwordEncoder;
    private final AuditLogService auditLogService;

    // 전체 사원 조회
    public List<UserResponse> findAll() {

        return userMapper.findAll()
                .stream()
                .map(UserResponse::from)
                .toList();
    }

    // 사원 상세 조회
    public UserResponse findById(Long userId) {

        return UserResponse.from(getUser(userId));
    }

    // 사원 등록
    @Transactional
    public UserResponse create(UserCreateRequest request, Long actorId) {

        if (userMapper.existsByLoginId(request.loginId())) {
            throw new BusinessException(
                    ErrorCode.DUPLICATE_LOGIN_ID
            );
        }

        if (userMapper.existsByEmployeeNo(request.employeeNo())) {
            throw new BusinessException(
                    ErrorCode.DUPLICATE_EMPLOYEE_NO
            );
        }

        validateDepartment(
                request.role(),
                request.departmentId()
        );

        validateDirector(
                request.role(),
                true,
                null
        );

        validatePassword(request.password());

        User user = new User();

        user.setLoginId(request.loginId());
        user.setPasswordHash(
                passwordEncoder.encode(request.password())
        );
        user.setName(request.name());
        user.setEmployeeNo(request.employeeNo());
        user.setRole(request.role());
        user.setDepartmentId(request.departmentId());
        user.setIsActive(true);

        userMapper.insert(user);

        UserResponse after = UserResponse.from(getUser(user.getUserId()));
        auditLogService.record(actorId, "USER_CREATE", "users",
                user.getUserId(), "사원 등록", null, after);
        return after;
    }

    // 사원 정보 수정
    @Transactional
    public UserResponse update(
            Long userId,
            UserUpdateRequest request,
            Long actorId
    ) {

        User user = getUser(userId);
        UserResponse before = UserResponse.from(user);

        // 본인 권한 변경 방지
        if (userId.equals(actorId)
                && user.getRole() != request.role()) {

            throw new BusinessException(
                    ErrorCode.SELF_ACCOUNT_MODIFICATION
            );
        }

        if (userMapper.existsByEmployeeNoExcludingUser(
                request.employeeNo(),
                userId
        )) {
            throw new BusinessException(
                    ErrorCode.DUPLICATE_EMPLOYEE_NO
            );
        }

        validateDepartment(
                request.role(),
                request.departmentId()
        );

        validateDirector(
                request.role(),
                Boolean.TRUE.equals(user.getIsActive()),
                userId
        );

        user.setName(request.name());
        user.setEmployeeNo(request.employeeNo());
        user.setRole(request.role());
        user.setDepartmentId(request.departmentId());

        userMapper.update(user);

        UserResponse after = UserResponse.from(getUser(userId));
        auditLogService.record(actorId, "USER_UPDATE", "users",
                userId, "사원 정보 수정", before, after);
        return after;
    }

    // 계정 활성화 및 비활성화
    @Transactional
    public UserResponse updateStatus(
            Long userId,
            boolean isActive,
            Long actorId
    ) {

        User user = getUser(userId);
        UserResponse before = UserResponse.from(user);

        // 본인 계정 비활성화 방지
        if (userId.equals(actorId) && !isActive) {
            throw new BusinessException(
                    ErrorCode.SELF_ACCOUNT_MODIFICATION
            );
        }

        if (isActive) {

            validateDepartment(
                    user.getRole(),
                    user.getDepartmentId()
            );

            validateDirector(
                    user.getRole(),
                    true,
                    userId
            );
        }

        userMapper.updateStatus(userId, isActive);

        UserResponse after = UserResponse.from(getUser(userId));
        auditLogService.record(actorId, "USER_STATUS_CHANGE", "users",
                userId, "계정 상태 변경", before, after);
        return after;
    }

    // 비밀번호 초기화
    @Transactional
    public void resetPassword(
            Long userId,
            String password,
            Long actorId
    ) {

        getUser(userId);

        validatePassword(password);

        userMapper.updatePassword(
                userId,
                passwordEncoder.encode(password)
        );
        auditLogService.record(actorId, "USER_PASSWORD_RESET", "users",
                userId, "비밀번호 초기화", null, null);
    }

    // 사용자 존재 여부 확인
    private User getUser(Long userId) {

        return userMapper.findById(userId)
                .orElseThrow(() ->
                        new BusinessException(
                                ErrorCode.USER_NOT_FOUND
                        )
                );
    }

    // 권한별 부서 검증
    private void validateDepartment(
            Role role,
            Long departmentId
    ) {

        boolean requiresDepartment =
                role == Role.ROLE_STAFF
                || role == Role.ROLE_MANAGER;

        if (requiresDepartment) {

            if (departmentId == null) {
                throw new BusinessException(
                        ErrorCode.INVALID_DEPARTMENT
                );
            }

            if (!departmentMapper.existsActiveById(
                    departmentId
            )) {
                throw new BusinessException(
                        ErrorCode.DEPARTMENT_NOT_FOUND
                );
            }

        } else if (departmentId != null) {

            throw new BusinessException(
                    ErrorCode.INVALID_DEPARTMENT
            );
        }
    }

    // 활성 총괄 책임자 중복 방지
    private void validateDirector(
            Role role,
            boolean isActive,
            Long excludeUserId
    ) {

        if (role == Role.ROLE_DIRECTOR
                && isActive
                && userMapper.existsActiveDirector(
                        excludeUserId
                )) {

            throw new BusinessException(
                    ErrorCode.DIRECTOR_ALREADY_EXISTS
            );
        }
    }

    // BCrypt 비밀번호 길이 검증
    private void validatePassword(String password) {

        if (password == null
                || password.isBlank()
                || password.length() < 8
                || password.getBytes(
                        StandardCharsets.UTF_8
                ).length > 72) {

            throw new BusinessException(
                    ErrorCode.INVALID_PASSWORD
            );
        }
    }
}
