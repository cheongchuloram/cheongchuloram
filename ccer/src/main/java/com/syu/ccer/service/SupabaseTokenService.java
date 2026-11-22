package com.syu.ccer.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;
import org.springframework.web.server.ResponseStatusException;

import java.util.Map;
import java.util.UUID;

@Service
public class SupabaseTokenService {

    private final RestClient restClient;
    private final String publishableKey;

    public SupabaseTokenService(
            @Value("${supabase.url}") String supabaseUrl,
            @Value("${supabase.publishable-key}") String publishableKey) {

        this.restClient = RestClient.builder()
                .baseUrl(supabaseUrl)
                .build();

        this.publishableKey = publishableKey;
    }

    public UUID getUserId(String authorization) {

        if (authorization == null || !authorization.startsWith("Bearer ")) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "로그인이 필요합니다."
            );
        }

        String token = authorization.substring(7).trim();

        if (token.isEmpty()) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "액세스 토큰이 없습니다."
            );
        }

        try {
            Map<?, ?> user = restClient.get()
                    .uri("/auth/v1/user")
                    .header("apikey", publishableKey)
                    .header("Authorization", "Bearer " + token)
                    .retrieve()
                    .body(Map.class);

            if (user == null || !(user.get("id") instanceof String id)) {
                throw new ResponseStatusException(
                        HttpStatus.UNAUTHORIZED,
                        "사용자 정보를 확인할 수 없습니다."
                );
            }

            return UUID.fromString(id);

        } catch (IllegalArgumentException e) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "유효하지 않은 사용자 ID 형식입니다."
            );
        } catch (RestClientResponseException e) {
            int status = e.getStatusCode().value();
            System.out.println("Supabase 인증 응답 상태: " + status);

            if (status == 401 || status == 403) {
                throw new ResponseStatusException(
                        HttpStatus.UNAUTHORIZED,
                        "유효하지 않은 인증 토큰입니다."
                );
            }

            throw new ResponseStatusException(
                    HttpStatus.BAD_GATEWAY,
                    "Supabase 인증 요청에 실패했습니다."
            );
        } catch (RestClientException e) {
            System.out.println("Supabase 인증 통신 오류: " + e.getMessage());
            throw new ResponseStatusException(
                    HttpStatus.BAD_GATEWAY,
                    "Supabase 인증 서버에 연결할 수 없습니다."
            );
        }
    }
}