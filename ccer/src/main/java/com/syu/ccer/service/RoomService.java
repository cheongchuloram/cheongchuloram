package com.syu.ccer.service;

import com.syu.ccer.entity.Room;
import com.syu.ccer.repository.RoomRepository;
import com.syu.ccer.util.RoomCodeGenerator;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

@Service
public class RoomService {

    private final RoomRepository roomRepository;
    private final TransactionTemplate transactionTemplate;

    public RoomService(
            RoomRepository roomRepository,
            TransactionTemplate transactionTemplate) {
        this.roomRepository = roomRepository;
        this.transactionTemplate = transactionTemplate;
    }

    // 6자리 방 코드 생성 및 저장
    public String createRoom() {

        for (int i = 0; i < 10; i++) {

            String code = RoomCodeGenerator.generate();

            try {
                transactionTemplate.executeWithoutResult(status -> {
                    roomRepository.saveAndFlush(new Room(code));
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

    // 6자리 코드로 기존 방 조회
    public Room findRoom(String roomCode) {

        return roomRepository.findByRoomCode(roomCode)
                .orElseThrow(() ->
                        new IllegalArgumentException(
                                "존재하지 않는 방 코드입니다."
                        ));
    }
}
