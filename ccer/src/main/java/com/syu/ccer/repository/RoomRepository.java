package com.syu.ccer.repository;

import com.syu.ccer.entity.Room;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import jakarta.persistence.LockModeType;

import java.util.Optional;
import java.util.UUID;

public interface RoomRepository extends JpaRepository<Room, Long> {

    // 방 코드 중복 확인
    boolean existsByRoomCode(String roomCode);

    // 방 코드로 방 조회
    Optional<Room> findByRoomCode(String roomCode);

    // 해당 사용자가 방장인지 확인
    boolean existsByIdAndHostUserId(
            Long roomId,
            UUID hostUserId
    );

    // 방장 위임 및 방 나가기 처리 중 동시 변경 방지
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT r FROM Room r WHERE r.id = :roomId")
    Optional<Room> findByIdForUpdate(
            @Param("roomId") Long roomId
    );
}
