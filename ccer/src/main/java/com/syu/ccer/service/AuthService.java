
package com.syu.ccer.service;

import com.syu.ccer.dto.SignupRequest;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;
import org.springframework.web.server.ResponseStatusException;

import java.util.Map;
import java.util.UUID;

@Service
public class AuthService {

    private static final Logger log =
            LoggerFactory.getLogger(AuthService.class);

    private final RestClient restClient;
    private final String publishableKey;
    private final String secretKey;

    private final AccountDataCleanupService cleanupService;

    public AuthService(
            @Value("${supabase.url}") String supabaseUrl,
            @Value("${supabase.publishable-key}") String publishableKey,
            @Value("${supabase.secret-key:}") String secretKey,
            AccountDataCleanupService cleanupService
    ) {
        this.restClient = RestClient.builder()
                .baseUrl(supabaseUrl)
                .build();

        this.publishableKey = publishableKey;
        this.secretKey = secretKey;
        this.cleanupService = cleanupService;
    }

    // 1. 회원가입
    public Map<String, String> signup(SignupRequest request) {

        if (request == null
                || request.email() == null
                || request.password() == null
                || request.email().isBlank()
                || request.password().isBlank()) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "이메일과 비밀번호를 입력해주세요."
            );
        }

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
                    "회원가입 요청이 접수되었습니다. 이메일 인증이 필요할 경우 메일을 확인해주세요."
            );

        } catch (RestClientResponseException e) {

            log.error(
                    "Supabase 회원가입 오류. status={}, body={}",
                    e.getStatusCode().value(),
                    e.getResponseBodyAsString()
            );

            if (e.getStatusCode().value() == 429) {
                throw new ResponseStatusException(
                        HttpStatus.TOO_MANY_REQUESTS,
                        "요청이 너무 많습니다. 잠시 후 다시 시도해주세요."
                );
            }

            if (e.getStatusCode().is4xxClientError()) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "회원가입 정보를 확인해주세요."
                );
            }

            throw new ResponseStatusException(
                    HttpStatus.BAD_GATEWAY,
                    "회원가입 요청 처리에 실패했습니다."
            );

        } catch (RestClientException e) {

            log.error("Supabase 회원가입 서버 연결 실패", e);

            throw new ResponseStatusException(
                    HttpStatus.BAD_GATEWAY,
                    "인증 서버에 연결할 수 없습니다."
            );
        }
    }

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
                    "Supabase Admin API 오류. userId={}, status={}, body={}",
                    userId,
                    status,
                    e.getResponseBodyAsString(),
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
