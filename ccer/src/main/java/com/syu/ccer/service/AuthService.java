
package com.syu.ccer.service;

import com.syu.ccer.dto.SignupRequest;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;
import org.springframework.web.client.RestClientException;
import org.springframework.web.server.ResponseStatusException;

import java.util.Map;

import static org.springframework.http.HttpStatus.BAD_GATEWAY;
import static org.springframework.http.HttpStatus.TOO_MANY_REQUESTS;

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
}
