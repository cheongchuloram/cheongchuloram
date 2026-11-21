package com.syu.ccer.controller;

import com.syu.ccer.dto.RoomMemberResponse;
import com.syu.ccer.service.RoomMemberService;
import com.syu.ccer.service.SupabaseTokenService;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/rooms")
public class RoomMemberController {

    private final RoomMemberService roomMemberService;
    private final SupabaseTokenService tokenService;

    public RoomMemberController(
            RoomMemberService roomMemberService,
            SupabaseTokenService tokenService
    ) {
        this.roomMemberService = roomMemberService;
        this.tokenService = tokenService;
    }

    @GetMapping("/{roomCode}/members")
    public List<RoomMemberResponse> getMembers(
            @PathVariable String roomCode,
            @RequestHeader(value = "Authorization", required = false) String authorization
    ) {
        UUID userId = tokenService.getUserId(authorization);
        return roomMemberService.getMembers(roomCode, userId);
    }
}