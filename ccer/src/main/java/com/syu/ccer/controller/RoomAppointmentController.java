package com.syu.ccer.controller;

import com.syu.ccer.entity.RoomAppointment;
import com.syu.ccer.service.RoomAppointmentService;
import com.syu.ccer.service.SupabaseTokenService;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.UUID;

@RestController
@RequestMapping("/api/v2/rooms/{roomCode}/appointment")
public class RoomAppointmentController {

    private final RoomAppointmentService appointmentService;
    private final SupabaseTokenService tokenService;

    public RoomAppointmentController(
            RoomAppointmentService appointmentService,
            SupabaseTokenService tokenService
    ) {
        this.appointmentService = appointmentService;
        this.tokenService = tokenService;
    }

    // 약속 생성 요청 DTO
    public record AppointmentRequest(
            LocalDate appointmentDate,
            LocalTime appointmentTime,
            String placeName,
            String address,
            Double latitude,
            Double longitude
    ) {}

    // 1. 약속 생성
    @PostMapping
    public ResponseEntity<RoomAppointment> create(
            @PathVariable String roomCode,
            @RequestHeader(
                    value = "Authorization",
                    required = false
            ) String authorization,
            @RequestBody AppointmentRequest request
    ) {

        UUID userId = tokenService.getUserId(authorization);

        RoomAppointment result = appointmentService.create(
                roomCode,
                userId,
                request.appointmentDate(),
                request.appointmentTime(),
                request.placeName(),
                request.address(),
                request.latitude(),
                request.longitude()
        );

        return ResponseEntity.ok(result);
    }

    // 2. 약속 조회
    @GetMapping
    public ResponseEntity<RoomAppointment> find(
            @PathVariable String roomCode,
            @RequestHeader(
                    value = "Authorization",
                    required = false
            ) String authorization
    ) {

        UUID userId = tokenService.getUserId(authorization);

        return ResponseEntity.ok(
                appointmentService.find(roomCode, userId)
        );
    }

    // 3. 약속 수정
    @PutMapping
    public ResponseEntity<RoomAppointment> update(
            @PathVariable String roomCode,
            @RequestHeader(
                    value = "Authorization",
                    required = false
            ) String authorization,
            @RequestBody AppointmentRequest request
    ) {

        UUID userId = tokenService.getUserId(authorization);

        RoomAppointment result = appointmentService.update(
                roomCode,
                userId,
                request.appointmentDate(),
                request.appointmentTime(),
                request.placeName(),
                request.address(),
                request.latitude(),
                request.longitude()
        );

        return ResponseEntity.ok(result);
    }

    // 4. 약속 취소
    @DeleteMapping
    public ResponseEntity<RoomAppointment> cancel(
            @PathVariable String roomCode,
            @RequestHeader(
                    value = "Authorization",
                    required = false
            ) String authorization
    ) {

        UUID userId = tokenService.getUserId(authorization);

        return ResponseEntity.ok(
                appointmentService.cancel(roomCode, userId)
        );
    }

    // 5. 약속 완료
    @PatchMapping("/complete")
    public ResponseEntity<RoomAppointment> complete(
            @PathVariable String roomCode,
            @RequestHeader(
                    value = "Authorization",
                    required = false
            ) String authorization
    ) {

        UUID userId = tokenService.getUserId(authorization);

        return ResponseEntity.ok(
                appointmentService.complete(roomCode, userId)
        );
    }
}
