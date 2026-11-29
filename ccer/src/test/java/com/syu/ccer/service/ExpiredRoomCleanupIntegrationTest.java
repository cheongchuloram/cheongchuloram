package com.syu.ccer.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.springframework.test.context.transaction.TestTransaction;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import com.syu.ccer.entity.Room;
import com.syu.ccer.entity.RoomAppointment;
import com.syu.ccer.repository.RoomAppointmentRepository;
import com.syu.ccer.repository.RoomRepository;
import org.springframework.context.annotation.Import;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.List;

import javax.sql.DataSource;

import org.junit.jupiter.api.Test;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;
import org.springframework.boot.jdbc.test.autoconfigure.AutoConfigureTestDatabase;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.jdbc.core.JdbcTemplate;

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

    @Test
    void expiredScheduledAppointmentIsSelected() {

        String databaseName = jdbcTemplate.queryForObject(
                "SELECT current_database()",
                String.class
        );

        assertThat(databaseName)
                .isEqualTo("ojakgyo_cleanup_test");

        LocalDateTime cutoff =
                LocalDateTime.now(ZoneId.of("Asia/Seoul"))
                        .minusHours(2);

        List<Long> roomIds =
                appointmentRepository.findExpiredRoomIdsForUpdate(cutoff);

        List<String> roomCodes = roomIds.stream()
                .map(roomId -> jdbcTemplate.queryForObject(
                        "SELECT room_code FROM public.rooms WHERE id = ?",
                        String.class,
                        roomId
                ))
                .toList();

        assertThat(roomCodes).containsExactly("100001");
    }

    @Test
    void fiveTestRoomsExist() {

        String databaseName = jdbcTemplate.queryForObject(
                "SELECT current_database()",
                String.class
        );

        assertThat(databaseName)
                .isEqualTo("ojakgyo_cleanup_test");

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


@Test
void expiredRoomIsDeletedWithCascadeAndRolledBack() {

    // 1. 반드시 테스트 DB인지 확인
    String databaseName = jdbcTemplate.queryForObject(
            "SELECT current_database()",
            String.class
    );

    assertThat(databaseName)
            .isEqualTo("ojakgyo_cleanup_test");

    // 2. 만료된 방 ID 조회
    Long roomId = jdbcTemplate.queryForObject(
            """
            SELECT id
            FROM public.rooms
            WHERE room_code = '100001'
            """,
            Long.class
    );

    // 3. 실제 자동 삭제 Service 호출
    int deletedCount = cleanupService.deleteExpiredRooms();

    assertThat(deletedCount).isEqualTo(1);

    // 4. 삭제된 방 확인
    Integer remainingRooms = jdbcTemplate.queryForObject(
            "SELECT COUNT(*) FROM public.rooms WHERE id = ?",
            Integer.class,
            roomId
    );

    assertThat(remainingRooms).isZero();

    // 5. 약속 CASCADE 확인
    Integer remainingAppointments = jdbcTemplate.queryForObject(
            "SELECT COUNT(*) FROM public.room_appointments WHERE room_id = ?",
            Integer.class,
            roomId
    );

    assertThat(remainingAppointments).isZero();

    // 6. 참여자 CASCADE 확인
    Integer remainingMembers = jdbcTemplate.queryForObject(
            "SELECT COUNT(*) FROM public.room_members WHERE room_id = ?",
            Integer.class,
            roomId
    );

    assertThat(remainingMembers).isZero();

    // 7. 출발지 CASCADE 확인
    Integer remainingDepartures = jdbcTemplate.queryForObject(
            "SELECT COUNT(*) FROM public.room_departure_locations WHERE room_id = ?",
            Integer.class,
            roomId
    );

    assertThat(remainingDepartures).isZero();

    // 8. 다른 테스트 방은 유지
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

@Test
@Transactional(propagation = Propagation.NOT_SUPPORTED)
void rollbackRestoresDeletedRoomWhenExceptionOccurs() {

    String databaseName = jdbcTemplate.queryForObject(
            "SELECT current_database()",
            String.class
    );

    assertThat(databaseName)
            .isEqualTo("ojakgyo_cleanup_test");

    Long roomId = jdbcTemplate.queryForObject(
            """
            SELECT id
            FROM public.rooms
            WHERE room_code = '100001'
            """,
            Long.class
    );

    assertThatThrownBy(() -> rollbackProbe.deleteThenFail(roomId))
            .isInstanceOf(IllegalStateException.class)
            .hasMessage("롤백 테스트용 강제 오류");

    Integer remaining = jdbcTemplate.queryForObject(
            "SELECT COUNT(*) FROM public.rooms WHERE id = ?",
            Integer.class,
            roomId
    );

    assertThat(remaining).isEqualTo(1);
}
}
