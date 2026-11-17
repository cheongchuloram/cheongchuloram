
package com.syu.ccer.controller;

import com.syu.ccer.dto.RoomDepartureRequest;
import com.syu.ccer.dto.RoomDepartureResponse;
import com.syu.ccer.service.RoomDepartureService;
import com.syu.ccer.service.SupabaseTokenService;

import jakarta.validation.Valid;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/rooms/{roomCode}/departures")
public class RoomDepartureController {

    private final RoomDepartureService departureService;
    private final SupabaseTokenService tokenService;

    public RoomDepartureController(
            RoomDepartureService departureService,
            SupabaseTokenService tokenService
    ) {
        this.departureService = departureService;
        this.tokenService = tokenService;
    }

    // 1. 내 출발 위치 저장 또는 수정
    @PutMapping("/me")
    public RoomDepartureResponse saveOrUpdate(
            @PathVariable String roomCode,
            @RequestHeader(
                    value = "Authorization",
                    required = false
            ) String authorization,
            @Valid @RequestBody RoomDepartureRequest request
    ) {
        UUID userId = tokenService.getUserId(authorization);

        return departureService.saveOrUpdate(
                roomCode,
                userId,
                request
        );
    }

    // 2. 방에 등록된 모든 출발 위치 조회
    @GetMapping
    public List<RoomDepartureResponse> findAll(
            @PathVariable String roomCode,
            @RequestHeader(
                    value = "Authorization",
                    required = false
            ) String authorization
    ) {
        UUID userId = tokenService.getUserId(authorization);

        return departureService.findAll(roomCode, userId);
    }

    // 3. 내 출발 위치 조회
    @GetMapping("/me")
    public RoomDepartureResponse findMine(
            @PathVariable String roomCode,
            @RequestHeader(
                    value = "Authorization",
                    required = false
            ) String authorization
    ) {
        UUID userId = tokenService.getUserId(authorization);

        return departureService.findMine(roomCode, userId);
    }

    // 4. 내 출발 위치 삭제
    @DeleteMapping("/me")
    public ResponseEntity<Void> delete(
            @PathVariable String roomCode,
            @RequestHeader(
                    value = "Authorization",
                    required = false
            ) String authorization
    ) {
        UUID userId = tokenService.getUserId(authorization);

        departureService.delete(roomCode, userId);

        return ResponseEntity.noContent().build();
    }
}
