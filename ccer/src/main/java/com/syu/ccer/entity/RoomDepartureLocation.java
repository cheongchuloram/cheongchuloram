package com.syu.ccer.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "room_departure_locations")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class RoomDepartureLocation {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "room_id", nullable = false)
    private Long roomId;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Column(nullable = false)
    private Double latitude;

    @Column(nullable = false)
    private Double longitude;

    private String address;

    @Column(name = "place_name")
    private String placeName;

    @Column(name = "created_at")
    private OffsetDateTime createdAt;

    @Column(name = "updated_at")
    private OffsetDateTime updatedAt;

    public RoomDepartureLocation(
            Long roomId,
            UUID userId,
            Double latitude,
            Double longitude,
            String address,
            String placeName
    ) {
        this.roomId = roomId;
        this.userId = userId;
        updateLocation(latitude, longitude, address, placeName);
    }


    public void updateLocation(
            Double latitude,
            Double longitude,
            String address,
            String placeName
    ) {
        this.latitude = latitude;
        this.longitude = longitude;
        this.address = address;
        this.placeName = placeName;
    }


    @PrePersist
    void onCreate() {
        createdAt = OffsetDateTime.now();
        updatedAt = createdAt;
    }

    @PreUpdate
    void onUpdate() {
        updatedAt = OffsetDateTime.now();
    }
}