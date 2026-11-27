package com.syu.ccer.service;

import com.syu.ccer.dto.SignupRequest;
import com.syu.ccer.dto.LoginRequest;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;
import org.springframework.web.server.ResponseStatusException;

import java.util.Map;
import java.util.UUID;
import java.util.HashMap;
import org.springframework.http.HttpStatus;
import static org.springframework.http.HttpStatus.BAD_GATEWAY;
import static org.springframework.http.HttpStatus.TOO_MANY_REQUESTS;
import static org.springframework.http.HttpStatus.UNAUTHORIZED;

@Service
public class AuthService {

    private static final Logger log = LoggerFactory.getLogger(AuthService.class);

    private final RestClient restClient;
    private final String publishableKey;
    private final String frontendUrl;
    private final String secretKey;
    private final AccountDataCleanupService cleanupService;

    public AuthService(
            @Value("${supabase.url}") String supabaseUrl,
            @Value("${supabase.publishable-key}") String publishableKey,
            @Value("${app.frontend-url}") String frontendUrl,
            @Value("${supabase.secret-key:}") String secretKey,
            AccountDataCleanupService cleanupService
    ) {
        this.restClient = RestClient.builder()
                .baseUrl(supabaseUrl)
                .build();

        this.publishableKey = publishableKey;
        this.frontendUrl = frontendUrl.replaceAll("/+$", "");
        this.secretKey = secretKey;
        this.cleanupService = cleanupService;
    }

    public Map<String, String> signup(SignupRequest request) {

        try {

            Map<String, Object> signupBody = new HashMap<>();

            signupBody.put("email", request.email());
            signupBody.put("password", request.password());

// Supabase Auth 사용자 메타데이터
            Map<String, String> userMetadata = new HashMap<>();

            if (request.name() != null && !request.name().isBlank()) {
                userMetadata.put("name", request.name().trim());
            }

            if (request.nickname() != null && !request.nickname().isBlank()) {
                userMetadata.put("nickname", request.nickname().trim());
            }

            if (!userMetadata.isEmpty()) {
                signupBody.put("data", userMetadata);
            }

// Supabase Auth 회원가입 요청
            restClient.post()
                    .uri("/auth/v1/signup")
                    .header("apikey", publishableKey)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(signupBody)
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

    // 신규 기능: 회원 탈퇴 및 관련 데이터 정리
    // 2. 회원 탈퇴
    public Map<String, String> withdraw(UUID userId) {

        // 사용자 인증 확인
        if (userId == null) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "사용자 인증 정보가 없습니다."
            );
        }

        // 관리자 키 확인
        if (secretKey == null || secretKey.isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.INTERNAL_SERVER_ERROR,
                    "Supabase 관리자 키가 설정되지 않았습니다."
            );
        }

        boolean accountAlreadyAbsent = false;

        try {

            // 1) Supabase Auth 계정 삭제
            restClient.method(HttpMethod.DELETE)
                    .uri("/auth/v1/admin/users/{userId}", userId)
                    .header("apikey", secretKey)
                    .header("Authorization", "Bearer " + secretKey)
                    .header("User-Agent", "CCER-Backend/1.0")
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(Map.of(
                            "should_soft_delete", false
                    ))
                    .retrieve()
                    .toBodilessEntity();

            log.info(
                    "Supabase Auth 계정 삭제 성공. userId={}",
                    userId
            );

        } catch (RestClientResponseException e) {

            int status = e.getStatusCode().value();

            log.error(
                    "Supabase Admin API 오류. userId={}, status={}",
                    userId,
                    status,
                    e
            );

            // 이미 계정이 없는 경우
            if (status == 404) {

                accountAlreadyAbsent = true;

                log.info(
                        "Supabase 계정이 이미 존재하지 않습니다. userId={}",
                        userId
                );

            } else if (status == 429) {

                throw new ResponseStatusException(
                        HttpStatus.TOO_MANY_REQUESTS,
                        "요청이 너무 많습니다. 잠시 후 다시 시도해주세요."
                );

            } else if (status == 401 || status == 403) {

                throw new ResponseStatusException(
                        HttpStatus.INTERNAL_SERVER_ERROR,
                        "Supabase 관리자 인증 또는 권한을 확인해주세요."
                );

            } else if (status == 504) {

                throw new ResponseStatusException(
                        HttpStatus.GATEWAY_TIMEOUT,
                        "Supabase 관리자 API 응답 시간이 초과되었습니다. 계정 상태를 확인해주세요."
                );

            } else if (e.getStatusCode().is4xxClientError()) {

                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Supabase에서 계정 삭제 요청을 거부했습니다."
                );

            } else {

                throw new ResponseStatusException(
                        HttpStatus.BAD_GATEWAY,
                        "Supabase 회원 탈퇴 API 오류: HTTP " + status
                );
            }

        } catch (RestClientException e) {

            log.error(
                    "Supabase Admin API 연결 실패. userId={}",
                    userId,
                    e
            );

            throw new ResponseStatusException(
                    HttpStatus.BAD_GATEWAY,
                    "Supabase 연결 오류: " + e.getClass().getSimpleName(),
                    e
            );
        }

        // 2) Supabase 삭제 성공 또는 이미 삭제된 경우
        // 별도 트랜잭션으로 로컬 DB 정리
        try {

            cleanupService.deleteUserData(userId);

            log.info(
                    "회원 관련 로컬 데이터 삭제 성공. userId={}",
                    userId
            );

        } catch (RuntimeException e) {

            log.error(
                    "회원 로컬 데이터 삭제 실패. userId={}",
                    userId,
                    e
            );

            throw new ResponseStatusException(
                    HttpStatus.INTERNAL_SERVER_ERROR,
                    "Supabase 계정은 삭제됐지만 내부 데이터 정리에 실패했습니다.",
                    e
            );
        }

        return Map.of(
                "message",
                accountAlreadyAbsent
                        ? "기존 Supabase 계정이 없어 내부 데이터를 정리했습니다."
                        : "회원 탈퇴 및 관련 데이터 삭제가 완료되었습니다."
        );
    }
}