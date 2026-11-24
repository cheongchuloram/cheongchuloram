
package com.syu.ccer.entity;

import jakarta.persistence.*;
import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "rooms")
public class Room {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "room_code", nullable = false,
            unique = true, length = 6)
    private String roomCode;

    @Column(name = "host_user_id")
    private UUID hostUserId;

    @Column(name = "created_at", nullable = false,
            insertable = false, updatable = false)
    private OffsetDateTime createdAt;

    protected Room() {
    }

    // 기존 생성자 유지
    public Room(String roomCode) {
        this.roomCode = roomCode;
    }

    // 방장 ID를 포함하는 생성자
    public Room(String roomCode, UUID hostUserId) {
        this.roomCode = roomCode;
        this.hostUserId = hostUserId;
    }

    public Long getId() {
        return id;
    }

    public String getRoomCode() {
        return roomCode;
    }

    public UUID getHostUserId() {
        return hostUserId;
    }

    // 방장 권한 이전
    public void changeHost(UUID newHostUserId) {
        if (newHostUserId == null) {
            throw new IllegalArgumentException("새로운 방장 ID가 필요합니다.");
        }

        this.hostUserId = newHostUserId;
    }

    public OffsetDateTime getCreatedAt() {
        return createdAt;
    }
}
