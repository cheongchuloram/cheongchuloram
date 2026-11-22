package com.syu.ccer.dto;

import jakarta.validation.constraints.Size;

public record CreateRoomRequest(
        @Size(max = 50, message = "방 제목은 50자 이하로 입력해주세요.")
        String title
) {
}