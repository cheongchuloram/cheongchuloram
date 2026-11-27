package com.syu.ccer.controller;

import com.syu.ccer.service.RoomJoinService;
import com.syu.ccer.service.RoomService;
import com.syu.ccer.service.SupabaseTokenService;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import com.syu.ccer.service.RoomMembersService;

@RestController
@RequestMapping("/api/rooms")
public class RoomController {

    private final RoomJoinService roomJoinService;
    private final RoomService roomService;
    private final SupabaseTokenService tokenService;
    private final RoomMembersService roomMembersService;

    public RoomController(
            RoomJoinService roomJoinService,
            RoomService roomService,
            SupabaseTokenService tokenService,
            RoomMembersService roomMembersService
    ) {
        this.roomJoinService = roomJoinService;
        this.roomService = roomService;
        this.tokenService = tokenService;
        this.roomMembersService = roomMembersService;
    }

    // 방 생성 요청 DTO
    public record CreateRoomRequest(String title) {
    }

    // 1. 방 생성
    @PostMapping
    public ResponseEntity<Map<String, Object>> createRoom(
            @RequestHeader("Authorization") String authorization,
            @RequestBody(required = false) CreateRoomRequest request
    ) {
        UUID userId = tokenService.getUserId(authorization);

        String title = request != null ? request.title() : null;

        if (title != null && title.trim().length() > 100) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "방 이름은 100자 이하로 입력해주세요."
            );
        }

        String roomCode = roomService.createRoom(userId, title);
        var room = roomService.findRoom(roomCode);

        return ResponseEntity.status(HttpStatus.CREATED).body(
                Map.of(
                        "roomId", room.getId(),
                        "roomCode", roomCode,
                        "hostUserId", userId,
                        "title", room.getTitle() != null
                                && !room.getTitle().isBlank()
                                ? room.getTitle()
                                : "모임방 #" + room.getId()
                )
        );
    }

    // 2. 내가 참여 중인 방 목록 조회
    @GetMapping("/my")
    public List<Map<String, Object>> getMyRooms(
            @RequestHeader("Authorization") String authorization
    ) {
        UUID userId = tokenService.getUserId(authorization);

        return roomService.getMyRooms(userId);
    } // 3. 특정 모임방의 실제 참여자 및 출발지 조회
    @GetMapping("/{roomId}/members")
    public List<RoomMembersService.MemberResponse> getRoomMembers(
            @PathVariable Long roomId,
            @RequestHeader("Authorization") String authorization
    ) {
        UUID userId = tokenService.getUserId(authorization);

        return roomMembersService.getMembers(roomId, userId);
    }

    // 3. 방 코드로 방 조회
    @GetMapping("/{roomCode}")
    public Map<String, Object> findRoom(
            @PathVariable String roomCode
    ) {
        var room = roomService.findRoom(roomCode);

        return Map.of(
                "roomId", room.getId(),
                "roomCode", room.getRoomCode(),
                "title", room.getTitle() != null
                        && !room.getTitle().isBlank()
                        ? room.getTitle()
                        : "모임방 #" + room.getId()
        );
    }

    // 4. 기존 프론트엔드용 방 나가기
    @DeleteMapping("/{roomId}/members/me")
    public Map<String, Object> leaveRoomById(
            @PathVariable Long roomId,
            @RequestHeader("Authorization") String authorization
    ) {
        UUID userId = tokenService.getUserId(authorization);

        roomService.leaveRoom(roomId, userId);

        return Map.of(
                "left", true,
                "roomId", roomId
        );
    }

    // 5. 방 코드 기반 방 나가기 및 방장 위임
    @DeleteMapping("/{roomCode}/leave")
    public ResponseEntity<Map<String, Object>> leaveRoomByCode(
            @PathVariable String roomCode,
            @RequestHeader("Authorization") String authorization
    ) {
        UUID userId = tokenService.getUserId(authorization);

        RoomJoinService.LeaveResult result =
                roomJoinService.leaveRoom(roomCode, userId);

        Map<String, Object> response = new HashMap<>();

        response.put("left", result.left());
        response.put("hostTransferred", result.hostTransferred());
        response.put("hostUserId", result.currentHostUserId());
        response.put("hostCleared", result.hostCleared());

        return ResponseEntity.ok(response);
    }
}