
package com.syu.ccer.controller;

import com.syu.ccer.service.RoomJoinService;
import com.syu.ccer.service.SupabaseTokenService;

import org.springframework.web.bind.annotation.*;

import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/rooms")
public class RoomJoinController {

    private final RoomJoinService roomJoinService;
    private final SupabaseTokenService tokenService;

    public RoomJoinController(
            RoomJoinService roomJoinService,
            SupabaseTokenService tokenService) {

        this.roomJoinService = roomJoinService;
        this.tokenService = tokenService;
    }

    @PostMapping("/{roomCode}/join")
    public Map<String, Object> joinRoom(
            @PathVariable String roomCode,
            @RequestHeader(
                    value = "Authorization",
                    required = false
            ) String authorization) {

        System.out.println("=== 방 참여 요청 ===");

        System.out.println(
                "Authorization 헤더 존재: "
                        + (authorization != null)
        );

        UUID userId = tokenService.getUserId(authorization);

        System.out.println("Supabase 사용자 인증 성공");

        RoomJoinService.JoinResult result =
                roomJoinService.joinRoom(roomCode, userId);

        System.out.println("방 참여 처리 성공");

        return Map.of(
                "roomId", result.roomId(),
                "roomCode", result.roomCode(),
                "joined", true,
                "newlyJoined", result.newlyJoined()
        );
    }
}
