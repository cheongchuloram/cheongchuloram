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

    // 방장 Supabase Auth UUID
    @Column(name = "host_user_id")
    private UUID hostUserId;
    // 사용자가 지정한 모임방 이름
    @Column(name = "title", length = 100)
    private String title;

    @Column(name = "created_at", nullable = false,
            insertable = false, updatable = false)
    private OffsetDateTime createdAt;

    protected Room() {
    }

    // 방 코드만 사용하는 생성자
    public Room(String roomCode) {
        this.roomCode = roomCode;
    }

    // 방 코드와 방장을 함께 지정하는 생성자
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

    public OffsetDateTime getCreatedAt() {
        return createdAt;
    }

    public void changeHost(UUID newHostUserId) {
        if (newHostUserId == null) {
            throw new IllegalArgumentException(
                    "새로운 방장 ID가 필요합니다."
            );
        }

        this.hostUserId = newHostUserId;
    }

    public void setHostUserId(UUID hostUserId) {
        this.hostUserId = hostUserId;
    }

    // 방 이름 조회
    public String getTitle() {
        return title;
    }

    // 방 이름 설정
    public void setTitle(String title) {
        this.title = title;
    }
}
