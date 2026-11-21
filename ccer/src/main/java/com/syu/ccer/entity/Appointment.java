
package com.syu.ccer.entity;

import jakarta.persistence.*;
import java.time.OffsetDateTime;

@Entity
@Table(
    name = "appointments",
    uniqueConstraints = {
        @UniqueConstraint(
            name = "uq_appointments_room_id",
            columnNames = "room_id"
        )
    }
)
public class Appointment {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "room_id", nullable = false)
    private Long roomId;

    @Column(name = "appointment_at", nullable = false)
    private OffsetDateTime appointmentAt;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 20)
    private AppointmentStatus status;

    @Column(name = "updated_at")
    private OffsetDateTime updatedAt;

    protected Appointment() {
    }

    public Appointment(Long roomId, OffsetDateTime appointmentAt) {
        this.roomId = roomId;
        this.appointmentAt = appointmentAt;
        this.status = AppointmentStatus.SCHEDULED;
    }

    public Long getId() {
        return id;
    }

    public Long getRoomId() {
        return roomId;
    }

    public OffsetDateTime getAppointmentAt() {
        return appointmentAt;
    }

    public AppointmentStatus getStatus() {
        return status;
    }

    public OffsetDateTime getUpdatedAt() {
        return updatedAt;
    }

    // 약속 일시 수정
    public void updateAppointmentAt(OffsetDateTime appointmentAt) {
        this.appointmentAt = appointmentAt;
        this.updatedAt = OffsetDateTime.now();
    }

    // 약속 취소
    public void cancel() {
        this.status = AppointmentStatus.CANCELLED;
        this.updatedAt = OffsetDateTime.now();
    }

    // 약속 완료
    public void complete() {
    if (this.status != AppointmentStatus.SCHEDULED) {
        return;
    }

    this.status = AppointmentStatus.COMPLETED;
    this.updatedAt = OffsetDateTime.now();
}
}
