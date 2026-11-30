package com.syu.ccer.service;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;
import org.springframework.boot.jdbc.test.autoconfigure.AutoConfigureTestDatabase;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;

import static org.assertj.core.api.Assertions.assertThat;

@DataJpaTest
@AutoConfigureTestDatabase(
        replace = AutoConfigureTestDatabase.Replace.NONE
)
@ActiveProfiles("cleanup-test")
@Import(ExpiredRoomCleanupService.class)
class ExpiredRoomCleanupConcurrencyTest {

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private PlatformTransactionManager transactionManager;

    @Autowired
    private ExpiredRoomCleanupService cleanupService;

    @Test
    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    void cleanupWaitsForLockedRoom() throws Exception {

        // 1. 테스트 DB 확인
        String databaseName = jdbcTemplate.queryForObject(
                "SELECT current_database()",
                String.class
        );

        assertThat(databaseName)
                .isEqualTo("ojakgyo_cleanup_test");

        // 2. 기존 만료 방 100001 확인
        Long roomId = jdbcTemplate.queryForObject(
                """
                SELECT id
                FROM public.rooms
                WHERE room_code = '100001'
                """,
                Long.class
        );

        Boolean expired = jdbcTemplate.queryForObject(
                """
                SELECT (
                    status = 'SCHEDULED'
                    AND (appointment_date + appointment_time)
                        <= (NOW() AT TIME ZONE 'Asia/Seoul'
                            - INTERVAL '2 hours')
                )
                FROM public.room_appointments
                WHERE room_id = ?
                """,
                Boolean.class,
                roomId
        );

        assertThat(expired).isTrue();

        TransactionTemplate template =
                new TransactionTemplate(transactionManager);

        CountDownLatch lockAcquired = new CountDownLatch(1);
        CountDownLatch releaseLock = new CountDownLatch(1);

        ExecutorService executor =
                Executors.newFixedThreadPool(2);

        try {

            // 스레드 A: 방을 잠그고 유지
            Future<?> lockingFuture = executor.submit(() ->
                template.execute(status -> {
                    try {
                        jdbcTemplate.queryForObject(
                                """
                                SELECT id
                                FROM public.rooms
                                WHERE id = ?
                                FOR UPDATE
                                """,
                                Long.class,
                                roomId
                        );

                        lockAcquired.countDown();

                        if (!releaseLock.await(
                                10, TimeUnit.SECONDS)) {
                            throw new IllegalStateException(
                                    "잠금 유지 시간 초과"
                            );
                        }

                        return null;

                    } catch (InterruptedException e) {
                        Thread.currentThread().interrupt();
                        throw new IllegalStateException(e);
                    } finally {
                        status.setRollbackOnly();
                    }
                })
            );

            assertThat(lockAcquired.await(
                    5, TimeUnit.SECONDS
            )).isTrue();

            // 스레드 B: 자동 삭제 실행 후 롤백
            Future<Integer> cleanupFuture = executor.submit(() ->
                template.execute(status -> {
                    try {
                        jdbcTemplate.execute(
                                "SET LOCAL lock_timeout = '8s'"
                        );

                        return cleanupService.deleteExpiredRooms();

                    } finally {
                        status.setRollbackOnly();
                    }
                })
            );

            try {
                // A가 잠금을 유지하는 동안
                // B의 자동 삭제가 완료되지 않아야 함
                Thread.sleep(500);

                assertThat(cleanupFuture.isDone()).isFalse();

            } finally {
                releaseLock.countDown();
            }

            // A의 트랜잭션 종료
            lockingFuture.get(5, TimeUnit.SECONDS);

            // B의 자동 삭제 처리
            Integer deletedCount =
                    cleanupFuture.get(10, TimeUnit.SECONDS);

            assertThat(deletedCount)
                    .isGreaterThanOrEqualTo(1);

            // 3. 롤백 후 방이 남아 있는지 확인
            Integer remaining = jdbcTemplate.queryForObject(
                    """
                    SELECT COUNT(*)
                    FROM public.rooms
                    WHERE id = ?
                    """,
                    Integer.class,
                    roomId
            );

            assertThat(remaining).isEqualTo(1);

        } finally {
            releaseLock.countDown();
            executor.shutdownNow();
        }
    }
}
