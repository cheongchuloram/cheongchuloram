package com.syu.ccer.service;

import com.syu.ccer.repository.RoomAppointmentRepository;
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
    private final RoomRepository roomRepository;

    public ExpiredRoomCleanupService(
            RoomAppointmentRepository appointmentRepository,
            RoomRepository roomRepository
    ) {
        this.appointmentRepository = appointmentRepository;
        this.roomRepository = roomRepository;
    }

    // 약속 시간으로부터 2시간이 지난 SCHEDULED 방 삭제
    @Transactional
    public int deleteExpiredRooms() {

        LocalDateTime cutoff =
                LocalDateTime.now(KOREA).minusHours(2);

        List<Long> expiredRoomIds =
                appointmentRepository.findExpiredRoomIdsForUpdate(cutoff);

        int deletedCount = 0;

        for (Long roomId : expiredRoomIds) {

    // 방 삭제 요청
    roomRepository.deleteById(roomId);

    // 실제 DELETE SQL을 DB에 반영
    roomRepository.flush();

    deletedCount++;

    log.info("만료된 방 삭제 완료 - roomId: {}", roomId);
}

        if (deletedCount > 0) {
            log.info("만료된 방 {}개 삭제 완료", deletedCount);
        }

        return deletedCount;
    }
}