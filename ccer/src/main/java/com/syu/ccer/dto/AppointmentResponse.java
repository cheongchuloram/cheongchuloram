package com.syu.ccer.dto;

import java.time.OffsetDateTime;
import java.util.UUID;

public record AppointmentResponse(
        Long id,
        Long roomId,
        String roomCode,
        UUID createdBy,
        String placeName,
        String address,
        Double latitude,
        Double longitude,
        OffsetDateTime scheduledAt,
        String memo,
        OffsetDateTime createdAt
) {
}