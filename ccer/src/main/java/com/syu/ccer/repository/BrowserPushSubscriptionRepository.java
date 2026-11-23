package com.syu.ccer.repository;

import com.syu.ccer.entity.BrowserPushSubscription;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface BrowserPushSubscriptionRepository
        extends JpaRepository<BrowserPushSubscription, Long> {

    // 특정 사용자의 모든 브라우저 구독 정보 조회
    List<BrowserPushSubscription> findByUserId(UUID userId);

    // 구독 주소로 기존 구독 정보 조회
    Optional<BrowserPushSubscription> findByEndpoint(String endpoint);

    // 사용자의 특정 브라우저 구독 해제
    void deleteByUserIdAndEndpoint(UUID userId, String endpoint);
}
