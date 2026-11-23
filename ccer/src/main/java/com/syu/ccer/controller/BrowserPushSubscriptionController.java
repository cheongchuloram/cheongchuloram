
package com.syu.ccer.controller;

import com.syu.ccer.service.BrowserPushSubscriptionService;
import com.syu.ccer.service.SupabaseTokenService;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/push-subscriptions")
public class BrowserPushSubscriptionController {

    private final BrowserPushSubscriptionService subscriptionService;
    private final SupabaseTokenService tokenService;

    public BrowserPushSubscriptionController(
            BrowserPushSubscriptionService subscriptionService,
            SupabaseTokenService tokenService) {
        this.subscriptionService = subscriptionService;
        this.tokenService = tokenService;
    }

    // 브라우저 푸시 구독 등록
    @PostMapping
    public ResponseEntity<?> register(
            @RequestHeader("Authorization") String authorization,
            @Valid @RequestBody SubscriptionRequest request) {

        var userId = tokenService.getUserId(authorization);

        subscriptionService.registerSubscription(
                userId,
                request.endpoint(),
                request.p256dh(),
                request.auth()
        );

        return ResponseEntity.ok(
                new MessageResponse("푸시 구독이 등록되었습니다.")
        );
    }

    // 브라우저 푸시 구독 해제
    @DeleteMapping
    public ResponseEntity<?> remove(
            @RequestHeader("Authorization") String authorization,
            @RequestParam String endpoint) {

        var userId = tokenService.getUserId(authorization);

        subscriptionService.removeSubscription(userId, endpoint);

        return ResponseEntity.ok(
                new MessageResponse("푸시 구독이 해제되었습니다.")
        );
    }

    public record SubscriptionRequest(
            @NotBlank String endpoint,
            @NotBlank String p256dh,
            @NotBlank String auth
    ) {
    }

    public record MessageResponse(String message) {
    }
}
