
package com.syu.ccer.repository;

import com.syu.ccer.entity.RoomAppointment;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.List;

public interface RoomAppointmentRepository
        extends JpaRepository<RoomAppointment, Long> {

    // 방 ID로 약속 조회
    Optional<RoomAppointment> findByRoomId(Long roomId);

    // 해당 방에 약속이 존재하는지 확인
    boolean existsByRoomId(Long roomId);

    // 방 ID로 약속 삭제
    void deleteByRoomId(Long roomId);
    // 약속 시간이 2시간 이상 지난 방 조회
// 여러 서버에서 동시에 실행해도 중복 처리하지 않도록 잠금
    @Query(value = """
        SELECT a.room_id
        FROM public.room_appointments a
        WHERE (a.appointment_date + a.appointment_time) <= :cutoff
        ORDER BY a.room_id
        FOR UPDATE SKIP LOCKED
        """, nativeQuery = true)
    List<Long> findExpiredRoomIdsForUpdate(
            @Param("cutoff") LocalDateTime cutoff
    );

    // 특정 방의 약속 삭제
    @Modifying(
            clearAutomatically = true,
            flushAutomatically = true
    )
    @Query("""
        DELETE FROM RoomAppointment a
        WHERE a.roomId = :roomId
        """)
    int deleteAllByRoomId(
            @Param("roomId") Long roomId
    );
}
