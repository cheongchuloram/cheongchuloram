package com.syu.ccer.service;

import com.syu.ccer.entity.Room;
import com.syu.ccer.repository.RoomMemberRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.UUID;

@Service
public class RoomLeaveService {

    private final RoomService roomService;
    private final RoomMemberRepository memberRepository;

    public RoomLeaveService(
            RoomService roomService,
            RoomMemberRepository memberRepository
    ) {
        this.roomService = roomService;
        this.memberRepository = memberRepository;
    }

    @Transactional
    public void leaveRoom(String roomCode, UUID userId) {
        if (roomCode == null || !roomCode.matches("[0-9]{6}")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "방 코드는 6자리 숫자여야 합니다.");
        }

        Room room;
        try {
            room = roomService.findRoom(roomCode);
        } catch (IllegalArgumentException e) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "존재하지 않는 방입니다.");
        }

        memberRepository.deleteByRoomIdAndUserId(room.getId(), userId);
    }
}