package com.syu.ccer.controller;

import com.syu.ccer.dto.MyRoomResponse;
import com.syu.ccer.service.MyRoomService;
import com.syu.ccer.service.SupabaseTokenService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/rooms")
public class MyRoomController {

    private final MyRoomService myRoomService;
    private final SupabaseTokenService tokenService;

    public MyRoomController(
            MyRoomService myRoomService,
            SupabaseTokenService tokenService
    ) {
        this.myRoomService = myRoomService;
        this.tokenService = tokenService;
    }

    @GetMapping("/my")
    public List<MyRoomResponse> getMyRooms(
            @RequestHeader(value = "Authorization", required = false) String authorization
    ) {
        UUID userId = tokenService.getUserId(authorization);
        return myRoomService.getMyRooms(userId);
    }
}