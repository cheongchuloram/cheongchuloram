package com.syu.ccer.dto;

import java.util.UUID;

public record RoomMemberResponse(
        UUID userId,
        String nickname,
        String address,
        Double lat,
        Double lng,
        boolean hasOrigin,
        boolean me,
        boolean isHost
) {
}