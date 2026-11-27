package com.syu.ccer.service;

import com.syu.ccer.entity.Room;
import com.syu.ccer.entity.RoomMember;
import com.syu.ccer.repository.RoomMemberRepository;
import com.syu.ccer.repository.RoomRepository;
import com.syu.ccer.util.RoomCodeGenerator;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Map;
import java.util.Objects;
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
    public String createRoom(UUID hostUserId) {
        return createRoom(hostUserId, null);
    }
    // 1. 방 생성 및 최초 방장 등록
    public String createRoom(UUID hostUserId, String title) {

        if (hostUserId == null) {
            throw new IllegalArgumentException(
                    "방장 사용자 정보가 없습니다."
            );
        }

        for (int i = 0; i < 10; i++) {
            String code = RoomCodeGenerator.generate();

            try {
                transactionTemplate.executeWithoutResult(status -> {

                    Room newRoom = new Room(code, hostUserId);

                    if (title != null && !title.isBlank()) {
                        newRoom.setTitle(title.trim());
                    }

                    Room room = roomRepository.saveAndFlush(newRoom);

                    // 방 생성자를 참여자로 자동 등록
                    int inserted = memberRepository.insertIfAbsent(
                            room.getId(),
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

    // 2. 방 코드로 조회
    public Room findRoom(String roomCode) {
        return roomRepository.findByRoomCode(roomCode)
                .orElseThrow(() ->
                        new IllegalArgumentException(
                                "존재하지 않는 방 코드입니다."
                        )
                );
    }

    // 3. 방장 권한 확인
    public void validateHost(Long roomId, UUID userId) {
        if (!roomRepository.existsByIdAndHostUserId(roomId, userId)) {
            throw new IllegalStateException(
                    "방장만 약속을 수정하거나 취소할 수 있습니다."
            );
        }
    }

    // 4. 방 참여자 권한 확인
    public void validateMember(Long roomId, UUID userId) {
        if (!memberRepository.existsByRoomIdAndUserId(roomId, userId)) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "해당 방의 참여자만 약속 정보를 조회할 수 있습니다."
            );
        }
    }

    // 5. 기존 API용 방 나가기 및 방장 자동 위임
    public void leaveRoom(Long roomId, UUID userId) {

        transactionTemplate.executeWithoutResult(status -> {

            Room room = roomRepository.findByIdForUpdate(roomId)
                    .orElseThrow(() -> new ResponseStatusException(
                            HttpStatus.NOT_FOUND,
                            "존재하지 않는 방입니다."
                    ));

            if (!memberRepository.existsByRoomIdAndUserId(roomId, userId)) {
                throw new ResponseStatusException(
                        HttpStatus.FORBIDDEN,
                        "해당 방의 참가자가 아닙니다."
                );
            }

            List<RoomMember> members =
                    memberRepository.findByRoomIdOrderByJoinedAtAscIdAsc(roomId);

            boolean isHost = userId.equals(room.getHostUserId());

            if (isHost) {
                RoomMember nextHost = members.stream()
                        .filter(member -> !member.getUserId().equals(userId))
                        .findFirst()
                        .orElse(null);

                if (nextHost == null) {
                    throw new ResponseStatusException(
                            HttpStatus.CONFLICT,
                            "마지막 방장의 퇴장은 방 삭제 기능 연결 후 지원됩니다."
                    );
                }

                room.changeHost(nextHost.getUserId());
            }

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

    // 6. 로그인 사용자의 참여 방 목록 조회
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
                                        "title", room.getTitle() != null && !room.getTitle().isBlank()
                                                ? room.getTitle()
                                                : "모임방 #" + room.getId()
                                ))
                                .orElse(null)
                )
                .filter(Objects::nonNull)
                .toList();
    }
}
