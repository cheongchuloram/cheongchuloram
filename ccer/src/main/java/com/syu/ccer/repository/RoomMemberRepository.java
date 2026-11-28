package com.syu.ccer.repository;

import com.syu.ccer.entity.RoomMember;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface RoomMemberRepository
        extends JpaRepository<RoomMember, Long> {

    boolean existsByRoomIdAndUserId(
            Long roomId, UUID userId
    );

    List<RoomMember> findByRoomId(Long roomId);

    // 가장 먼저 입장한 다음 방장 후보 조회
    Optional<RoomMember>
    findFirstByRoomIdAndUserIdNotOrderByJoinedAtAscIdAsc(
            Long roomId,
            UUID userId
    );

    // 중복 참여 방지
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

    // 특정 방에서 사용자 퇴장
    @Modifying(
            clearAutomatically = true,
            flushAutomatically = true
    )
    @Query("""
            DELETE FROM RoomMember m
            WHERE m.roomId = :roomId
              AND m.userId = :userId
            """)
    int deleteByRoomIdAndUserId(
            @Param("roomId") Long roomId,
            @Param("userId") UUID userId
    );

    // 회원 탈퇴 시 모든 방 참여 정보 삭제
    @Modifying(
            clearAutomatically = true,
            flushAutomatically = true
    )
    @Query("""
            DELETE FROM RoomMember m
            WHERE m.userId = :userId
            """)
    int deleteAllByUserId(
            @Param("userId") UUID userId

    );
    // 특정 방의 모든 참여자 삭제 (방 자동 삭제용)
    @Modifying(
            clearAutomatically = true,
            flushAutomatically = true
    )
    @Query("""
            DELETE FROM RoomMember m
            WHERE m.roomId = :roomId
            """)
    int deleteAllByRoomId(
            @Param("roomId") Long roomId
    );
}