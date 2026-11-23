
package com.syu.ccer.service;

import com.syu.ccer.entity.Appointment;
import com.syu.ccer.entity.AppointmentStatus;
import com.syu.ccer.repository.AppointmentRepository;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

@Service
public class AppointmentService {

    private final AppointmentRepository appointmentRepository;
    private final RoomService roomService;
    private final NotificationService notificationService;

    public AppointmentService(
            AppointmentRepository appointmentRepository,
            RoomService roomService,
            NotificationService notificationService) {
        this.appointmentRepository = appointmentRepository;
        this.roomService = roomService;
        this.notificationService = notificationService;
    }

    // 방장이 약속 일시 수정
    @Transactional
    public Appointment updateAppointment(
            Long roomId,
            UUID userId,
            OffsetDateTime appointmentAt) {

        roomService.validateHost(roomId, userId);

        Appointment appointment = findScheduledAppointment(roomId);
        appointment.updateAppointmentAt(appointmentAt);

        return appointment;
    }

    // 방장이 약속 취소
    @Transactional
    public void cancelAppointment(Long roomId, UUID userId) {

        roomService.validateHost(roomId, userId);

        Appointment appointment = findScheduledAppointment(roomId);
        appointment.cancel();
    }

    // 약속 시간이 지난 약속 자동 완료
    @Scheduled(fixedDelay = 60000)
    @Transactional
    public void completeExpiredAppointments() {

        OffsetDateTime now = OffsetDateTime.now();

        List<Appointment> expiredAppointments =
                appointmentRepository
                        .findByStatusAndAppointmentAtLessThanEqual(
                                AppointmentStatus.SCHEDULED,
                                now
                        );

        for (Appointment appointment : expiredAppointments) {

            // 약속 완료 처리
            appointment.complete();

            // 참여자들에게 알림 발송
            notificationService.notifyAppointmentCompleted(appointment);
        }
    }

    // 수정 및 취소 가능한 약속 조회
    private Appointment findScheduledAppointment(Long roomId) {

        Appointment appointment = appointmentRepository
                .findByRoomId(roomId)
                .orElseThrow(() ->
                        new IllegalArgumentException(
                                "등록된 약속이 없습니다."
                        ));

        if (appointment.getStatus() != AppointmentStatus.SCHEDULED) {
            throw new IllegalStateException(
                    "예정 상태의 약속만 수정하거나 취소할 수 있습니다."
            );
        }

        return appointment;
    }
}
