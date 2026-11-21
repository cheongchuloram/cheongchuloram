package com.syu.ccer.controller;

import com.syu.ccer.service.RoomLeaveService;
import com.syu.ccer.service.SupabaseTokenService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
@RequestMapping("/api/rooms")
public class RoomLeaveController {

    private final RoomLeaveService roomLeaveService;
    private final SupabaseTokenService tokenService;

    public RoomLeaveController(
            RoomLeaveService roomLeaveService,
            SupabaseTokenService tokenService
    ) {
        this.roomLeaveService = roomLeaveService;
        this.tokenService = tokenService;
    }

    @DeleteMapping("/{roomCode}/leave")
    public ResponseEntity<Void> leaveRoom(
            @PathVariable String roomCode,
            @RequestHeader(value = "Authorization", required = false) String authorization
    ) {
        UUID userId = tokenService.getUserId(authorization);
        roomLeaveService.leaveRoom(roomCode, userId);
        return ResponseEntity.noContent().build();
    }
}