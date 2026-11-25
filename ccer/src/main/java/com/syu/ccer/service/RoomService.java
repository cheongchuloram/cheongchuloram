package com.syu.ccer.service;

import com.syu.ccer.entity.Room;
import com.syu.ccer.repository.RoomMemberRepository;
import com.syu.ccer.repository.RoomRepository;
import com.syu.ccer.util.RoomCodeGenerator;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import com.syu.ccer.entity.RoomMember;
import java.util.List;
import java.util.Map;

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

    // 방 참여자 권한 확인
    public void validateMember(Long roomId, UUID userId) {
        if (!memberRepository.existsByRoomIdAndUserId(roomId, userId)) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "해당 방의 참여자만 약속 정보를 조회할 수 있습니다."
            );
        }
    }

    // 방 나가기 및 방장 권한 자동 위임
    public void leaveRoom(Long roomId, UUID userId) {

        transactionTemplate.executeWithoutResult(status -> {

            // 1. 방을 잠금 상태로 조회
            Room room = roomRepository.findByIdForUpdate(roomId)
                    .orElseThrow(() -> new ResponseStatusException(
                            HttpStatus.NOT_FOUND,
                            "존재하지 않는 방입니다."
                    ));

            // 2. 현재 사용자의 방 참여 여부 확인
            if (!memberRepository.existsByRoomIdAndUserId(roomId, userId)) {
                throw new ResponseStatusException(
                        HttpStatus.FORBIDDEN,
                        "해당 방의 참가자가 아닙니다."
                );
            }

            // 3. 현재 방 참가자 목록 조회
            List<RoomMember> members =
                    memberRepository.findByRoomIdOrderByJoinedAtAscIdAsc(roomId);

            boolean isHost = userId.equals(room.getHostUserId());

            // 4. 방장이 나가는 경우
            if (isHost) {

                RoomMember nextHost = members.stream()
                        .filter(member -> !member.getUserId().equals(userId))
                        .findFirst()
                        .orElse(null);

                // 다른 참가자가 없는 경우는 별도 방 삭제 처리 필요
                if (nextHost == null) {
                    throw new ResponseStatusException(
                            HttpStatus.CONFLICT,
                            "마지막 방장의 퇴장은 방 삭제 기능 연결 후 지원됩니다."
                    );
                }

                // 새로운 방장에게 권한 이전
                room.changeHost(nextHost.getUserId());
            }

            // 5. 현재 사용자 참가 기록 삭제
            long deleted = memberRepository.deleteByRoomIdAndUserId(
                    roomId,
                    userId
            );

            if (deleted != 1) {
                throw new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        "방 나가기 처리 중 문제가 발생했습니다."
                );
            }
        });
    }
    public List<Map<String, Object>> getMyRooms(UUID userId) {

        List<RoomMember> memberships =
                memberRepository.findByUserIdOrderByJoinedAtDescIdDesc(
                        userId
                );

        return memberships.stream()
                .map(member ->
                        roomRepository.findById(member.getRoomId())
                                .map(room -> Map.<String, Object>of(
                                        "roomId", room.getId(),
                                        "roomCode", room.getRoomCode(),
                                        "title", "모임방 #" + room.getId()
                                ))
                                .orElse(null)
                )
                .filter(java.util.Objects::nonNull)
                .toList();
    }
}
