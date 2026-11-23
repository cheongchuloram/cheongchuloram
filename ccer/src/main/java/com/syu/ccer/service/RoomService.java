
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
            TransactionTemplate transactionTemplate) {
        this.roomRepository = roomRepository;
        this.memberRepository = memberRepository;
        this.transactionTemplate = transactionTemplate;
    }

    // 방 생성 및 방장 등록
    public String createRoom(UUID hostUserId) {

        for (int i = 0; i < 10; i++) {
            String code = RoomCodeGenerator.generate();

            try {
                transactionTemplate.executeWithoutResult(status -> {
                    Room room = roomRepository.saveAndFlush(
                            new Room(code, hostUserId)
                    );

                    memberRepository.insertIfAbsent(
                            room.getId(),
                            hostUserId
                    );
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

    // 방 조회
    public Room findRoom(String roomCode) {
        return roomRepository.findByRoomCode(roomCode)
                .orElseThrow(() ->
                        new IllegalArgumentException(
                                "존재하지 않는 방 코드입니다."
                        ));
    }

    // 방장 권한 확인
    public void validateHost(Long roomId, UUID userId) {
        if (!roomRepository.existsByIdAndHostUserId(roomId, userId)) {
            throw new IllegalStateException(
                    "방장만 약속을 수정하거나 취소할 수 있습니다."
            );
        }
    }
}
