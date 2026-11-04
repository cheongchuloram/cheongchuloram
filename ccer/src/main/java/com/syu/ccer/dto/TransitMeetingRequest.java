package com.syu.ccer.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;

public record TransitMeetingRequest(
		@NotEmpty(message = "참가자 출발 위치가 필요합니다.")
		@Size(min = 2, max = 8, message = "참가자는 2명 이상 8명 이하로 계산할 수 있습니다.")
		List<@Valid MemberOrigin> members) {

	public record MemberOrigin(
			@NotBlank(message = "참가자 이름이 필요합니다.")
			@Size(max = 60, message = "참가자 이름은 60자 이하여야 합니다.")
			String name,
			@NotNull(message = "위도가 필요합니다.")
			@DecimalMin(value = "-90.0", message = "위도 범위가 올바르지 않습니다.")
			@DecimalMax(value = "90.0", message = "위도 범위가 올바르지 않습니다.")
			Double lat,
			@NotNull(message = "경도가 필요합니다.")
			@DecimalMin(value = "-180.0", message = "경도 범위가 올바르지 않습니다.")
			@DecimalMax(value = "180.0", message = "경도 범위가 올바르지 않습니다.")
			Double lng) {
	}
}
