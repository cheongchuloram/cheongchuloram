package com.syu.ccer.dto;

import java.time.OffsetDateTime;

public record CreateAppointmentRequest(
        String placeName,
        String address,
        Double latitude,
        Double longitude,
        OffsetDateTime scheduledAt,
        String memo
) {
}