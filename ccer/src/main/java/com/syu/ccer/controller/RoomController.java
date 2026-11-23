package com.syu.ccer.controller;

import com.syu.ccer.service.RoomService;
import com.syu.ccer.service.SupabaseTokenService;

import org.springframework.web.bind.annotation.*;

import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/rooms")
public class RoomController {

    private final RoomService roomService;
    private final SupabaseTokenService tokenService;

    public RoomController(
            RoomService roomService,
            SupabaseTokenService tokenService) {

        this.roomService = roomService;
        this.tokenService = tokenService;
    }

    // 새로운 방 생성
    @PostMapping
    public Map<String, String> createRoom(
            @RequestHeader("Authorization") String authorization) {

        UUID userId = tokenService.getUserId(authorization);
        String code = roomService.createRoom(userId);

        return Map.of("roomCode", code);
    }

    // 6자리 코드로 기존 방 조회
    @GetMapping("/{roomCode}")
    public Map<String, Object> findRoom(
            @PathVariable String roomCode) {

        var room = roomService.findRoom(roomCode);

        return Map.of(
                "roomId", room.getId(),
                "roomCode", room.getRoomCode()
        );
    }
}
