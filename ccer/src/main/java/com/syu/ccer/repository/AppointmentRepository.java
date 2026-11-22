package com.syu.ccer.repository;

import com.syu.ccer.entity.Appointment;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface AppointmentRepository extends JpaRepository<Appointment, Long> {

    List<Appointment> findByRoomIdOrderByScheduledAtAsc(Long roomId);

    // 빈 방 정리: 방의 모든 약속 삭제
    void deleteByRoomId(Long roomId);
}