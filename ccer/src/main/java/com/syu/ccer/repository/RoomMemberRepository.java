
package com.syu.ccer.repository;

import com.syu.ccer.entity.RoomMember;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.UUID;

public interface RoomMemberRepository
        extends JpaRepository<RoomMember, Long> {

    void deleteByRoomIdAndUserId(Long roomId, UUID userId);

    boolean existsByRoomIdAndUserId(
            Long roomId, UUID userId
    );

    List<RoomMember> findByRoomId(Long roomId);

    @Modifying
    @Query(value = """
            INSERT INTO public.room_members (room_id, user_id)
            VALUES (:roomId, :userId)
            ON CONFLICT ON CONSTRAINT uq_room_members
            DO NOTHING
            """, nativeQuery = true)
    int insertIfAbsent(
            @Param("roomId") Long roomId,
            @Param("userId") UUID userId
    );
}
