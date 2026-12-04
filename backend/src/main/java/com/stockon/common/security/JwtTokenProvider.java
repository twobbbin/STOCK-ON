package com.stockon.common.security;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.io.Decoders;
import io.jsonwebtoken.security.Keys;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import javax.crypto.SecretKey;
import java.util.Date;

@Component
public class JwtTokenProvider {

    private final SecretKey secretKey;
    private final long accessExpiration;

    public JwtTokenProvider(
            @Value("${jwt.secret}") String secret,
            @Value("${jwt.access-expiration}") long accessExpiration
    ) {
        this.secretKey = Keys.hmacShaKeyFor(
                Decoders.BASE64.decode(secret)
        );
        this.accessExpiration = accessExpiration;
    }

    // Access Token 발급
    public String generateToken(Long userId) {

        Date now = new Date();
        Date expiration = new Date(
                now.getTime() + accessExpiration
        );

        return Jwts.builder()
                .subject(String.valueOf(userId))
                .issuedAt(now)
                .expiration(expiration)
                .signWith(secretKey, Jwts.SIG.HS256)
                .compact();
    }

    // JWT 검증 및 Claims 추출
    private Claims parseClaims(String token) {

        return Jwts.parser()
                .verifyWith(secretKey)
                .build()
                .parseSignedClaims(token)
                .getPayload();
    }

    // 사용자 ID 추출
    public Long getUserId(String token) {

        return Long.valueOf(
                parseClaims(token).getSubject()
        );
    }

    // 토큰 유효성 검증
    public boolean validateToken(String token) {

        try {
            getUserId(token);
            return true;

        } catch (RuntimeException e) {
            return false;
        }
    }

    public long getAccessExpiration() {
        return accessExpiration;
    }
}