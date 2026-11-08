
package com.syu.ccer.controller;

import com.syu.ccer.service.RoomService;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/rooms")
public class RoomController {

    private final RoomService roomService;

    public RoomController(RoomService roomService) {
        this.roomService = roomService;
    }

    // 새로운 방 생성
    @PostMapping
    public Map<String, String> createRoom() {
        String code = roomService.createRoom();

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
