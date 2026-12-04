package com.stockon.user.mapper;

import com.stockon.user.domain.User;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.List;
import java.util.Optional;

@Mapper
public interface UserMapper {

    Optional<User> findById(
            @Param("userId") Long userId
    );

    Optional<User> findByLoginId(
            @Param("loginId") String loginId
    );

    boolean existsByLoginId(
            @Param("loginId") String loginId
    );

    boolean existsByEmployeeNo(
            @Param("employeeNo") String employeeNo
    );

    int insert(User user);

    // 전체 사원 조회
    List<User> findAll();

    // 사원번호 중복 확인 (본인 제외)
    boolean existsByEmployeeNoExcludingUser(
            @Param("employeeNo") String employeeNo,
            @Param("userId") Long userId
    );

    // 활성 총괄 책임자 존재 여부 (본인 제외 가능)
    boolean existsActiveDirector(
            @Param("excludeUserId") Long excludeUserId
    );

    // 사원 정보 수정
    int update(User user);

    // 계정 상태 변경
    int updateStatus(
            @Param("userId") Long userId,
            @Param("isActive") boolean isActive
    );

    // 비밀번호 초기화
    int updatePassword(
            @Param("userId") Long userId,
            @Param("passwordHash") String passwordHash
    );
}