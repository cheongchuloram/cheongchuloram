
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
    // 방장이 최초 약속 일시 생성
    @Transactional
    public Appointment createAppointment(
            Long roomId,
            UUID userId,
            OffsetDateTime appointmentAt) {

        // 1. 방장 권한 확인
        roomService.validateHost(roomId, userId);

        // 2. 과거 시간 검증
        if (appointmentAt == null ||
                !appointmentAt.isAfter(OffsetDateTime.now())) {
            throw new IllegalArgumentException(
                    "약속 일시는 현재 시간 이후로 설정해야 합니다."
            );
        }

        // 3. 기존 약속 존재 여부 확인
        if (appointmentRepository.findByRoomId(roomId).isPresent()) {
            throw new IllegalStateException(
                    "이미 등록된 약속이 있습니다."
            );
        }

        // 4. 약속 생성 및 DB 저장
        Appointment appointment =
                new Appointment(roomId, appointmentAt);

        return appointmentRepository.save(appointment);
    }

    // 방 참여자의 약속 조회
    @Transactional(readOnly = true)
    public Appointment getAppointment(Long roomId, UUID userId) {

        // 해당 방의 참여자인지 검증
        roomService.validateMember(roomId, userId);

        // 방에 연결된 약속 조회
        return appointmentRepository.findByRoomId(roomId)
                .orElse(null);
    }

    // 방장이 약속 일시 수정
    @Transactional
    public Appointment updateAppointment(
            Long roomId,
            UUID userId,
            OffsetDateTime appointmentAt) {

        roomService.validateHost(roomId, userId);

// 현재 시간보다 이전이거나 같은 시간은 선택 불가
        if (appointmentAt == null ||
                !appointmentAt.isAfter(OffsetDateTime.now())) {
            throw new IllegalArgumentException(
                    "약속 일시는 현재 시간 이후로 설정해야 합니다."
            );
        }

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
    //@Scheduled(fixedDelay = 60000)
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
