package com.syu.ccer.service;

import com.syu.ccer.entity.Room;
import com.syu.ccer.repository.RoomMemberRepository;
import com.syu.ccer.repository.RoomRepository;
import com.syu.ccer.util.RoomCodeGenerator;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.UUID;

@Service
public class RoomService {

    private final RoomRepository roomRepository;
    private final RoomMemberRepository memberRepository;
    private final TransactionTemplate transactionTemplate;

    public RoomService(
            RoomRepository roomRepository,
            RoomMemberRepository memberRepository,
            TransactionTemplate transactionTemplate
    ) {
        this.roomRepository = roomRepository;
        this.memberRepository = memberRepository;
        this.transactionTemplate = transactionTemplate;
    }

    // 방 생성 및 최초 방장 지정
    public String createRoom(UUID hostUserId) {

        if (hostUserId == null) {
            throw new IllegalArgumentException(
                    "방장 사용자 정보가 없습니다."
            );
        }

        for (int i = 0; i < 10; i++) {

            String code = RoomCodeGenerator.generate();

            try {
                transactionTemplate.executeWithoutResult(status -> {

                    Room room = new Room(code);

                    // 최초 생성자를 방장으로 지정
                    room.setHostUserId(hostUserId);

                    Room savedRoom =
                            roomRepository.saveAndFlush(room);

                    // 방 생성자를 참여자로 자동 등록
                    int inserted = memberRepository.insertIfAbsent(
                            savedRoom.getId(),
                            hostUserId
                    );

                    if (inserted != 1) {
                        throw new IllegalStateException(
                                "최초 방장 참여 등록에 실패했습니다."
                        );
                    }
                });

                return code;

            } catch (DataIntegrityViolationException e) {

                if (roomRepository.existsByRoomCode(code)) {
                    continue;
                }

                throw e;
            }
        }

        throw new IllegalStateException(
                "방 코드 생성에 실패했습니다."
        );
    }

    // 기존 방 조회
    public Room findRoom(String roomCode) {

        return roomRepository.findByRoomCode(roomCode)
                .orElseThrow(() ->
                        new IllegalArgumentException(
                                "존재하지 않는 방 코드입니다."
                        ));
    }
}