package com.syu.ccer.repository;

import com.syu.ccer.entity.RoomDepartureLocation;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface RoomDepartureRepository
        extends JpaRepository<RoomDepartureLocation, Long> {

    // 특정 방에서 특정 사용자의 출발 위치 조회
    Optional<RoomDepartureLocation> findByRoomIdAndUserId(
            Long roomId,
            UUID userId
    );

    // 특정 방에 저장된 모든 사용자의 출발 위치 조회
    List<RoomDepartureLocation> findByRoomId(Long roomId);

    // 특정 사용자의 출발 위치 등록 여부 확인
    boolean existsByRoomIdAndUserId(
            Long roomId,
            UUID userId
    );

    // 방 나가기: 해당 사용자의 출발 위치 삭제
    void deleteByRoomIdAndUserId(Long roomId, UUID userId);

    // 빈 방 정리: 방의 모든 출발 위치 삭제
    void deleteByRoomId(Long roomId);
}