package com.syu.ccer.controller;

import com.syu.ccer.service.RoomJoinService;
import com.syu.ccer.service.RoomService;
import com.syu.ccer.service.SupabaseTokenService;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.HashMap;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/rooms")
public class RoomController {

    private final RoomJoinService roomJoinService;
    private final RoomService roomService;
    private final SupabaseTokenService tokenService;

    public RoomController(
            RoomJoinService roomJoinService,
            RoomService roomService,
            SupabaseTokenService tokenService
    ) {
        this.roomJoinService = roomJoinService;
        this.roomService = roomService;
        this.tokenService = tokenService;
    }

    // 1. 방 생성
    @PostMapping
    public ResponseEntity<Map<String, Object>> createRoom(
            @RequestHeader(
                    value = "Authorization",
                    required = false
            ) String authorization
    ) {

        UUID userId = tokenService.getUserId(authorization);

        String roomCode = roomService.createRoom(userId);

        return ResponseEntity.status(HttpStatus.CREATED).body(
                Map.of(
                        "roomCode", roomCode,
                        "hostUserId", userId
                )
        );
    }

    // 2. 방 참여

    // 3. 방 나가기 및 방장 위임
    @DeleteMapping("/{roomCode}/leave")
    public ResponseEntity<Map<String, Object>> leaveRoom(
            @PathVariable String roomCode,
            @RequestHeader(
                    value = "Authorization",
                    required = false
            ) String authorization
    ) {

        UUID userId = tokenService.getUserId(authorization);

        RoomJoinService.LeaveResult result =
                roomJoinService.leaveRoom(roomCode, userId);

        Map<String, Object> response = new HashMap<>();

        response.put("left", result.left());
        response.put(
                "hostTransferred",
                result.hostTransferred()
        );
        response.put(
                "hostUserId",
                result.currentHostUserId()
        );
        response.put(
                "hostCleared",
                result.hostCleared()
        );

        return ResponseEntity.ok(response);
    }
}