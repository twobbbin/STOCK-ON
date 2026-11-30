package com.stockon.auth.dto;

public record LoginResponse(

        String accessToken,
        String tokenType,
        long expiresIn,
        UserInfoResponse user

) {
}