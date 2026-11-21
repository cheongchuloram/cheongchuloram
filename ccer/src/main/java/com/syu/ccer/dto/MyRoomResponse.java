package com.syu.ccer.dto;

import java.time.OffsetDateTime;

public record MyRoomResponse(
        Long roomId,
        String roomCode,
        OffsetDateTime joinedAt
) {
}