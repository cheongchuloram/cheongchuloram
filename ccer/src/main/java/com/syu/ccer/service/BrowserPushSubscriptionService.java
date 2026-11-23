
package com.syu.ccer.service;

import com.syu.ccer.entity.BrowserPushSubscription;
import com.syu.ccer.repository.BrowserPushSubscriptionRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

@Service
public class BrowserPushSubscriptionService {

    private final BrowserPushSubscriptionRepository repository;

    public BrowserPushSubscriptionService(
            BrowserPushSubscriptionRepository repository) {
        this.repository = repository;
    }

    @Transactional
    public void registerSubscription(
            UUID userId,
            String endpoint,
            String p256dh,
            String auth) {

        BrowserPushSubscription subscription =
                repository.findByEndpoint(endpoint).orElse(null);

        if (subscription != null) {

            if (!subscription.getUserId().equals(userId)) {
                throw new IllegalStateException(
                        "다른 사용자에게 등록된 브라우저 구독 정보입니다."
                );
            }

            subscription.updateKeys(p256dh, auth);

        } else {

            subscription = new BrowserPushSubscription(
                    userId,
                    endpoint,
                    p256dh,
                    auth
            );
        }

        repository.save(subscription);
    }

    @Transactional
    public void removeSubscription(
            UUID userId,
            String endpoint) {

        repository.deleteByUserIdAndEndpoint(userId, endpoint);
    }
}
