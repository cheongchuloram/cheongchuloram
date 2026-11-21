package com.syu.ccer.service;

import com.syu.ccer.dto.RoomMemberResponse;
import com.syu.ccer.entity.Room;
import com.syu.ccer.entity.RoomDepartureLocation;
import com.syu.ccer.entity.RoomMember;
import com.syu.ccer.repository.RoomDepartureRepository;
import com.syu.ccer.repository.RoomMemberRepository;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class RoomMemberService {

    private final RoomService roomService;
    private final RoomMemberRepository memberRepository;
    private final RoomDepartureRepository departureRepository;
    private final JdbcTemplate jdbcTemplate;

    public RoomMemberService(
            RoomService roomService,
            RoomMemberRepository memberRepository,
            RoomDepartureRepository departureRepository,
            JdbcTemplate jdbcTemplate
    ) {
        this.roomService = roomService;
        this.memberRepository = memberRepository;
        this.departureRepository = departureRepository;
        this.jdbcTemplate = jdbcTemplate;
    }

    @Transactional(readOnly = true)
    public List<RoomMemberResponse> getMembers(String roomCode, UUID currentUserId) {
        if (roomCode == null || !roomCode.matches("[0-9]{6}")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "방 코드는 6자리 숫자여야 합니다.");
        }

        Room room;
        try {
            room = roomService.findRoom(roomCode);
        } catch (IllegalArgumentException e) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "존재하지 않는 방입니다.");
        }

        Long roomId = room.getId();
        if (!memberRepository.existsByRoomIdAndUserId(roomId, currentUserId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "해당 방에 참여한 사용자만 조회할 수 있습니다.");
        }

        List<RoomMember> members = memberRepository.findByRoomId(roomId).stream()
                .sorted(Comparator
                        .comparing(RoomMember::getJoinedAt, Comparator.nullsLast(Comparator.naturalOrder()))
                        .thenComparing(RoomMember::getId, Comparator.nullsLast(Comparator.naturalOrder())))
                .toList();

        Map<UUID, RoomDepartureLocation> departureMap = departureRepository.findByRoomId(roomId).stream()
                .collect(Collectors.toMap(
                        RoomDepartureLocation::getUserId,
                        d -> d,
                        (existing, replacement) -> replacement
                ));

        Map<UUID, String> displayNameMap = resolveDisplayNames(
                members.stream().map(RoomMember::getUserId).toList()
        );

        List<RoomMemberResponse> result = new ArrayList<>();
        for (int i = 0; i < members.size(); i++) {
            RoomMember member = members.get(i);
            UUID memberUserId = member.getUserId();
            RoomDepartureLocation dep = departureMap.get(memberUserId);

            boolean hasOrigin = dep != null && dep.getLatitude() != null && dep.getLongitude() != null;
            String address = hasOrigin
                    ? (dep.getAddress() != null && !dep.getAddress().isBlank() ? dep.getAddress() : dep.getPlaceName())
                    : null;

            String nickname = displayNameMap.getOrDefault(
                    memberUserId,
                    "참여자 " + memberUserId.toString().substring(0, 6)
            );

            result.add(new RoomMemberResponse(
                    memberUserId,
                    nickname,
                    address,
                    hasOrigin ? dep.getLatitude() : null,
                    hasOrigin ? dep.getLongitude() : null,
                    hasOrigin,
                    memberUserId.equals(currentUserId),
                    i == 0
            ));
        }

        return result;
    }

    private Map<UUID, String> resolveDisplayNames(List<UUID> userIds) {
        Map<UUID, String> names = new HashMap<>();
        if (userIds.isEmpty()) {
            return names;
        }

        String placeholders = userIds.stream().map(id -> "?").collect(Collectors.joining(", "));
        String sql = """
                SELECT id,
                       COALESCE(
                           NULLIF(TRIM(raw_user_meta_data->>'nickname'), ''),
                           NULLIF(TRIM(raw_user_meta_data->>'name'), ''),
                           NULLIF(SPLIT_PART(email, '@', 1), '')
                       ) AS display_name
                FROM auth.users
                WHERE id IN (%s)
                """.formatted(placeholders);

        try {
            jdbcTemplate.query(
                    sql,
                    ps -> {
                        for (int i = 0; i < userIds.size(); i++) {
                            ps.setObject(i + 1, userIds.get(i));
                        }
                    },
                    rs -> {
                        UUID id = UUID.fromString(rs.getString("id"));
                        String name = rs.getString("display_name");
                        if (name != null && !name.isBlank()) {
                            names.put(id, name);
                        }
                    }
            );
        } catch (Exception e) {
            System.out.println("사용자 표시 이름 조회 폴백 사용: " + e.getMessage());
        }

        return names;
    }
}