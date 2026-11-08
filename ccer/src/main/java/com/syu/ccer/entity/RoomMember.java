
package com.syu.ccer.entity;

import jakarta.persistence.*;
import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "room_members")
public class RoomMember {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "room_id", nullable = false)
    private Long roomId;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Column(name = "joined_at",
            insertable = false, updatable = false)
    private OffsetDateTime joinedAt;

    protected RoomMember() {
    }

    public RoomMember(Long roomId, UUID userId) {
        this.roomId = roomId;
        this.userId = userId;
    }

    public Long getId() {
        return id;
    }

    public Long getRoomId() {
        return roomId;
    }

    public UUID getUserId() {
        return userId;
    }

    public OffsetDateTime getJoinedAt() {
        return joinedAt;
    }
}
