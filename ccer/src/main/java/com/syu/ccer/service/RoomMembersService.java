package com.syu.ccer.service;

import com.syu.ccer.entity.RoomDepartureLocation;
import com.syu.ccer.entity.RoomMember;
import com.syu.ccer.entity.UserProfile;

import com.syu.ccer.repository.RoomDepartureRepository;
import com.syu.ccer.repository.RoomMemberRepository;
import com.syu.ccer.repository.RoomRepository;
import com.syu.ccer.repository.UserProfileRepository;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
public class RoomMembersService {

    private final RoomMemberRepository memberRepository;
    private final RoomDepartureRepository departureRepository;
    private final RoomRepository roomRepository;
    private final UserProfileRepository profileRepository;
    private final RoomService roomService;

    public RoomMembersService(
            RoomMemberRepository memberRepository,
            RoomDepartureRepository departureRepository,
            RoomRepository roomRepository,
            UserProfileRepository profileRepository,
            RoomService roomService
    ) {
        this.memberRepository = memberRepository;
        this.departureRepository = departureRepository;
        this.roomRepository = roomRepository;
        this.profileRepository = profileRepository;
        this.roomService = roomService;
    }

    // 참여자 목록 응답
    public record MemberResponse(
            UUID userId,
            String name,
            String nickname,
            String profileImagePath,
            boolean me,
            boolean host,
            String address,
            Double lat,
            Double lng
    ) {
    }

    @Transactional(readOnly = true)
    public List<MemberResponse> getMembers(
            Long roomId,
            UUID currentUserId
    ) {
        if (currentUserId == null) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "로그인이 필요합니다."
            );
        }

        // 방 존재 여부 확인
        var room = roomRepository.findById(roomId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "존재하지 않는 방입니다."
                ));

        // 해당 방의 참여자만 조회 가능
        roomService.validateMember(roomId, currentUserId);

        UUID hostUserId = room.getHostUserId();

        // 실제 참여자 조회
        List<RoomMember> members =
                memberRepository.findByRoomIdOrderByJoinedAtAscIdAsc(roomId);

        // 출발지 조회
        List<RoomDepartureLocation> locations =
                departureRepository.findByRoomId(roomId);

        Map<UUID, RoomDepartureLocation> locationMap = new HashMap<>();

        for (RoomDepartureLocation location : locations) {
            locationMap.putIfAbsent(
                    location.getUserId(),
                    location
            );
        }

        // 해당 방 참여자들의 UUID 수집
        List<UUID> userIds = members.stream()
                .map(RoomMember::getUserId)
                .toList();

        // 회원 프로필 일괄 조회
        List<UserProfile> profiles = userIds.isEmpty()
                ? List.of()
                : profileRepository.findByUserIdIn(userIds);

        Map<UUID, UserProfile> profileMap = new HashMap<>();

        for (UserProfile profile : profiles) {
            profileMap.put(profile.getUserId(), profile);
        }

        List<MemberResponse> result = new ArrayList<>();

        int memberNumber = 1;

        for (RoomMember member : members) {
            UUID userId = member.getUserId();

            RoomDepartureLocation location = locationMap.get(userId);
            UserProfile profile = profileMap.get(userId);

            boolean isMe = userId.equals(currentUserId);
            boolean isHost = userId.equals(hostUserId);

            String name =
                    profile != null && profile.getName() != null
                            && !profile.getName().isBlank()
                            ? profile.getName()
                            : "참여자 " + memberNumber;

            String nickname =
                    profile != null && profile.getNickname() != null
                            && !profile.getNickname().isBlank()
                            ? profile.getNickname()
                            : null;

            String profileImagePath =
                    profile != null
                            ? profile.getProfileImagePath()
                            : null;

            result.add(new MemberResponse(
                    userId,
                    name,
                    nickname,
                    profileImagePath,
                    isMe,
                    isHost,
                    location != null ? location.getAddress() : null,
                    location != null ? location.getLatitude() : null,
                    location != null ? location.getLongitude() : null
            ));

            memberNumber++;
        }

        return result;
    }
}
