
package com.syu.ccer.repository;

import com.syu.ccer.entity.Appointment;
import com.syu.ccer.entity.AppointmentStatus;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;

public interface AppointmentRepository
        extends JpaRepository<Appointment, Long> {

    // 방에 연결된 약속 조회
    Optional<Appointment> findByRoomId(Long roomId);

    // 특정 상태의 약속 조회
    List<Appointment> findByStatus(AppointmentStatus status);

    // 약속 시간이 지난 예정 약속 조회
    List<Appointment> findByStatusAndAppointmentAtLessThanEqual(
            AppointmentStatus status,
            OffsetDateTime now
    );
}
