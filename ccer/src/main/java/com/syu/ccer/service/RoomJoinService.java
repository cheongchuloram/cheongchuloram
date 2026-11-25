package com.syu.ccer.service;

import com.syu.ccer.entity.Room;
import com.syu.ccer.entity.RoomMember;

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
            RoomMemberRepository memberRepository
    ) {
        this.roomRepository = roomRepository;
        this.memberRepository = memberRepository;
    }

    // 1. 방 참여
    @Transactional
    public JoinResult joinRoom(
            String roomCode,
            UUID userId
    ) {

        validateRoomCode(roomCode);

        Room room = roomRepository.findByRoomCodeForUpdate(roomCode)
                .orElseThrow(() ->
                        new ResponseStatusException(
                                HttpStatus.NOT_FOUND,
                                "존재하지 않는 방입니다."
                        ));

        int inserted = memberRepository.insertIfAbsent(
                room.getId(),
                userId
        );

        // 방장이 없는 방이면 새 참여자를 방장으로 지정
        if (room.getHostUserId() == null) {
            room.setHostUserId(userId);
        }

        return new JoinResult(
                room.getId(),
                room.getRoomCode(),
                inserted == 1,
                room.getHostUserId()
        );
    }

    // 2. 방 나가기 및 방장 위임
    @Transactional
    public LeaveResult leaveRoom(
            String roomCode,
            UUID userId
    ) {

        validateRoomCode(roomCode);

        // 방 행 잠금으로 동시 퇴장 처리 방지
        Room room = roomRepository.findByRoomCodeForUpdate(roomCode)
                .orElseThrow(() ->
                        new ResponseStatusException(
                                HttpStatus.NOT_FOUND,
                                "존재하지 않는 방입니다."
                        ));

        Long roomId = room.getId();

        // 실제 참여자인지 확인
        if (!memberRepository.existsByRoomIdAndUserId(
                roomId, userId
        )) {
            throw new ResponseStatusException(
                    HttpStatus.NOT_FOUND,
                    "현재 참여 중인 방이 아닙니다."
            );
        }

        boolean isHost = userId.equals(room.getHostUserId());

        boolean hostTransferred = false;
        boolean hostCleared = false;

        // 현재 방장이 나가는 경우
        if (isHost) {

            // 현재 방장을 제외하고 가장 먼저 입장한 사람 조회
            RoomMember nextHost = memberRepository
                    .findFirstByRoomIdAndUserIdNotOrderByJoinedAtAscIdAsc(
                            roomId,
                            userId
                    )
                    .orElse(null);

            if (nextHost != null) {

                // 새로운 방장 지정
                room.setHostUserId(nextHost.getUserId());

                hostTransferred = true;

            } else {

                // 남은 참여자가 없는 경우
                room.setHostUserId(null);

                hostCleared = true;
            }
        }

        // 기존 참여자 정보 삭제
        long deleted = memberRepository.deleteByRoomIdAndUserId(
                roomId,
                userId
        );

        if (deleted != 1) {
            throw new IllegalStateException(
                    "방 퇴장 처리에 실패했습니다."
            );
        }

        return new LeaveResult(
                true,
                hostTransferred,
                room.getHostUserId(),
                hostCleared
        );
    }

    private void validateRoomCode(String roomCode) {

        if (roomCode == null ||
                !roomCode.matches("[0-9]{6}")) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "방 코드는 6자리 숫자여야 합니다."
            );
        }
    }

    public record JoinResult(
            Long roomId,
            String roomCode,
            boolean newlyJoined,
            UUID hostUserId
    ) {}

    public record LeaveResult(
            boolean left,
            boolean hostTransferred,
            UUID currentHostUserId,
            boolean hostCleared
    ) {}
}