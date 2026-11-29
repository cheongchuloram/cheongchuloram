package com.syu.ccer.service;

import com.syu.ccer.entity.Room;
import com.syu.ccer.entity.RoomAppointment;
import com.syu.ccer.repository.RoomAppointmentRepository;
import com.syu.ccer.repository.RoomRepository;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class ExpiredRoomCleanupServiceTest {

    private RoomAppointmentRepository appointmentRepository;
    private RoomRepository roomRepository;
    private ExpiredRoomCleanupService cleanupService;

    @BeforeEach
    void setUp() {
        appointmentRepository =
                mock(RoomAppointmentRepository.class);

        roomRepository =
                mock(RoomRepository.class);

        cleanupService = new ExpiredRoomCleanupService(
                appointmentRepository,
                roomRepository
        );
    }

    // 테스트용 만료 약속 Mock 설정
    private void mockExpiredRoom(Long roomId) {

        Room room = mock(Room.class);

        when(roomRepository.findByIdForUpdate(roomId))
                .thenReturn(Optional.of(room));

        RoomAppointment appointment =
                mock(RoomAppointment.class);

        when(appointmentRepository.findByRoomId(roomId))
                .thenReturn(Optional.of(appointment));

        when(appointment.getStatus())
                .thenReturn("SCHEDULED");

        // 현재 시각보다 하루 전으로 설정
        // 자동 삭제 기준인 2시간 경과 조건 충족
        LocalDateTime expiredTime =
                LocalDateTime.now(ZoneId.of("Asia/Seoul"))
                        .minusDays(1);

        when(appointment.getAppointmentDate())
                .thenReturn(expiredTime.toLocalDate());

        when(appointment.getAppointmentTime())
                .thenReturn(expiredTime.toLocalTime());
    }

    // 1. 만료된 방이 없는 경우
    @Test
    void 만료된_방이_없으면_삭제하지_않는다() {

        when(appointmentRepository.findExpiredRoomIds(
                any(LocalDateTime.class)
        )).thenReturn(List.of());

        int result = cleanupService.deleteExpiredRooms();

        assertThat(result).isZero();

        verify(roomRepository, never())
                .deleteById(anyLong());

        verify(roomRepository, never()).flush();
    }

    // 2. 만료된 방 하나 삭제
    @Test
    void 만료된_방_하나를_삭제한다() {

        when(appointmentRepository.findExpiredRoomIds(
                any(LocalDateTime.class)
        )).thenReturn(List.of(1L));

        mockExpiredRoom(1L);

        int result = cleanupService.deleteExpiredRooms();

        assertThat(result).isEqualTo(1);

        verify(roomRepository, times(1))
                .findByIdForUpdate(1L);

        verify(appointmentRepository, times(1))
                .findByRoomId(1L);

        verify(roomRepository, times(1))
                .deleteById(1L);

        verify(roomRepository, times(1))
                .flush();
    }

    // 3. 만료된 방 여러 개 삭제
    @Test
    void 만료된_방_여러개를_삭제한다() {

        when(appointmentRepository.findExpiredRoomIds(
                any(LocalDateTime.class)
        )).thenReturn(List.of(1L, 2L, 3L));

        mockExpiredRoom(1L);
        mockExpiredRoom(2L);
        mockExpiredRoom(3L);

        int result = cleanupService.deleteExpiredRooms();

        assertThat(result).isEqualTo(3);

        verify(roomRepository).deleteById(1L);
        verify(roomRepository).deleteById(2L);
        verify(roomRepository).deleteById(3L);

        verify(roomRepository, times(3)).flush();
    }

    // 4. 삭제 중 오류 발생 시 예외 전파
    @Test
    void 삭제_중_오류가_발생하면_예외를_전파한다() {

        when(appointmentRepository.findExpiredRoomIds(
                any(LocalDateTime.class)
        )).thenReturn(List.of(1L));

        mockExpiredRoom(1L);

        doThrow(new RuntimeException("삭제 실패"))
                .when(roomRepository).deleteById(1L);

        assertThatThrownBy(
                () -> cleanupService.deleteExpiredRooms()
        )
                .isInstanceOf(RuntimeException.class)
                .hasMessage("삭제 실패");

        verify(roomRepository, never()).flush();
    }

    // 5. 약속 시간이 미래로 수정된 경우 삭제 방지
    @Test
    void 약속_시간이_미래로_변경되면_삭제하지_않는다() {

        when(appointmentRepository.findExpiredRoomIds(
                any(LocalDateTime.class)
        )).thenReturn(List.of(1L));

        Room room = mock(Room.class);

        when(roomRepository.findByIdForUpdate(1L))
                .thenReturn(Optional.of(room));

        RoomAppointment appointment =
                mock(RoomAppointment.class);

        when(appointmentRepository.findByRoomId(1L))
                .thenReturn(Optional.of(appointment));

        when(appointment.getStatus())
                .thenReturn("SCHEDULED");

        LocalDateTime futureTime =
                LocalDateTime.now(ZoneId.of("Asia/Seoul"))
                        .plusDays(1);

        when(appointment.getAppointmentDate())
                .thenReturn(futureTime.toLocalDate());

        when(appointment.getAppointmentTime())
                .thenReturn(futureTime.toLocalTime());

        int result = cleanupService.deleteExpiredRooms();

        assertThat(result).isZero();

        verify(roomRepository, never())
                .deleteById(anyLong());

        verify(roomRepository, never()).flush();
    }

    // 6. 약속이 취소되면 삭제하지 않음
    @Test
    void 취소된_약속은_삭제하지_않는다() {

        when(appointmentRepository.findExpiredRoomIds(
                any(LocalDateTime.class)
        )).thenReturn(List.of(1L));

        Room room = mock(Room.class);

        when(roomRepository.findByIdForUpdate(1L))
                .thenReturn(Optional.of(room));

        RoomAppointment appointment =
                mock(RoomAppointment.class);

        when(appointmentRepository.findByRoomId(1L))
                .thenReturn(Optional.of(appointment));

        when(appointment.getStatus())
                .thenReturn("CANCELLED");

        int result = cleanupService.deleteExpiredRooms();

        assertThat(result).isZero();

        verify(roomRepository, never())
                .deleteById(anyLong());
    }

    // 7. 다른 작업에서 이미 방을 삭제한 경우
    @Test
    void 이미_삭제된_방은_건너뛴다() {

        when(appointmentRepository.findExpiredRoomIds(
                any(LocalDateTime.class)
        )).thenReturn(List.of(1L));

        when(roomRepository.findByIdForUpdate(1L))
                .thenReturn(Optional.empty());

        int result = cleanupService.deleteExpiredRooms();

        assertThat(result).isZero();

        verify(appointmentRepository, never())
                .findByRoomId(anyLong());

        verify(roomRepository, never())
                .deleteById(anyLong());
    }
}
