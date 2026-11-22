package com.syu.ccer.service;

import com.syu.ccer.dto.AppointmentResponse;
import com.syu.ccer.dto.CreateAppointmentRequest;
import com.syu.ccer.entity.Appointment;
import com.syu.ccer.entity.Room;
import com.syu.ccer.repository.AppointmentRepository;
import com.syu.ccer.repository.RoomMemberRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Objects;
import java.util.UUID;

@Service
public class AppointmentService {

    private static final Logger log = LoggerFactory.getLogger(AppointmentService.class);

    private final RoomService roomService;
    private final RoomMemberRepository memberRepository;
    private final AppointmentRepository appointmentRepository;

    public AppointmentService(
            RoomService roomService,
            RoomMemberRepository memberRepository,
            AppointmentRepository appointmentRepository
    ) {
        this.roomService = roomService;
        this.memberRepository = memberRepository;
        this.appointmentRepository = appointmentRepository;
    }

    @Transactional
    public AppointmentResponse createAppointment(
            String roomCode,
            UUID userId,
            CreateAppointmentRequest request
    ) {
        Room room = validateAndGetMemberRoom(roomCode, userId);

        if (request == null || request.placeName() == null || request.placeName().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "약속 장소명을 입력해주세요.");
        }
        if (request.latitude() == null || request.longitude() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "약속 장소 좌표가 필요합니다.");
        }
        if (request.scheduledAt() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "약속 일시를 선택해주세요.");
        }

        Appointment appointment = new Appointment();
        appointment.setRoomId(room.getId());
        appointment.setCreatedBy(userId);
        appointment.setPlaceName(request.placeName().trim());
        appointment.setAddress(request.address() != null && !request.address().isBlank()
                ? request.address().trim()
                : null);
        appointment.setLatitude(request.latitude());
        appointment.setLongitude(request.longitude());
        appointment.setScheduledAt(request.scheduledAt());
        appointment.setMemo(request.memo() != null && !request.memo().isBlank()
                ? request.memo().trim()
                : null);

        try {
            Appointment saved = appointmentRepository.save(appointment);
            return toResponse(saved, room.getRoomCode());
        } catch (DataIntegrityViolationException e) {
            log.error("약속 저장 중 DB 제약조건 위반 발생 - roomCode={}, userId={}", roomCode, userId, e);
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "약속 데이터 저장 중 오류가 발생했습니다.");
        } catch (Exception e) {
            log.error("약속 생성 중 예기치 못한 오류 발생 - roomCode={}, userId={}", roomCode, userId, e);
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "약속 생성 중 서버 오류가 발생했습니다.");
        }
    }

    @Transactional(readOnly = true)
    public List<AppointmentResponse> getAppointments(String roomCode, UUID userId) {
        Room room = validateAndGetMemberRoom(roomCode, userId);

        return appointmentRepository.findByRoomIdOrderByScheduledAtAsc(room.getId()).stream()
                .map(item -> toResponse(item, room.getRoomCode()))
                .toList();
    }

    private Room validateAndGetMemberRoom(String roomCode, UUID userId) {
        if (userId == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "인증 정보가 유효하지 않습니다.");
        }

        if (roomCode == null || !roomCode.matches("[0-9]{6}")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "방 코드는 6자리 숫자여야 합니다.");
        }

        Room room;
        try {
            room = roomService.findRoom(roomCode);
        } catch (ResponseStatusException e) {
            throw e;
        } catch (Exception e) {
            log.warn("방 조회 실패 - roomCode={}", roomCode, e);
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "존재하지 않는 방입니다.");
        }

        if (room == null || room.getId() == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "존재하지 않는 방입니다.");
        }

        boolean isMember = memberRepository.findByRoomId(room.getId()).stream()
                .anyMatch(member -> member != null && Objects.equals(userId, member.getUserId()));

        if (!isMember) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "방 참여자만 약속을 생성하거나 조회할 수 있습니다.");
        }

        return room;
    }

    private AppointmentResponse toResponse(Appointment item, String roomCode) {
        return new AppointmentResponse(
                item.getId(),
                item.getRoomId(),
                roomCode,
                item.getCreatedBy(),
                item.getPlaceName(),
                item.getAddress(),
                item.getLatitude(),
                item.getLongitude(),
                item.getScheduledAt(),
                item.getMemo(),
                item.getCreatedAt()
        );
    }
}