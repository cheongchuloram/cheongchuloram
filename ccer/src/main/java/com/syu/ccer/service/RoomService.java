package com.syu.ccer.service;

import com.syu.ccer.entity.Room;
import com.syu.ccer.repository.RoomMemberRepository;
import com.syu.ccer.repository.RoomRepository;
import com.syu.ccer.util.RoomCodeGenerator;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.UUID;

@Service
public class RoomService {

    private final RoomRepository roomRepository;
    private final RoomMemberRepository memberRepository;

    public RoomService(
            RoomRepository roomRepository,
            RoomMemberRepository memberRepository
    ) {
        this.roomRepository = roomRepository;
        this.memberRepository = memberRepository;
    }

    @Transactional
    public Room createRoom(UUID userId) {
        if (userId == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "로그인이 필요합니다.");
        }

        String roomCode;
        do {
            roomCode = RoomCodeGenerator.generate();
        } while (roomRepository.existsByRoomCode(roomCode));

        Room saved = roomRepository.saveAndFlush(new Room(roomCode));

        // 방을 만든 사람은 첫 멤버(= 방장)가 된다
        memberRepository.insertIfAbsent(saved.getId(), userId);

        return saved;
    }

    @Transactional(readOnly = true)
    public Room findRoom(String roomCode) {
        if (roomCode == null || !roomCode.matches("[0-9]{6}")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "방 코드는 6자리 숫자여야 합니다.");
        }

        return roomRepository.findByRoomCode(roomCode)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "존재하지 않는 방입니다."));
    }
}