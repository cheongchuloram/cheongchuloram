

package com.syu.ccer.service;

import com.syu.ccer.dto.RoomDepartureRequest;
import com.syu.ccer.dto.RoomDepartureResponse;
import com.syu.ccer.entity.Room;
import com.syu.ccer.entity.RoomDepartureLocation;
import com.syu.ccer.repository.RoomDepartureRepository;
import com.syu.ccer.repository.RoomMemberRepository;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.UUID;

@Service
public class RoomDepartureService {

    private final RoomDepartureRepository departureRepository;
    private final RoomMemberRepository memberRepository;
    private final RoomService roomService;

    public RoomDepartureService(
            RoomDepartureRepository departureRepository,
            RoomMemberRepository memberRepository,
            RoomService roomService
    ) {
        this.departureRepository = departureRepository;
        this.memberRepository = memberRepository;
        this.roomService = roomService;
    }

    // 1. 출발 위치 저장 또는 수정
    @Transactional
    public RoomDepartureResponse saveOrUpdate(
            String roomCode,
            UUID userId,
            RoomDepartureRequest request
    ) {

        Long roomId = getAuthorizedRoomId(roomCode, userId);

        validateRequest(request);

        RoomDepartureLocation location = departureRepository
                .findByRoomIdAndUserId(roomId, userId)
                .orElseGet(() -> new RoomDepartureLocation(
                        roomId,
                        userId,
                        request.latitude(),
                        request.longitude(),
                        request.address(),
                        request.placeName()
                ));

        location.updateLocation(
                request.latitude(),
                request.longitude(),
                request.address(),
                request.placeName()
        );

        RoomDepartureLocation saved =
                departureRepository.saveAndFlush(location);

        return RoomDepartureResponse.from(saved);
    }

    // 2. 방 전체 출발 위치 조회
    @Transactional(readOnly = true)
    public List<RoomDepartureResponse> findAll(
            String roomCode,
            UUID userId
    ) {

        Long roomId = getAuthorizedRoomId(roomCode, userId);

        return departureRepository.findByRoomId(roomId)
                .stream()
                .map(RoomDepartureResponse::from)
                .toList();
    }

    // 3. 내 출발 위치 조회
    @Transactional(readOnly = true)
    public RoomDepartureResponse findMine(
            String roomCode,
            UUID userId
    ) {

        Long roomId = getAuthorizedRoomId(roomCode, userId);

        RoomDepartureLocation location =
                findExisting(roomId, userId);

        return RoomDepartureResponse.from(location);
    }

    // 4. 내 출발 위치 삭제
    @Transactional
    public void delete(
            String roomCode,
            UUID userId
    ) {

        Long roomId = getAuthorizedRoomId(roomCode, userId);

        RoomDepartureLocation location =
                findExisting(roomId, userId);

        departureRepository.delete(location);
    }

    // 5. 요청 좌표 검증
    private void validateRequest(RoomDepartureRequest request) {

        if (request == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "출발 위치 정보가 없습니다."
            );
        }

        Double latitude = request.latitude();
        Double longitude = request.longitude();

        if (latitude == null || longitude == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "출발 위치의 위도와 경도를 입력해주세요."
            );
        }

        if (!Double.isFinite(latitude)
                || latitude < -90.0
                || latitude > 90.0) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "위도는 -90 이상 90 이하의 유효한 숫자여야 합니다."
            );
        }

        if (!Double.isFinite(longitude)
                || longitude < -180.0
                || longitude > 180.0) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "경도는 -180 이상 180 이하의 유효한 숫자여야 합니다."
            );
        }
    }

    // 6. 방 조회 및 참여 권한 검사
    private Long getAuthorizedRoomId(
            String roomCode,
            UUID userId
    ) {

        if (userId == null) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "로그인이 필요합니다."
            );
        }

        if (roomCode == null
                || !roomCode.matches("[0-9]{6}")) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "방 코드는 6자리 숫자여야 합니다."
            );
        }

        Room room;

        try {
            room = roomService.findRoom(roomCode);

        } catch (IllegalArgumentException e) {

            throw new ResponseStatusException(
                    HttpStatus.NOT_FOUND,
                    "존재하지 않는 방입니다."
            );
        }

        Long roomId = room.getId();

        boolean isMember =
                memberRepository.existsByRoomIdAndUserId(
                        roomId,
                        userId
                );

        if (!isMember) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "해당 방에 참여한 사용자만 이용할 수 있습니다."
            );
        }

        return roomId;
    }

    // 7. 등록된 출발 위치 조회
    private RoomDepartureLocation findExisting(
            Long roomId,
            UUID userId
    ) {

        return departureRepository
                .findByRoomIdAndUserId(roomId, userId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "등록된 출발 위치가 없습니다."
                ));
    }
}
