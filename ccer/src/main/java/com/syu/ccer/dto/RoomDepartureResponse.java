
package com.syu.ccer.dto;

import com.syu.ccer.entity.RoomDepartureLocation;

import java.time.OffsetDateTime;
import java.util.UUID;

public record RoomDepartureResponse(

        Long id,
        Long roomId,
        UUID userId,

        Double latitude,
        Double longitude,

        String address,
        String placeName,

        OffsetDateTime createdAt,
        OffsetDateTime updatedAt

) {

    public static RoomDepartureResponse from(
            RoomDepartureLocation location
    ) {
        return new RoomDepartureResponse(
                location.getId(),
                location.getRoomId(),
                location.getUserId(),
                location.getLatitude(),
                location.getLongitude(),
                location.getAddress(),
                location.getPlaceName(),
                location.getCreatedAt(),
                location.getUpdatedAt()
        );
    }
}
