package com.syu.ccer.controller;

import com.syu.ccer.entity.Notification;
import com.syu.ccer.service.NotificationService;
import com.syu.ccer.service.SupabaseTokenService;

import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/notifications")
public class NotificationController {

    private final NotificationService notificationService;
    private final SupabaseTokenService tokenService;

    public NotificationController(
            NotificationService notificationService,
            SupabaseTokenService tokenService) {
        this.notificationService = notificationService;
        this.tokenService = tokenService;
    }

    // 전체 알림 조회
    @GetMapping
    public List<Notification> getNotifications(
            @RequestHeader("Authorization") String authorization) {

        UUID userId = tokenService.getUserId(authorization);

        return notificationService.getNotifications(userId);
    }

    // 읽지 않은 알림 조회
    @GetMapping("/unread")
    public List<Notification> getUnreadNotifications(
            @RequestHeader("Authorization") String authorization) {

        UUID userId = tokenService.getUserId(authorization);

        return notificationService.getUnreadNotifications(userId);
    }

    // 알림 읽음 처리
    @PatchMapping("/{notificationId}/read")
    public Map<String, String> markAsRead(
            @PathVariable Long notificationId,
            @RequestHeader("Authorization") String authorization) {

        UUID userId = tokenService.getUserId(authorization);

        notificationService.markAsRead(notificationId, userId);

        return Map.of("message", "알림을 읽음 처리했습니다.");
    }
}
