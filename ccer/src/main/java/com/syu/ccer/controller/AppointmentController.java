package com.syu.ccer.controller;

import com.syu.ccer.dto.AppointmentResponse;
import com.syu.ccer.dto.CreateAppointmentRequest;
import com.syu.ccer.service.AppointmentService;
import com.syu.ccer.service.SupabaseTokenService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/rooms/{roomCode}/appointments")
public class AppointmentController {

    private final AppointmentService appointmentService;
    private final SupabaseTokenService tokenService;

    public AppointmentController(
            AppointmentService appointmentService,
            SupabaseTokenService tokenService
    ) {
        this.appointmentService = appointmentService;
        this.tokenService = tokenService;
    }

    @PostMapping
    public ResponseEntity<AppointmentResponse> createAppointment(
            @PathVariable String roomCode,
            @RequestHeader(value = "Authorization", required = false) String authorization,
            @RequestBody CreateAppointmentRequest request
    ) {
        UUID userId = tokenService.getUserId(authorization);
        AppointmentResponse created = appointmentService.createAppointment(roomCode, userId, request);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @GetMapping
    public ResponseEntity<List<AppointmentResponse>> getAppointments(
            @PathVariable String roomCode,
            @RequestHeader(value = "Authorization", required = false) String authorization
    ) {
        UUID userId = tokenService.getUserId(authorization);
        return ResponseEntity.ok(appointmentService.getAppointments(roomCode, userId));
    }
}