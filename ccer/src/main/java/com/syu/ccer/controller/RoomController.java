package com.syu.ccer.controller;

import com.syu.ccer.entity.Room;
import com.syu.ccer.service.RoomService;
import com.syu.ccer.service.SupabaseTokenService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/rooms")
public class RoomController {

    private final RoomService roomService;
    private final SupabaseTokenService tokenService;

    public RoomController(RoomService roomService, SupabaseTokenService tokenService) {
        this.roomService = roomService;
        this.tokenService = tokenService;
    }

    @PostMapping
    public ResponseEntity<Map<String, Object>> createRoom(
            @RequestHeader(value = "Authorization", required = false) String authorization
    ) {
        UUID userId = tokenService.getUserId(authorization);
        Room room = roomService.createRoom(userId);

        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of(
                "roomId", room.getId(),
                "roomCode", room.getRoomCode()
        ));
    }

    @GetMapping("/{roomCode}")
    public Map<String, Object> findRoom(@PathVariable String roomCode) {
        Room room = roomService.findRoom(roomCode);

        return Map.of(
                "roomId", room.getId(),
                "roomCode", room.getRoomCode()
        );
    }
}