
package com.syu.ccer.service;

import com.syu.ccer.entity.Room;
import com.syu.ccer.repository.RoomMemberRepository;
import com.syu.ccer.repository.RoomRepository;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.UUID;

@Service
public class RoomJoinService {

    private final RoomRepository roomRepository;
    private final RoomMemberRepository memberRepository;

    public RoomJoinService(
            RoomRepository roomRepository,
            RoomMemberRepository memberRepository) {

        this.roomRepository = roomRepository;
        this.memberRepository = memberRepository;
    }

    @Transactional
    public JoinResult joinRoom(String roomCode, UUID userId) {

        if (roomCode == null ||
                !roomCode.matches("[0-9]{6}")) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "방 코드는 6자리 숫자여야 합니다."
            );
        }

        Room room = roomRepository.findByRoomCode(roomCode)
                .orElseThrow(() ->
                        new ResponseStatusException(
                                HttpStatus.NOT_FOUND,
                                "존재하지 않는 방입니다."
                        ));

        int inserted = memberRepository.insertIfAbsent(
                room.getId(), userId
        );

        return new JoinResult(
                room.getId(),
                room.getRoomCode(),
                inserted == 1
        );
    }

    public record JoinResult(
            Long roomId,
            String roomCode,
            boolean newlyJoined
    ) {}
}
