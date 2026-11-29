package com.syu.ccer.service;

import com.syu.ccer.repository.RoomAppointmentRepository;
import com.syu.ccer.repository.RoomRepository;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.time.LocalDateTime;
import java.util.List;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class ExpiredRoomCleanupServiceTest {

    private RoomAppointmentRepository appointmentRepository;
    private RoomRepository roomRepository;
    private ExpiredRoomCleanupService cleanupService;

    @BeforeEach
    void setUp() {
        appointmentRepository = mock(RoomAppointmentRepository.class);
        roomRepository = mock(RoomRepository.class);

        cleanupService = new ExpiredRoomCleanupService(
                appointmentRepository,
                roomRepository
        );
    }

    @Test
    void 만료된_방이_없으면_삭제하지_않는다() {
        when(appointmentRepository.findExpiredRoomIdsForUpdate(
                any(LocalDateTime.class)
        )).thenReturn(List.of());

        int result = cleanupService.deleteExpiredRooms();

        assertThat(result).isZero();
        verify(roomRepository, never()).deleteById(anyLong());
    }

    @Test
    void 만료된_방_하나를_삭제한다() {
        when(appointmentRepository.findExpiredRoomIdsForUpdate(
                any(LocalDateTime.class)
        )).thenReturn(List.of(1L));

        int result = cleanupService.deleteExpiredRooms();

        assertThat(result).isEqualTo(1);
        verify(roomRepository, times(1)).deleteById(1L);
    }

    @Test
    void 만료된_방_여러개를_삭제한다() {
        when(appointmentRepository.findExpiredRoomIdsForUpdate(
                any(LocalDateTime.class)
        )).thenReturn(List.of(1L, 2L, 3L));

        int result = cleanupService.deleteExpiredRooms();

        assertThat(result).isEqualTo(3);

        verify(roomRepository).deleteById(1L);
        verify(roomRepository).deleteById(2L);
        verify(roomRepository).deleteById(3L);
    }

    @Test
    void 삭제_중_오류가_발생하면_예외를_전파한다() {
        when(appointmentRepository.findExpiredRoomIdsForUpdate(
                any(LocalDateTime.class)
        )).thenReturn(List.of(1L));

        doThrow(new RuntimeException("삭제 실패"))
                .when(roomRepository).deleteById(1L);

        assertThatThrownBy(() -> cleanupService.deleteExpiredRooms())
                .isInstanceOf(RuntimeException.class)
                .hasMessage("삭제 실패");
    }
}