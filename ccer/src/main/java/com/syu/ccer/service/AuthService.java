package com.syu.ccer.service;

import com.syu.ccer.dto.SignupRequest;
import com.syu.ccer.dto.LoginRequest;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;
import org.springframework.web.server.ResponseStatusException;

import java.util.Map;

import static org.springframework.http.HttpStatus.BAD_GATEWAY;
import static org.springframework.http.HttpStatus.BAD_REQUEST;
import static org.springframework.http.HttpStatus.TOO_MANY_REQUESTS;
import static org.springframework.http.HttpStatus.UNAUTHORIZED;

@Service
public class AuthService {

    private final RestClient restClient;
    private final String publishableKey;

    public AuthService(
            @Value("${supabase.url}") String supabaseUrl,
            @Value("${supabase.publishable-key}") String publishableKey
    ) {
        this.restClient = RestClient.builder()
                .baseUrl(supabaseUrl)
                .build();

        this.publishableKey = publishableKey;
    }

    // =====================================
    // 1. 회원가입 API (기존 기능 유지)
    // =====================================
    public Map<String, String> signup(SignupRequest request) {

        try {
            restClient.post()
                    .uri("/auth/v1/signup")
                    .header("apikey", publishableKey)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(Map.of(
                            "email", request.email(),
                            "password", request.password()
                    ))
                    .retrieve()
                    .toBodilessEntity();

            return Map.of(
                    "message",
                    "회원가입 요청이 접수되었습니다. 이메일 인증이 필요한 경우 메일을 확인해주세요."
            );

        } catch (RestClientResponseException e) {

            int status = e.getStatusCode().value();
            System.out.println("=== Supabase 회원가입 진단 ===");
            System.out.println("Supabase HTTP 상태: " + status);
            System.out.println("Supabase 응답 본문: " + e.getResponseBodyAsString());

            if (status == 401 || status == 403) {
                throw new ResponseStatusException(
                        UNAUTHORIZED,
                        "Supabase 인증 키 설정을 확인해주세요."
                );
            }

            if (status == 400 || status == 409 || status == 422) {
                throw new ResponseStatusException(
                        BAD_REQUEST,
                        "회원가입 입력값 또는 계정 상태를 확인해주세요."
                );
            }

            if (status == 429) {
                throw new ResponseStatusException(
                        TOO_MANY_REQUESTS,
                        "요청이 너무 많습니다. 잠시 후 다시 시도해주세요."
                );
            }

            throw new ResponseStatusException(
                    BAD_GATEWAY,
                    "회원가입 요청을 처리하지 못했습니다."
            );

        } catch (RestClientException e) {
            throw new ResponseStatusException(
                    BAD_GATEWAY,
                    "인증 서버에 연결할 수 없습니다."
            );
        }
    }

    // =====================================
    // 2. 로그인 API
    // =====================================
    public Map<String, Object> login(LoginRequest request) {

        try {
            Map<String, Object> response = restClient.post()
                    .uri("/auth/v1/token?grant_type=password")
                    .header("apikey", publishableKey)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(Map.of(
                            "email", request.email(),
                            "password", request.password()
                    ))
                    .retrieve()
                    .body(new org.springframework.core.ParameterizedTypeReference<
                            Map<String, Object>>() {});

            if (response == null ||
                    !(response.get("access_token") instanceof String) ||
                    !(response.get("refresh_token") instanceof String)) {

                throw new ResponseStatusException(
                        BAD_GATEWAY,
                        "인증 토큰을 발급받지 못했습니다."
                );
            }

            return response;

        } catch (RestClientResponseException e) {

            int status = e.getStatusCode().value();

            // Supabase 로그인 실패 진단
            // 토큰, 비밀번호, 응답 본문 전체는 출력하지 않음
            System.out.println("=== Supabase 로그인 진단 ===");
            System.out.println("Supabase HTTP 상태: " + status);

            String responseBody = e.getResponseBodyAsString();

            if (responseBody.contains("invalid_credentials")) {
                System.out.println("오류 코드: invalid_credentials");

            } else if (responseBody.contains("email_not_confirmed")) {
                System.out.println("오류 코드: email_not_confirmed");

            } else {
                System.out.println("오류 코드: 분류되지 않음");
            }

            if (status == 400 || status == 401 || status == 403) {
                throw new ResponseStatusException(
                        UNAUTHORIZED,
                        "이메일 또는 비밀번호를 확인해주세요."
                );
            }

            if (status == 429) {
                throw new ResponseStatusException(
                        TOO_MANY_REQUESTS,
                        "로그인 요청이 너무 많습니다."
                );
            }

            throw new ResponseStatusException(
                    BAD_GATEWAY,
                    "로그인 요청을 처리하지 못했습니다."
            );

        } catch (RestClientException e) {
            throw new ResponseStatusException(
                    BAD_GATEWAY,
                    "인증 서버에 연결할 수 없습니다."
            );
        }
    }
}