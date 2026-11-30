package com.syu.ccer.service;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;
import org.springframework.boot.jdbc.test.autoconfigure.AutoConfigureTestDatabase;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;

import static org.assertj.core.api.Assertions.assertThat;

@DataJpaTest
@AutoConfigureTestDatabase(
        replace = AutoConfigureTestDatabase.Replace.NONE
)
@ActiveProfiles("cleanup-test")
@Import(ExpiredRoomCleanupService.class)
class ExpiredRoomCleanupRaceTest {

    private static final long ROOM_ID = 9199992L;
    private static final long APPOINTMENT_ID = 9299992L;
    private static final String ROOM_CODE = "199992";

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private PlatformTransactionManager transactionManager;

    @Autowired
    private ExpiredRoomCleanupService cleanupService;

    @Value("${spring.datasource.url}")
    private String datasourceUrl;

    private void verifyTestDatabase() {
        assertThat(datasourceUrl).isEqualTo(
                "jdbc:postgresql://localhost:5432/ojakgyo_cleanup_test"
        );

        assertThat(jdbcTemplate.queryForObject(
                "SELECT current_database()",
                String.class
        )).isEqualTo("ojakgyo_cleanup_test");
    }

    @Test
    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    void updatedAppointmentIsNotDeletedByConcurrentCleanup()
            throws Exception {

        verifyTestDatabase();

        TransactionTemplate template =
                new TransactionTemplate(transactionManager);

        // 기존 데이터와 테스트 ID 충돌 방지
        Integer existing = jdbcTemplate.queryForObject(
                """
                SELECT
                  (SELECT COUNT(*) FROM public.rooms
                   WHERE id = ? OR room_code = ?)
                  +
                  (SELECT COUNT(*) FROM public.room_appointments
                   WHERE id = ? OR room_id = ?)
                """,
                Integer.class,
                ROOM_ID, ROOM_CODE, APPOINTMENT_ID, ROOM_ID
        );

        assertThat(existing).isZero();

        // 테스트용 데이터 생성
        template.executeWithoutResult(status -> {

            jdbcTemplate.update(
                    """
                    INSERT INTO public.rooms
                        (id, room_code, created_at, title)
                    VALUES (?, ?, NOW(), ?)
                    """,
                    ROOM_ID,
                    ROOM_CODE,
                    "자동 삭제 경쟁 테스트"
            );

            jdbcTemplate.update(
                    """
                    INSERT INTO public.room_appointments
                        (id, room_id, appointment_date,
                         appointment_time, status,
                         created_at, updated_at)
                    VALUES (
                        ?, ?,
                        (NOW() AT TIME ZONE 'Asia/Seoul'
                            - INTERVAL '3 hours')::date,
                        (NOW() AT TIME ZONE 'Asia/Seoul'
                            - INTERVAL '3 hours')::time,
                        'SCHEDULED', NOW(), NOW()
                    )
                    """,
                    APPOINTMENT_ID,
                    ROOM_ID
            );
        });

        CountDownLatch updatePrepared = new CountDownLatch(1);
        CountDownLatch releaseUpdate = new CountDownLatch(1);

        AtomicInteger updatingPid = new AtomicInteger();
        AtomicInteger cleanupPid = new AtomicInteger();

        ExecutorService executor = Executors.newFixedThreadPool(2);

        try {

            // 스레드 A: 방 잠금 후 약속 시간을 미래로 변경
            Future<?> updateFuture = executor.submit(() ->
                template.execute(status -> {

                    jdbcTemplate.queryForObject(
                            """
                            SELECT id
                            FROM public.rooms
                            WHERE id = ?
                            FOR UPDATE
                            """,
                            Long.class,
                            ROOM_ID
                    );

                    updatingPid.set(jdbcTemplate.queryForObject(
                            "SELECT pg_backend_pid()",
                            Integer.class
                    ));

                    jdbcTemplate.update(
                            """
                            UPDATE public.room_appointments
                            SET
                                appointment_date =
                                  (NOW() AT TIME ZONE 'Asia/Seoul'
                                      + INTERVAL '7 days')::date,
                                appointment_time =
                                  (NOW() AT TIME ZONE 'Asia/Seoul'
                                      + INTERVAL '7 days')::time,
                                updated_at = NOW()
                            WHERE id = ? AND room_id = ?
                            """,
                            APPOINTMENT_ID,
                            ROOM_ID
                    );

                    updatePrepared.countDown();

                    try {
                        if (!releaseUpdate.await(
                                12, TimeUnit.SECONDS)) {
                            throw new IllegalStateException(
                                    "약속 수정 잠금 해제 대기 시간 초과"
                            );
                        }
                    } catch (InterruptedException e) {
                        Thread.currentThread().interrupt();
                        throw new IllegalStateException(e);
                    }

                    // 정상 종료하면 약속 수정 COMMIT
                    return null;
                })
            );

            assertThat(updatePrepared.await(
                    5, TimeUnit.SECONDS
            )).isTrue();

            // 스레드 B: 실제 자동 삭제 Service 실행
            // 변경 사항은 반드시 롤백
            Future<Boolean> cleanupFuture = executor.submit(() ->
                template.execute(status -> {

                    try {
                        jdbcTemplate.execute(
                                "SET LOCAL lock_timeout = '12s'"
                        );

                        cleanupPid.set(jdbcTemplate.queryForObject(
                                "SELECT pg_backend_pid()",
                                Integer.class
                        ));

                        // A가 수정했지만 아직 커밋하지 않았으므로
                        // B에서는 만료된 약속으로 조회되어야 함
                        List<Long> candidates = jdbcTemplate.queryForList(
                                """
                                SELECT room_id
                                FROM public.room_appointments
                                WHERE status = 'SCHEDULED'
                                  AND (appointment_date + appointment_time)
                                      <= (
                                          NOW() AT TIME ZONE 'Asia/Seoul'
                                          - INTERVAL '2 hours'
                                      )
                                """,
                                Long.class
                        );

                        assertThat(candidates).contains(ROOM_ID);

                        cleanupService.deleteExpiredRooms();

                        // 서비스 실행 후 해당 방이 유지됐는지 확인
                        Integer remaining = jdbcTemplate.queryForObject(
                                """
                                SELECT COUNT(*)
                                FROM public.rooms
                                WHERE id = ?
                                """,
                                Integer.class,
                                ROOM_ID
                        );

                        return remaining == 1;

                    } finally {
                        // 다른 만료 방에 대한 삭제도 전부 롤백
                        status.setRollbackOnly();
                    }
                })
            );

            // 실제로 B가 A의 PostgreSQL 잠금을
            // 기다리는지 확인
            boolean blockedByUpdater = false;
            long deadline = System.nanoTime()
                    + TimeUnit.SECONDS.toNanos(6);

            try {
                while (System.nanoTime() < deadline) {

                    if (cleanupPid.get() != 0) {
                        Boolean blocked = jdbcTemplate.queryForObject(
                                """
                                SELECT ? = ANY(pg_blocking_pids(?))
                                """,
                                Boolean.class,
                                updatingPid.get(),
                                cleanupPid.get()
                        );

                        if (Boolean.TRUE.equals(blocked)) {
                            blockedByUpdater = true;
                            break;
                        }
                    }

                    if (cleanupFuture.isDone()) {
                        break;
                    }

                    Thread.sleep(50);
                }
            } finally {
                // A의 커밋을 허용하여 방 잠금 해제
                releaseUpdate.countDown();
            }

            assertThat(blockedByUpdater)
                    .as("자동 삭제가 약속 수정 트랜잭션의 잠금을 기다려야 함")
                    .isTrue();

            updateFuture.get(15, TimeUnit.SECONDS);

            // 자동 삭제 작업 후 테스트 방 유지 여부
            Boolean roomKept =
                    cleanupFuture.get(15, TimeUnit.SECONDS);

            assertThat(roomKept).isTrue();

            // A가 커밋한 미래 약속이 저장됐는지 확인
            Boolean futureAppointment = jdbcTemplate.queryForObject(
                    """
                    SELECT (appointment_date + appointment_time)
                           > (NOW() AT TIME ZONE 'Asia/Seoul')
                    FROM public.room_appointments
                    WHERE room_id = ?
                    """,
                    Boolean.class,
                    ROOM_ID
            );

            assertThat(futureAppointment).isTrue();

        } finally {
            releaseUpdate.countDown();

            executor.shutdownNow();

            // 모든 작업이 종료된 뒤 테스트 데이터만 정리
            if (!executor.awaitTermination(
                    20, TimeUnit.SECONDS)) {
                throw new IllegalStateException(
                        "테스트 스레드가 종료되지 않았습니다. "
                        + "테스트 데이터 정리를 중단합니다."
                );
            }

            verifyTestDatabase();

            template.executeWithoutResult(status -> {

                jdbcTemplate.update(
                        """
                        DELETE FROM public.room_appointments
                        WHERE id = ? AND room_id = ?
                        """,
                        APPOINTMENT_ID, ROOM_ID
                );

                jdbcTemplate.update(
                        """
                        DELETE FROM public.rooms
                        WHERE id = ? AND room_code = ?
                        """,
                        ROOM_ID, ROOM_CODE
                );
            });
        }
    }
}
