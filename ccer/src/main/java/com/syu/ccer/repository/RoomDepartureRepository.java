
package com.syu.ccer.repository;

import com.syu.ccer.entity.RoomDepartureLocation;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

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

    // 회원 탈퇴 시 해당 사용자의 모든 출발 위치 삭제
    @Modifying(
            clearAutomatically = true,
            flushAutomatically = true
    )
    @Query("DELETE FROM RoomDepartureLocation d WHERE d.userId = :userId")
    int deleteAllByUserId(@Param("userId") UUID userId);
    // 특정 방의 모든 출발 위치 삭제
    @Modifying(
            clearAutomatically = true,
            flushAutomatically = true
    )
    @Query("""
        DELETE FROM RoomDepartureLocation d
        WHERE d.roomId = :roomId
        """)
    int deleteAllByRoomId(
            @Param("roomId") Long roomId
    );
}
