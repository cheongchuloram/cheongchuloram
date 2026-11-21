package com.syu.ccer.service;

import com.syu.ccer.dto.MyRoomResponse;
import com.syu.ccer.entity.Room;
import com.syu.ccer.entity.RoomMember;
import com.syu.ccer.repository.RoomMemberRepository;
import com.syu.ccer.repository.RoomRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
public class MyRoomService {

    private final RoomMemberRepository memberRepository;
    private final RoomRepository roomRepository;

    public MyRoomService(
            RoomMemberRepository memberRepository,
            RoomRepository roomRepository
    ) {
        this.memberRepository = memberRepository;
        this.roomRepository = roomRepository;
    }

    @Transactional(readOnly = true)
    public List<MyRoomResponse> getMyRooms(UUID userId) {
        List<RoomMember> memberships = memberRepository.findAll().stream()
                .filter(m -> userId.equals(m.getUserId()))
                .sorted(Comparator.comparing(
                        RoomMember::getJoinedAt,
                        Comparator.nullsLast(Comparator.reverseOrder())
                ))
                .toList();

        if (memberships.isEmpty()) {
            return List.of();
        }

        List<Long> roomIds = memberships.stream()
                .map(RoomMember::getRoomId)
                .distinct()
                .toList();

        Map<Long, Room> roomMap = roomRepository.findAllById(roomIds).stream()
                .collect(Collectors.toMap(Room::getId, Function.identity()));

        return memberships.stream()
                .map(m -> {
                    Room room = roomMap.get(m.getRoomId());
                    if (room == null) return null;
                    return new MyRoomResponse(
                            room.getId(),
                            room.getRoomCode(),
                            m.getJoinedAt()
                    );
                })
                .filter(Objects::nonNull)
                .toList();
    }
}