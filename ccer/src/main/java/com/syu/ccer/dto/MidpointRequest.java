
package com.syu.ccer.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.List;

public record MidpointRequest(

        @NotNull(message = "출발 위치 목록을 입력해주세요.")
        @Size(min = 2, max = 4,
                message = "출발 위치는 2개 이상 4개 이하로 입력해주세요.")
        List<@NotNull @Valid CoordinateRequest> locations

) {
}
