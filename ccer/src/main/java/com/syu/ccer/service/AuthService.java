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
import org.springframework.http.HttpStatus;
import static org.springframework.http.HttpStatus.BAD_GATEWAY;
import static org.springframework.http.HttpStatus.TOO_MANY_REQUESTS;
import static org.springframework.http.HttpStatus.UNAUTHORIZED;

@Service
public class AuthService {

    private final RestClient restClient;
    private final String publishableKey;
    private final String frontendUrl;

    public AuthService(
            @Value("${supabase.url}") String supabaseUrl,
            @Value("${supabase.publishable-key}") String publishableKey,
            @Value("${app.frontend-url}") String frontendUrl
    ) {
        this.restClient = RestClient.builder()
                .baseUrl(supabaseUrl)
                .build();

        this.publishableKey = publishableKey;
        this.frontendUrl = frontendUrl.replaceAll("/+$", "");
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

            if (e.getStatusCode().value() == 429) {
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
    public Map<String, String> requestPasswordReset(String email) {

        if (email == null || email.isBlank()) {
            throw new ResponseStatusException(
                    org.springframework.http.HttpStatus.BAD_REQUEST,
                    "이메일을 입력해주세요."
            );
        }

        try {
            restClient.post()
                    .uri(uriBuilder -> uriBuilder
                            .path("/auth/v1/recover")
                            .queryParam(
                                    "redirect_to",
                                    frontendUrl + "/?mode=reset-password"
                            )
                            .build())
                    .header("apikey", publishableKey)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(Map.of("email", email.trim()))
                    .retrieve()
                    .toBodilessEntity();

        } catch (RestClientResponseException e) {
            if (e.getStatusCode().value() == 429) {
                throw new ResponseStatusException(
                        TOO_MANY_REQUESTS,
                        "요청이 너무 많습니다. 잠시 후 다시 시도해주세요."
                );
            }

            throw new ResponseStatusException(
                    BAD_GATEWAY,
                    "비밀번호 재설정 요청을 처리하지 못했습니다."
            );

        } catch (RestClientException e) {
            throw new ResponseStatusException(
                    BAD_GATEWAY,
                    "인증 서버에 연결할 수 없습니다."
            );
        }

        // 이메일의 회원가입 여부를 노출하지 않음
        return Map.of(
                "message",
                "가입된 이메일이라면 비밀번호 재설정 메일이 발송됩니다."
        );
    }

    // =====================================
    // 4. 새 비밀번호 설정
    // =====================================
    public Map<String, String> confirmPasswordReset(
            String recoveryToken,
            String newPassword
    ) {

        // 인증 토큰 확인
        if (recoveryToken == null || recoveryToken.isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "비밀번호 재설정 인증 정보가 없습니다."
            );
        }

        // 비밀번호 입력값 확인
        if (newPassword == null || newPassword.length() < 8) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "비밀번호는 8자 이상 입력해주세요."
            );
        }

        try {
            // Supabase 인증된 사용자 비밀번호 변경
            restClient.put()
                    .uri("/auth/v1/user")
                    .header("apikey", publishableKey)
                    .header(
                            "Authorization",
                            "Bearer " + recoveryToken
                    )
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(Map.of(
                            "password", newPassword
                    ))
                    .retrieve()
                    .toBodilessEntity();

            return Map.of(
                    "message",
                    "비밀번호가 정상적으로 변경되었습니다."
            );

        } catch (RestClientResponseException e) {

            int status = e.getStatusCode().value();

            if (status == 401 || status == 403) {
                throw new ResponseStatusException(
                        HttpStatus.UNAUTHORIZED,
                        "인증이 만료되었거나 유효하지 않습니다."
                );
            }

            if (status == 400 || status == 422) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "비밀번호가 보안 요구사항에 맞지 않습니다."
                );
            }

            if (status == 429) {
                throw new ResponseStatusException(
                        HttpStatus.TOO_MANY_REQUESTS,
                        "요청이 너무 많습니다. 잠시 후 다시 시도해주세요."
                );
            }

            throw new ResponseStatusException(
                    HttpStatus.BAD_GATEWAY,
                    "비밀번호 변경 요청을 처리하지 못했습니다."
            );

        } catch (RestClientException e) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_GATEWAY,
                    "인증 서버에 연결할 수 없습니다."
            );
        }
    }
}
