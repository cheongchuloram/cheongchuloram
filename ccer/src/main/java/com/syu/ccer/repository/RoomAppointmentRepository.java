
package com.syu.ccer.repository;

import com.syu.ccer.entity.RoomAppointment;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface RoomAppointmentRepository
        extends JpaRepository<RoomAppointment, Long> {

    // 방 ID로 약속 조회
    Optional<RoomAppointment> findByRoomId(Long roomId);

    // 해당 방에 약속이 존재하는지 확인
    boolean existsByRoomId(Long roomId);

    // 방 ID로 약속 삭제
    void deleteByRoomId(Long roomId);
}
