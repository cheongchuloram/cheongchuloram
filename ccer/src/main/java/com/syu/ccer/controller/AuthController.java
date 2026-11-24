
package com.syu.ccer.controller;

import com.syu.ccer.dto.SignupRequest;
import com.syu.ccer.service.AuthService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import com.syu.ccer.dto.LoginRequest;
import java.util.Map;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/signup")
    public ResponseEntity<Map<String, String>> signup(
            @Valid @RequestBody SignupRequest request
    ) {
        return ResponseEntity.ok(authService.signup(request));
    }
    @PostMapping("/login")
    public ResponseEntity<Map<String, Object>> login(
            @Valid @RequestBody LoginRequest request
    ) {
        return ResponseEntity.ok(authService.login(request));
    }
    // 비밀번호 재설정 메일 요청
    @PostMapping("/password-reset/request")
    public ResponseEntity<Map<String, String>> requestPasswordReset(
            @RequestBody Map<String, String> request
    ) {
        return ResponseEntity.ok(
                authService.requestPasswordReset(request.get("email"))
        );
    }
    // 새 비밀번호 변경
    @PostMapping("/password-reset/confirm")
    public ResponseEntity<Map<String, String>> confirmPasswordReset(
            @RequestBody Map<String, String> request
    ) {
        return ResponseEntity.ok(
                authService.confirmPasswordReset(
                        request.get("recoveryToken"),
                        request.get("newPassword")
                )
        );
    }
}
