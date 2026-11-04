package com.syu.ccer.dto;

import java.util.List;

public record TransitMeetingPoint(
		String stationName,
		double lat,
		double lng,
		int averageMinutes,
		int timeSpreadMinutes,
		List<MemberTravelTime> memberTravelTimes) {

	public record MemberTravelTime(String name, int minutes) {
	}
}
