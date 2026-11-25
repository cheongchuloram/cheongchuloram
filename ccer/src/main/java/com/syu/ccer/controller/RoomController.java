package com.syu.ccer.controller;

import com.syu.ccer.service.RoomService;
import com.syu.ccer.service.SupabaseTokenService;

import org.springframework.web.bind.annotation.*;

import java.util.Map;
import java.util.UUID;
import java.util.List;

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
    public Map<String, Object> createRoom(
            @RequestHeader("Authorization") String authorization) {

        UUID userId = tokenService.getUserId(authorization);
        String code = roomService.createRoom(userId);

// 생성된 방의 ID 조회
        var room = roomService.findRoom(code);

        return Map.of(
                "roomId", room.getId(),
                "roomCode", code
        );
    }
    @GetMapping("/my")
    public List<Map<String, Object>> getMyRooms(
            @RequestHeader("Authorization") String authorization
    ) {
        UUID userId = tokenService.getUserId(authorization);

        return roomService.getMyRooms(userId);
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
    // 현재 로그인한 사용자의 방 나가기
    @DeleteMapping("/{roomId}/members/me")
    public Map<String, Object> leaveRoom(
            @PathVariable Long roomId,
            @RequestHeader("Authorization") String authorization) {

        UUID userId = tokenService.getUserId(authorization);

        roomService.leaveRoom(roomId, userId);

        return Map.of(
                "left", true,
                "roomId", roomId
        );
    }
}
