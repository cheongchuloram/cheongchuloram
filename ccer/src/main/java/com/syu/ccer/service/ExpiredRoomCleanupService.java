package com.syu.ccer.service;

import com.syu.ccer.entity.RoomAppointment;
import com.syu.ccer.repository.RoomAppointmentRepository;
import com.syu.ccer.repository.RoomRepository;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.List;
import java.util.Optional;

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

    // 약속 시간으로부터 2시간 경과한 방 자동 삭제
    @Transactional
    public int deleteExpiredRooms() {

        LocalDateTime cutoff =
                LocalDateTime.now(KOREA).minusHours(2);

        // 1. 삭제 후보 조회 (잠금 없음)
        List<Long> candidateRoomIds =
                appointmentRepository.findExpiredRoomIds(cutoff);

        int deletedCount = 0;

        for (Long roomId : candidateRoomIds) {

            // 2. 방 잠금 획득
            if (roomRepository.findByIdForUpdate(roomId).isEmpty()) {
                continue;
            }

            // 3. 잠금 획득 후 약속 재조회
            Optional<RoomAppointment> optionalAppointment =
                    appointmentRepository.findByRoomId(roomId);

            if (optionalAppointment.isEmpty()) {
                continue;
            }

            RoomAppointment appointment =
                    optionalAppointment.get();

            // 4. 약속 상태 재검증
            if (!"SCHEDULED".equals(appointment.getStatus())) {
                continue;
            }

            // 5. 약속 시간 재검증
            LocalDateTime appointmentDateTime =
                    LocalDateTime.of(
                            appointment.getAppointmentDate(),
                            appointment.getAppointmentTime()
                    );

            if (appointmentDateTime.isAfter(cutoff)) {
                continue;
            }

            // 6. 방 삭제
            roomRepository.deleteById(roomId);

            // 7. DELETE SQL 실행
            roomRepository.flush();

            deletedCount++;

            log.info(
                    "만료된 방 삭제 완료 - roomId: {}",
                    roomId
            );
        }

        if (deletedCount > 0) {
            log.info(
                    "만료된 방 {}개 삭제 완료",
                    deletedCount
            );
        }

        return deletedCount;
    }
}
