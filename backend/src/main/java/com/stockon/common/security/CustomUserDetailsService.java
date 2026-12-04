package com.stockon.common.security;

import com.stockon.user.domain.User;
import com.stockon.user.mapper.UserMapper;

import lombok.RequiredArgsConstructor;

import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class CustomUserDetailsService
        implements UserDetailsService {

    private final UserMapper userMapper;

    // 로그인 시 아이디로 사용자 조회
    @Override
    public CustomUserDetails loadUserByUsername(String loginId) {

        User user = userMapper.findByLoginId(loginId)
                .orElseThrow(() ->
                        new UsernameNotFoundException(
                                "사용자를 찾을 수 없습니다."
                        )
                );

        return new CustomUserDetails(user);
    }

    // JWT 인증 시 사용자 PK로 조회
    public CustomUserDetails loadUserById(Long userId) {

        User user = userMapper.findById(userId)
                .orElseThrow(() ->
                        new UsernameNotFoundException(
                                "사용자를 찾을 수 없습니다."
                        )
                );

        return new CustomUserDetails(user);
    }
}