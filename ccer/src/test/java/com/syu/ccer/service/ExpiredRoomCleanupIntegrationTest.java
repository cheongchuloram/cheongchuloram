package com.syu.ccer.service;

import com.syu.ccer.repository.RoomAppointmentRepository;

import org.junit.jupiter.api.Test;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;
import org.springframework.boot.jdbc.test.autoconfigure.AutoConfigureTestDatabase;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@DataJpaTest
@AutoConfigureTestDatabase(
        replace = AutoConfigureTestDatabase.Replace.NONE
)
@ActiveProfiles("cleanup-test")
@Import({
        ExpiredRoomCleanupService.class,
        CleanupRollbackProbe.class
})
class ExpiredRoomCleanupIntegrationTest {

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private ExpiredRoomCleanupService cleanupService;

    @Autowired
    private CleanupRollbackProbe rollbackProbe;

    @Autowired
    private RoomAppointmentRepository appointmentRepository;

    // 테스트 DB 연결 확인
    private void verifyTestDatabase() {

        String databaseName = jdbcTemplate.queryForObject(
                "SELECT current_database()",
                String.class
        );

        assertThat(databaseName)
                .isEqualTo("ojakgyo_cleanup_test");
    }

    // 1. 만료된 SCHEDULED 약속만 조회되는지 확인
    @Test
    void expiredScheduledAppointmentIsSelected() {

        verifyTestDatabase();

        LocalDateTime cutoff =
                LocalDateTime.now(ZoneId.of("Asia/Seoul"))
                        .minusHours(2);

        List<Long> roomIds =
                appointmentRepository.findExpiredRoomIds(cutoff);

        List<String> roomCodes = roomIds.stream()
                .map(roomId -> jdbcTemplate.queryForObject(
                        """
                        SELECT room_code
                        FROM public.rooms
                        WHERE id = ?
                        """,
                        String.class,
                        roomId
                ))
                .toList();

        assertThat(roomCodes)
                .containsExactly("100001");
    }

    // 2. 테스트용 방 5개가 존재하는지 확인
    @Test
    void fiveTestRoomsExist() {

        verifyTestDatabase();

        Integer count = jdbcTemplate.queryForObject(
                """
                SELECT COUNT(*)
                FROM public.rooms
                WHERE room_code BETWEEN '100001' AND '100005'
                """,
                Integer.class
        );

        assertThat(count).isEqualTo(5);
    }

    // 3. 만료된 방 삭제 및 CASCADE 동작 확인
    // DataJpaTest의 기본 트랜잭션 롤백을 이용해 DB 원상복구
    @Test
    void expiredRoomIsDeletedWithCascadeAndRolledBack() {

        verifyTestDatabase();

        Long roomId = jdbcTemplate.queryForObject(
                """
                SELECT id
                FROM public.rooms
                WHERE room_code = '100001'
                """,
                Long.class
        );

        // 실제 자동 삭제 Service 실행
        int deletedCount = cleanupService.deleteExpiredRooms();

        assertThat(deletedCount).isEqualTo(1);

        // 방 삭제 확인
        Integer remainingRooms = jdbcTemplate.queryForObject(
                """
                SELECT COUNT(*)
                FROM public.rooms
                WHERE id = ?
                """,
                Integer.class,
                roomId
        );

        assertThat(remainingRooms).isZero();

        // 약속 CASCADE 삭제 확인
        Integer remainingAppointments = jdbcTemplate.queryForObject(
                """
                SELECT COUNT(*)
                FROM public.room_appointments
                WHERE room_id = ?
                """,
                Integer.class,
                roomId
        );

        assertThat(remainingAppointments).isZero();

        // 참여자 CASCADE 삭제 확인
        Integer remainingMembers = jdbcTemplate.queryForObject(
                """
                SELECT COUNT(*)
                FROM public.room_members
                WHERE room_id = ?
                """,
                Integer.class,
                roomId
        );

        assertThat(remainingMembers).isZero();

        // 출발지 CASCADE 삭제 확인
        Integer remainingDepartures = jdbcTemplate.queryForObject(
                """
                SELECT COUNT(*)
                FROM public.room_departure_locations
                WHERE room_id = ?
                """,
                Integer.class,
                roomId
        );

        assertThat(remainingDepartures).isZero();

        // 다른 테스트 방 4개는 유지되는지 확인
        Integer otherRooms = jdbcTemplate.queryForObject(
                """
                SELECT COUNT(*)
                FROM public.rooms
                WHERE room_code BETWEEN '100002' AND '100005'
                """,
                Integer.class
        );

        assertThat(otherRooms).isEqualTo(4);
    }

    // 4. 예외 발생 시 트랜잭션 롤백 확인
    @Test
    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    void rollbackRestoresDeletedRoomWhenExceptionOccurs() {

        verifyTestDatabase();

        Long roomId = jdbcTemplate.queryForObject(
                """
                SELECT id
                FROM public.rooms
                WHERE room_code = '100001'
                """,
                Long.class
        );

        // 테스트용 강제 예외 발생
        assertThatThrownBy(
                () -> rollbackProbe.deleteThenFail(roomId)
        )
                .isInstanceOf(IllegalStateException.class)
                .hasMessage("롤백 테스트용 강제 오류");

        // 롤백으로 방이 복구되었는지 확인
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
    }

@Test
void futureAppointmentRoomIsNotDeleted() {

    // 테스트 DB 확인
    verifyTestDatabase();

    // 미래 약속으로 변경한 테스트 방 확인
    Long roomId = jdbcTemplate.queryForObject(
            """
            SELECT id
            FROM public.rooms
            WHERE room_code = '199991'
            """,
            Long.class
    );

    // 자동 삭제 실행
    int deletedCount = cleanupService.deleteExpiredRooms();

    // 다른 테스트용 만료 방 100001은 삭제 대상
    assertThat(deletedCount).isEqualTo(1);

    // 미래 약속인 199991 방은 유지되어야 함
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
}

}
