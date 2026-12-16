package com.syu.ccer.service;

import com.syu.ccer.entity.Room;
import com.syu.ccer.entity.RoomAppointment;
import com.syu.ccer.repository.RoomAppointmentRepository;
import com.syu.ccer.repository.RoomMemberRepository;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import com.syu.ccer.repository.RoomRepository;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.UUID;

@Service
@Transactional(readOnly = true)
public class RoomAppointmentService {

    private final RoomAppointmentRepository appointmentRepository;
    private final RoomMemberRepository memberRepository;
    private final RoomService roomService;
    private final RoomRepository roomRepository;


    public RoomAppointmentService(
        RoomAppointmentRepository appointmentRepository,
        RoomMemberRepository memberRepository,
        RoomService roomService,
        RoomRepository roomRepository
        ) {
    this.appointmentRepository = appointmentRepository;
    this.memberRepository = memberRepository;
    this.roomService = roomService;
    this.roomRepository = roomRepository;
        }

    // 1. 약속 생성
    @Transactional
    public RoomAppointment create(
            String roomCode,
            UUID userId,
            LocalDate appointmentDate,
            LocalTime appointmentTime,
            String placeName,
            String address,
            Double latitude,
            Double longitude
    ) {
        Room room = getAuthorizedRoomForUpdate(roomCode, userId);
        checkHost(room, userId);

        if (appointmentRepository.existsByRoomId(room.getId())) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "이미 해당 방에 약속이 존재합니다."
            );
        }

        validateAppointment(
                appointmentDate, appointmentTime,
                latitude, longitude
        );

        RoomAppointment appointment = new RoomAppointment(
                room.getId(),
                appointmentDate,
                appointmentTime
        );

        setLocation(
                appointment,
                placeName,
                address,
                latitude,
                longitude
        );

        return appointmentRepository.save(appointment);
    }

    // 2. 약속 조회: 읽기 전용 트랜잭션에서는 비관적 쓰기 잠금을 사용하지 않음
    public RoomAppointment find(String roomCode, UUID userId) {

        Room room = getAuthorizedRoom(roomCode, userId);

        return appointmentRepository.findByRoomId(room.getId())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "등록된 약속이 없습니다."
                ));
    }

    // 3. 약속 수정
    @Transactional
    public RoomAppointment update(
            String roomCode,
            UUID userId,
            LocalDate appointmentDate,
            LocalTime appointmentTime,
            String placeName,
            String address,
            Double latitude,
            Double longitude
    ) {
        Room room = getAuthorizedRoomForUpdate(roomCode, userId);
        checkHost(room, userId);

        RoomAppointment appointment = getAppointment(room.getId());

        checkScheduled(appointment);

        validateAppointment(
                appointmentDate, appointmentTime,
                latitude, longitude
        );

        appointment.setAppointmentDate(appointmentDate);
        appointment.setAppointmentTime(appointmentTime);

        setLocation(
                appointment,
                placeName,
                address,
                latitude,
                longitude
        );

        return appointmentRepository.save(appointment);
    }

    // 4. 약속 취소
    @Transactional
    public RoomAppointment cancel(
            String roomCode,
            UUID userId
    ) {
        Room room = getAuthorizedRoomForUpdate(roomCode, userId);
        checkHost(room, userId);

        RoomAppointment appointment = getAppointment(room.getId());

        if ("COMPLETED".equals(appointment.getStatus())) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "완료된 약속은 취소할 수 없습니다."
            );
        }

        appointment.setStatus("CANCELLED");

        return appointmentRepository.save(appointment);
    }

    // 5. 약속 완료
    @Transactional
    public RoomAppointment complete(
            String roomCode,
            UUID userId
    ) {
        Room room = getAuthorizedRoom(roomCode, userId);
        checkHost(room, userId);

        RoomAppointment appointment = getAppointment(room.getId());

        checkScheduled(appointment);

        appointment.setStatus("COMPLETED");

        return appointmentRepository.save(appointment);
    }

    // 방 정보 및 참여 권한 확인

private Room getAuthorizedRoom(
        String roomCode,
        UUID userId
) {
    return getAuthorizedRoom(roomCode, userId, false);
}

private Room getAuthorizedRoomForUpdate(
        String roomCode,
        UUID userId
) {
    return getAuthorizedRoom(roomCode, userId, true);
}

private Room getAuthorizedRoom(
        String roomCode,
        UUID userId,
        boolean lock
) {
    if (userId == null) {
        throw new ResponseStatusException(
                HttpStatus.UNAUTHORIZED,
                "사용자 인증이 필요합니다."
        );
    }

    if (roomCode == null ||
            !roomCode.matches("[0-9]{6}")) {
        throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "올바른 방 코드를 입력해주세요."
        );
    }

    Room room;

    if (lock) {
        room = roomRepository.findByRoomCodeForUpdate(roomCode)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "존재하지 않는 방입니다."
                ));
    } else {
        try {
            room = roomService.findRoom(roomCode);
        } catch (IllegalArgumentException e) {
            throw new ResponseStatusException(
                    HttpStatus.NOT_FOUND,
                    "존재하지 않는 방입니다."
            );
        }
    }

    if (!memberRepository.existsByRoomIdAndUserId(
            room.getId(), userId)) {
        throw new ResponseStatusException(
                HttpStatus.FORBIDDEN,
                "해당 방의 참여자만 이용할 수 있습니다."
        );
    }

    return room;
}

    // 방장 권한 확인
    private void checkHost(Room room, UUID userId) {

        if (room.getHostUserId() == null ||
                !room.getHostUserId().equals(userId)) {

            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "방장만 약속을 관리할 수 있습니다."
            );
        }
    }

    // 약속 조회
    private RoomAppointment getAppointment(Long roomId) {

        return appointmentRepository.findByRoomId(roomId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "등록된 약속이 없습니다."
                ));
    }

    // 진행 중인 약속인지 확인
    private void checkScheduled(RoomAppointment appointment) {

        if (!"SCHEDULED".equals(appointment.getStatus())) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "예정 상태의 약속만 수정하거나 완료할 수 있습니다."
            );
        }
    }

    // 약속 데이터 검증
    private void validateAppointment(
            LocalDate date,
            LocalTime time,
            Double latitude,
            Double longitude
    ) {
        if (date == null || time == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "약속 날짜와 시간을 입력해주세요."
            );
        }

        if ((latitude == null) != (longitude == null)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "위도와 경도는 함께 입력해야 합니다."
            );
        }

        if (latitude != null &&
                (latitude < -90 || latitude > 90)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "위도 값이 올바르지 않습니다."
            );
        }

        if (longitude != null &&
                (longitude < -180 || longitude > 180)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "경도 값이 올바르지 않습니다."
            );
        }
    }

    // 장소 정보 설정
    private void setLocation(
            RoomAppointment appointment,
            String placeName,
            String address,
            Double latitude,
            Double longitude
    ) {
        appointment.setPlaceName(placeName);
        appointment.setAddress(address);
        appointment.setLatitude(latitude);
        appointment.setLongitude(longitude);
    }
}
