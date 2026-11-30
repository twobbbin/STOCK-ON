package com.stockon;

import com.stockon.common.security.JwtTokenProvider;

import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.io.Encoders;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class JwtTokenProviderTest {

    private JwtTokenProvider jwtTokenProvider;
    private String secret;

    @BeforeEach
    void setUp() {

        secret = Encoders.BASE64.encode(
                Jwts.SIG.HS256.key().build().getEncoded()
        );

        jwtTokenProvider =
                new JwtTokenProvider(secret, 3600000);
    }

    @Test
    void generateTokenTest() {

        String token = jwtTokenProvider.generateToken(1L);

        assertNotNull(token);
        assertFalse(token.isBlank());
        assertTrue(jwtTokenProvider.validateToken(token));

        System.out.println("JWT 발급 성공");
    }

    @Test
    void extractUserIdTest() {

        String token = jwtTokenProvider.generateToken(10L);

        assertEquals(
                10L,
                jwtTokenProvider.getUserId(token)
        );

        System.out.println("사용자 ID 추출 성공");
    }

    @Test
    void invalidTokenTest() {

        assertFalse(
                jwtTokenProvider.validateToken("invalid-token")
        );

        System.out.println("잘못된 JWT 차단 성공");
    }

    @Test
    void expiredTokenTest() {

        JwtTokenProvider expiredProvider =
                new JwtTokenProvider(secret, -1000);

        String token = expiredProvider.generateToken(1L);

        assertFalse(jwtTokenProvider.validateToken(token));

        System.out.println("만료된 JWT 차단 성공");
    }

    @Test
    void wrongSignatureTest() {

        String otherSecret = Encoders.BASE64.encode(
                Jwts.SIG.HS256.key().build().getEncoded()
        );

        JwtTokenProvider otherProvider =
                new JwtTokenProvider(otherSecret, 3600000);

        String token = otherProvider.generateToken(1L);

        assertFalse(jwtTokenProvider.validateToken(token));

        System.out.println("잘못된 서명 차단 성공");
    }
}