
package com.syu.ccer.dto;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;

public record CoordinateRequest(

        @NotNull(message = "위도를 입력해주세요.")
        @DecimalMin("-90.0")
        @DecimalMax("90.0")
        Double latitude,

        @NotNull(message = "경도를 입력해주세요.")
        @DecimalMin("-180.0")
        @DecimalMax("180.0")
        Double longitude

) {
}
