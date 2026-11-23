
package com.syu.ccer.repository;

import com.syu.ccer.entity.Room;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.UUID;

import java.util.Optional;

public interface RoomRepository extends JpaRepository<Room, Long> {

    boolean existsByRoomCode(String roomCode);

    Optional<Room> findByRoomCode(String roomCode);

       // 해당 방의 방장이 맞는지 확인
    boolean existsByIdAndHostUserId(Long roomId, UUID hostUserId);
}
