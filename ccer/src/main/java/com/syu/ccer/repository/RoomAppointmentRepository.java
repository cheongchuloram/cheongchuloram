package com.syu.ccer.repository;

import com.syu.ccer.entity.RoomAppointment;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface RoomAppointmentRepository
        extends JpaRepository<RoomAppointment, Long> {

    // 방 ID로 약속 조회
    Optional<RoomAppointment> findByRoomId(Long roomId);

    // 해당 방에 약속이 존재하는지 확인
    boolean existsByRoomId(Long roomId);

    // 방 ID로 약속 삭제
    void deleteByRoomId(Long roomId);

    // 약속 시간이 2시간 이상 지난 SCHEDULED 방 조회
    @Query(value = """
        SELECT a.room_id
        FROM public.room_appointments a
        WHERE a.status = 'SCHEDULED'
          AND (a.appointment_date + a.appointment_time) <= :cutoff
        ORDER BY a.room_id
        FOR UPDATE OF a SKIP LOCKED
        """, nativeQuery = true)
    List<Long> findExpiredRoomIdsForUpdate(
            @Param("cutoff") LocalDateTime cutoff
    );
}
