
package com.syu.ccer.repository;

import com.syu.ccer.entity.Room;
import jakarta.persistence.LockModeType;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface RoomRepository extends JpaRepository<Room, Long> {

    boolean existsByRoomCode(String roomCode);

    Optional<Room> findByRoomCode(String roomCode);

    // 동시 입장 및 퇴장 시 방 정보 보호
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("""
            SELECT r
            FROM Room r
            WHERE r.roomCode = :roomCode
            """)
    Optional<Room> findByRoomCodeForUpdate(
            @Param("roomCode") String roomCode
    );
}