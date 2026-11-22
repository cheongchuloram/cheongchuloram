package com.syu.ccer.service;

import com.syu.ccer.entity.Room;
import com.syu.ccer.repository.RoomDepartureRepository;
import com.syu.ccer.repository.RoomMemberRepository;
import com.syu.ccer.repository.RoomRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.UUID;

@Service
public class RoomLeaveService {

    private final RoomRepository roomRepository;
    private final RoomMemberRepository memberRepository;
    private final RoomDepartureRepository departureRepository;

    public RoomLeaveService(
            RoomRepository roomRepository,
            RoomMemberRepository memberRepository,
            RoomDepartureRepository departureRepository
    ) {
        this.roomRepository = roomRepository;
        this.memberRepository = memberRepository;
        this.departureRepository = departureRepository;
    }

    @Transactional
    public void leaveRoom(String roomCode, UUID userId) {
        if (userId == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "인증 정보가 유효하지 않습니다.");
        }

        if (roomCode == null || !roomCode.matches("[0-9]{6}")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "방 코드는 6자리 숫자여야 합니다.");
        }

        Room room = roomRepository.findByRoomCode(roomCode)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "존재하지 않는 방입니다."));

        Long roomId = room.getId();

        if (!memberRepository.existsByRoomIdAndUserId(roomId, userId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "방 참여자가 아닙니다.");
        }

        // 방장이 나가면 다음으로 먼저 참여한 멤버가 자동으로 방장이 된다
        departureRepository.deleteByRoomIdAndUserId(roomId, userId);
        memberRepository.deleteByRoomIdAndUserId(roomId, userId);
    }
}