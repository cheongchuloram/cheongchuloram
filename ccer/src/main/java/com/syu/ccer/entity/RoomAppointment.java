
package com.syu.ccer.entity;

import jakarta.persistence.*;

import java.time.LocalDate;
import java.time.LocalTime;
import java.time.OffsetDateTime;

@Entity
@Table(name = "room_appointments")
public class RoomAppointment {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    // 약속이 속한 방 ID (방 하나당 약속 하나)
    @Column(name = "room_id", nullable = false)
    private Long roomId;

    // 약속 날짜
    @Column(name = "appointment_date", nullable = false)
    private LocalDate appointmentDate;

    // 약속 시간
    @Column(name = "appointment_time", nullable = false)
    private LocalTime appointmentTime;

    // 약속 장소
    @Column(name = "place_name")
    private String placeName;

    // 상세 주소
    @Column(name = "address", length = 500)
    private String address;

    // 위도
    @Column(name = "latitude")
    private Double latitude;

    // 경도
    @Column(name = "longitude")
    private Double longitude;

    // 약속 상태
    @Column(name = "status", nullable = false, length = 30)
    private String status = "SCHEDULED";

    // 생성 시간
    @Column(name = "created_at", nullable = false)
    private OffsetDateTime createdAt;

    // 수정 시간
    @Column(name = "updated_at", nullable = false)
    private OffsetDateTime updatedAt;

    protected RoomAppointment() {
    }

    public RoomAppointment(
            Long roomId,
            LocalDate appointmentDate,
            LocalTime appointmentTime
    ) {
        this.roomId = roomId;
        this.appointmentDate = appointmentDate;
        this.appointmentTime = appointmentTime;
        this.status = "SCHEDULED";
    }

    @PrePersist
    protected void onCreate() {
        OffsetDateTime now = OffsetDateTime.now();
        this.createdAt = now;
        this.updatedAt = now;
    }

    @PreUpdate
    protected void onUpdate() {
        this.updatedAt = OffsetDateTime.now();
    }

    public Long getId() {
        return id;
    }

    public Long getRoomId() {
        return roomId;
    }

    public void setRoomId(Long roomId) {
        this.roomId = roomId;
    }

    public LocalDate getAppointmentDate() {
        return appointmentDate;
    }

    public void setAppointmentDate(LocalDate appointmentDate) {
        this.appointmentDate = appointmentDate;
    }

    public LocalTime getAppointmentTime() {
        return appointmentTime;
    }

    public void setAppointmentTime(LocalTime appointmentTime) {
        this.appointmentTime = appointmentTime;
    }

    public String getPlaceName() {
        return placeName;
    }

    public void setPlaceName(String placeName) {
        this.placeName = placeName;
    }

    public String getAddress() {
        return address;
    }

    public void setAddress(String address) {
        this.address = address;
    }

    public Double getLatitude() {
        return latitude;
    }

    public void setLatitude(Double latitude) {
        this.latitude = latitude;
    }

    public Double getLongitude() {
        return longitude;
    }

    public void setLongitude(Double longitude) {
        this.longitude = longitude;
    }

    public String getStatus() {
        return status;
    }

    public void setStatus(String status) {
        this.status = status;
    }

    public OffsetDateTime getCreatedAt() {
        return createdAt;
    }

    public OffsetDateTime getUpdatedAt() {
        return updatedAt;
    }
}
