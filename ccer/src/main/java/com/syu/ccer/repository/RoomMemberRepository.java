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

    // 특정 사용자가 방에 참여하고 있는지 확인
    boolean existsByRoomIdAndUserId(
            Long roomId, UUID userId
    );

    // 특정 방의 전체 참가자 조회
    List<RoomMember> findByRoomId(Long roomId);

    // 참가 시간이 빠른 순서대로 조회
    // 시간이 같으면 ID가 작은 순서대로 조회
    List<RoomMember> findByRoomIdOrderByJoinedAtAscIdAsc(
            Long roomId
    );

    // 로그인한 사용자의 참여 방 목록 조회
    // 최근 참여한 방부터 정렬
    List<RoomMember> findByUserIdOrderByJoinedAtDescIdDesc(
            UUID userId
    );

    // 특정 사용자를 방에서 탈퇴 처리
    long deleteByRoomIdAndUserId(
            Long roomId, UUID userId
    );

    // 방 참가자 등록 (중복 방지)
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
