package com.syu.ccer.repository;

import com.syu.ccer.entity.Notification;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface NotificationRepository
        extends JpaRepository<Notification, Long> {

    // 특정 사용자의 알림 전체 조회
    List<Notification> findByUserIdOrderByCreatedAtDesc(UUID userId);

    // 특정 사용자의 읽지 않은 알림 조회
    List<Notification> findByUserIdAndReadFalseOrderByCreatedAtDesc(
            UUID userId
    );

    // 동일 약속에 대한 사용자별 알림 중복 확인
    boolean existsByAppointmentIdAndUserId(
            Long appointmentId,
            UUID userId
    );
}
