
package com.syu.ccer.service;

import com.syu.ccer.entity.Appointment;
import com.syu.ccer.entity.AppointmentStatus;
import com.syu.ccer.entity.BrowserPushSubscription;
import com.syu.ccer.entity.Notification;
import com.syu.ccer.entity.RoomMember;
import com.syu.ccer.repository.BrowserPushSubscriptionRepository;
import com.syu.ccer.repository.NotificationRepository;
import com.syu.ccer.repository.RoomMemberRepository;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Service
public class NotificationService {

    private static final Logger log =
            LoggerFactory.getLogger(NotificationService.class);

    private final NotificationRepository notificationRepository;
    private final RoomMemberRepository roomMemberRepository;
    private final BrowserPushSubscriptionRepository pushSubscriptionRepository;
    private final WebPushService webPushService;

    public NotificationService(
            NotificationRepository notificationRepository,
            RoomMemberRepository roomMemberRepository,
            BrowserPushSubscriptionRepository pushSubscriptionRepository,
            WebPushService webPushService) {
        this.notificationRepository = notificationRepository;
        this.roomMemberRepository = roomMemberRepository;
        this.pushSubscriptionRepository = pushSubscriptionRepository;
        this.webPushService = webPushService;
    }

    // 약속 완료 시 방 참여자들에게 알림 발송
    @Transactional
    public void notifyAppointmentCompleted(Appointment appointment) {

        if (appointment.getStatus() != AppointmentStatus.COMPLETED) {
            throw new IllegalStateException(
                    "완료된 약속만 알림을 발송할 수 있습니다."
            );
        }

        List<RoomMember> members =
                roomMemberRepository.findByRoomId(appointment.getRoomId());

        List<Notification> notifications = new ArrayList<>();

        for (RoomMember member : members) {

            UUID userId = member.getUserId();

            boolean alreadyNotified =
                    notificationRepository.existsByAppointmentIdAndUserId(
                            appointment.getId(),
                            userId
                    );

            if (alreadyNotified) {
                continue;
            }

            String title = "약속 완료";
            String message = "모임 약속이 완료되었습니다.";

            // 1. 인앱 알림 생성
            notifications.add(new Notification(
                    userId,
                    appointment.getRoomId(),
                    appointment.getId(),
                    title,
                    message
            ));

            // 2. 웹 푸시 발송
            List<BrowserPushSubscription> subscriptions =
                    pushSubscriptionRepository.findByUserId(userId);

            for (BrowserPushSubscription subscription : subscriptions) {
                try {
                    webPushService.send(subscription, title, message);
                } catch (Exception e) {
                    // 푸시 실패가 인앱 알림 저장에 영향을 주지 않도록 처리
                    log.warn(
                            "웹 푸시 발송 실패. userId={}",
                            userId,
                            e
                    );
                }
            }
        }

        // 3. 인앱 알림 일괄 저장
        if (!notifications.isEmpty()) {
            notificationRepository.saveAll(notifications);
        }
    }

    // 사용자의 전체 알림 조회
    @Transactional(readOnly = true)
    public List<Notification> getNotifications(UUID userId) {
        return notificationRepository
                .findByUserIdOrderByCreatedAtDesc(userId);
    }

    // 사용자의 읽지 않은 알림 조회
    @Transactional(readOnly = true)
    public List<Notification> getUnreadNotifications(UUID userId) {
        return notificationRepository
                .findByUserIdAndReadFalseOrderByCreatedAtDesc(userId);
    }

    // 알림 읽음 처리
    @Transactional
    public void markAsRead(Long notificationId, UUID userId) {

        Notification notification = notificationRepository
                .findById(notificationId)
                .orElseThrow(() ->
                        new IllegalArgumentException("알림을 찾을 수 없습니다."));

        if (!notification.getUserId().equals(userId)) {
            throw new IllegalStateException(
                    "본인의 알림만 읽음 처리할 수 있습니다."
            );
        }

        notification.markAsRead();
    }
}
