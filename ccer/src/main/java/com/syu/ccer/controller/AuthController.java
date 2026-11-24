
package com.syu.ccer.controller;

import com.syu.ccer.dto.SignupRequest;
import com.syu.ccer.service.AuthService;
import com.syu.ccer.service.SupabaseTokenService;

import jakarta.validation.Valid;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService authService;
    private final SupabaseTokenService tokenService;

    public AuthController(
            AuthService authService,
            SupabaseTokenService tokenService
    ) {
        this.authService = authService;
        this.tokenService = tokenService;
    }

    // 회원가입
    @PostMapping("/signup")
    public ResponseEntity<Map<String, String>> signup(
            @Valid @RequestBody SignupRequest request
    ) {
        return ResponseEntity.ok(
                authService.signup(request)
        );
    }
    // Supabase 토큰 인증 테스트
    @GetMapping("/verify")
    public ResponseEntity<Map<String, String>> verify(
            @RequestHeader(
                    value = "Authorization",
                    required = false
            ) String authorization
    ) {
        UUID userId = tokenService.getUserId(authorization);

        return ResponseEntity.ok(
                Map.of(
                        "message", "Supabase 인증 성공",
                        "userId", userId.toString()
                )
        );
    }
    // 회원 탈퇴
    @DeleteMapping("/withdraw")
    public ResponseEntity<Map<String, String>> withdraw(
            @RequestHeader(
                    value = "Authorization",
                    required = false
            ) String authorization
    ) {

        UUID userId = tokenService.getUserId(authorization);

        return ResponseEntity.ok(
                authService.withdraw(userId)
        );
    }
}
