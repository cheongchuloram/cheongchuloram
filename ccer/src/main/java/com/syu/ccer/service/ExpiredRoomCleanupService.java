
package com.syu.ccer.service;

import com.syu.ccer.repository.RoomAppointmentRepository;
import com.syu.ccer.repository.RoomDepartureRepository;
import com.syu.ccer.repository.RoomMemberRepository;
import com.syu.ccer.repository.RoomRepository;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.List;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

@Service
public class ExpiredRoomCleanupService {

    private static final Logger log =
            LoggerFactory.getLogger(ExpiredRoomCleanupService.class);

    private static final ZoneId KOREA =
            ZoneId.of("Asia/Seoul");

    private final RoomAppointmentRepository appointmentRepository;
    private final RoomDepartureRepository departureRepository;
    private final RoomMemberRepository memberRepository;
    private final RoomRepository roomRepository;

    public ExpiredRoomCleanupService(
            RoomAppointmentRepository appointmentRepository,
            RoomDepartureRepository departureRepository,
            RoomMemberRepository memberRepository,
            RoomRepository roomRepository
    ) {
        this.appointmentRepository = appointmentRepository;
        this.departureRepository = departureRepository;
        this.memberRepository = memberRepository;
        this.roomRepository = roomRepository;
    }

    // 약속 시간 + 2시간이 지난 방 자동 삭제
    @Transactional
    public int deleteExpiredRooms() {

        LocalDateTime cutoff =
                LocalDateTime.now(KOREA).minusHours(2);

        List<Long> expiredRoomIds =
                appointmentRepository.findExpiredRoomIdsForUpdate(cutoff);

        int deletedCount = 0;

        for (Long roomId : expiredRoomIds) {

            // 1. 출발 위치 삭제
            departureRepository.deleteAllByRoomId(roomId);

            // 2. 방 참여자 삭제
            memberRepository.deleteAllByRoomId(roomId);

            // 3. 약속 삭제
            appointmentRepository.deleteAllByRoomId(roomId);

            // 4. 방 삭제
            roomRepository.deleteById(roomId);

            deletedCount++;

            log.info("자동 삭제 완료 - roomId: {}", roomId);
        }

        if (deletedCount > 0) {
            log.info("만료된 방 {}개 삭제 완료", deletedCount);
        }

        return deletedCount;
    }
}
