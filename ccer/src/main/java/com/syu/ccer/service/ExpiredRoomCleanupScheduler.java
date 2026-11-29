package com.syu.ccer.service;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

@Component
@ConditionalOnProperty(
        name = "app.room-cleanup.enabled",
        havingValue = "true",
        matchIfMissing = false
)
public class ExpiredRoomCleanupScheduler {

    private static final Logger log =
            LoggerFactory.getLogger(ExpiredRoomCleanupScheduler.class);

    private final ExpiredRoomCleanupService cleanupService;

    public ExpiredRoomCleanupScheduler(
            ExpiredRoomCleanupService cleanupService
    ) {
        this.cleanupService = cleanupService;
    }

    @Scheduled(
            fixedDelayString = "${app.room-cleanup.fixed-delay-ms:60000}",
            initialDelayString = "${app.room-cleanup.initial-delay-ms:10000}"
    )
    public void cleanupExpiredRooms() {

        try {
            int deletedCount = cleanupService.deleteExpiredRooms();

            log.info(
                    "방 자동 정리 실행 완료 - 삭제된 방: {}개",
                    deletedCount
            );

        } catch (Exception e) {
            log.error("방 자동 정리 중 오류 발생", e);
        }
    }
}
