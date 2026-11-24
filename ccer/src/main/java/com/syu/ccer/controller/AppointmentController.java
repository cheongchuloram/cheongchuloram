package com.syu.ccer.controller;

import com.syu.ccer.entity.Appointment;
import com.syu.ccer.service.AppointmentService;
import com.syu.ccer.service.SupabaseTokenService;

import org.springframework.web.bind.annotation.*;

import java.time.OffsetDateTime;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/rooms/{roomId}/appointment")
public class AppointmentController {

    private final AppointmentService appointmentService;
    private final SupabaseTokenService tokenService;

    public AppointmentController(
            AppointmentService appointmentService,
            SupabaseTokenService tokenService) {
        this.appointmentService = appointmentService;
        this.tokenService = tokenService;
    }

    // 방 참여자 약속 조회
    @GetMapping
    public Map<String, Object> getAppointment(
            @PathVariable Long roomId,
            @RequestHeader("Authorization") String authorization) {

        UUID userId = tokenService.getUserId(authorization);

        Appointment appointment =
                appointmentService.getAppointment(roomId, userId);

        // 아직 약속이 설정되지 않은 경우
        if (appointment == null) {
            return Map.of(
                    "hasAppointment", false
            );
        }

        return Map.of(
                "hasAppointment", true,
                "appointmentAt", appointment.getAppointmentAt(),
                "status", appointment.getStatus()
        );
    }

    // 방장 약속 최초 생성
    @PostMapping
    public Map<String, Object> createAppointment(
            @PathVariable Long roomId,
            @RequestHeader("Authorization") String authorization,
            @RequestBody Map<String, String> request) {

        UUID userId = tokenService.getUserId(authorization);

        String dateTime = request.get("appointmentAt");

        if (dateTime == null || dateTime.isBlank()) {
            throw new IllegalArgumentException(
                    "약속 일시를 입력해 주세요."
            );
        }

        OffsetDateTime appointmentAt =
                OffsetDateTime.parse(dateTime);

        Appointment appointment =
                appointmentService.createAppointment(
                        roomId,
                        userId,
                        appointmentAt
                );

        return Map.of(
                "message", "약속이 생성되었습니다.",
                "appointmentAt", appointment.getAppointmentAt(),
                "status", appointment.getStatus()
        );
    }

    // 방장 약속 일시 수정
    @PutMapping
    public Map<String, Object> updateAppointment(
            @PathVariable Long roomId,
            @RequestHeader("Authorization") String authorization,
            @RequestBody Map<String, String> request) {

        UUID userId = tokenService.getUserId(authorization);

        OffsetDateTime appointmentAt =
                OffsetDateTime.parse(request.get("appointmentAt"));

        Appointment appointment =
                appointmentService.updateAppointment(
                        roomId,
                        userId,
                        appointmentAt
                );

        return Map.of(
                "message", "약속 일시가 수정되었습니다.",
                "appointmentAt", appointment.getAppointmentAt(),
                "status", appointment.getStatus()
        );
    }

    // 방장 약속 취소
    @DeleteMapping
    public Map<String, String> cancelAppointment(
            @PathVariable Long roomId,
            @RequestHeader("Authorization") String authorization) {

        UUID userId = tokenService.getUserId(authorization);

        appointmentService.cancelAppointment(roomId, userId);

        return Map.of(
                "message", "약속이 취소되었습니다."
        );
    }
}
