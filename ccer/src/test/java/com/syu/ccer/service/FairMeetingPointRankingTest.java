package com.syu.ccer.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.syu.ccer.dto.TransitMeetingPoint;
import com.syu.ccer.dto.TransitMeetingPoint.MemberTravelTime;
import java.util.List;
import org.junit.jupiter.api.Test;

class FairMeetingPointRankingTest {
	@Test
	void ranksBalancedReasonableCandidateAheadOfShorterButUnfairAndUniformlyLongCandidates() {
		List<TransitMeetingPoint> candidates = List.of(
				meetingPoint("A", 10, 20, 30, 40, 50),
				meetingPoint("B", 28, 30, 32, 34, 36),
				meetingPoint("C", 40, 42, 44, 46, 48),
				meetingPoint("D", 5, 10, 15, 20, 70),
				meetingPoint("E", 55, 56, 57, 58, 59));

		List<String> previousSpreadRanking = candidates.stream()
				.sorted((left, right) -> Integer.compare(
						left.timeSpreadMinutes(), right.timeSpreadMinutes()))
				.map(TransitMeetingPoint::stationName)
				.toList();
		List<String> improvedRanking = KakaoTransitService.rankMeetingPoints(candidates).stream()
				.map(TransitMeetingPoint::stationName)
				.toList();

		assertThat(previousSpreadRanking).containsExactly("E", "B", "C", "A", "D");
		assertThat(improvedRanking).containsExactly("B", "C", "E", "A", "D");
	}

	@Test
	void handlesThreeFourAndFiveParticipants() {
		for (List<Integer> balancedTimes : List.of(
				List.of(28, 32, 34),
				List.of(28, 30, 32, 34),
				List.of(28, 30, 32, 34, 36))) {
			TransitMeetingPoint balanced = meetingPoint("balanced", balancedTimes);
			List<Integer> unevenTimes = java.util.stream.IntStream.range(0, balancedTimes.size())
					.map(index -> index == balancedTimes.size() - 1 ? 70 : 5 + index * 5)
					.boxed()
					.toList();
			TransitMeetingPoint uneven = meetingPoint("uneven", unevenTimes);

			assertThat(KakaoTransitService.rankMeetingPoints(List.of(uneven, balanced)))
					.extracting(TransitMeetingPoint::stationName)
					.containsExactly("balanced", "uneven");
		}
	}

	@Test
	void treatsTenMinutesAsWithinThePreferredGapAndRanksByAverage() {
		TransitMeetingPoint atThreshold = meetingPoint("at-threshold", 20, 30);
		TransitMeetingPoint belowThresholdButLonger = meetingPoint("longer", 30, 40);
		TransitMeetingPoint overThresholdWithShorterAverage = meetingPoint("over-threshold", 10, 21);

		assertThat(KakaoTransitService.rankMeetingPoints(
					List.of(overThresholdWithShorterAverage, belowThresholdButLonger, atThreshold)))
				.extracting(TransitMeetingPoint::stationName)
				.containsExactly("at-threshold", "longer", "over-threshold");
	}

	@Test
	void choosesSmallestGapFirstWhenNoCandidateMeetsPreferredGap() {
		TransitMeetingPoint widerGap = meetingPoint("wider", 10, 30, 50);
		TransitMeetingPoint smallestGap = meetingPoint("smallest", 60, 70, 80);

		assertThat(KakaoTransitService.rankMeetingPoints(List.of(widerGap, smallestGap)))
				.extracting(TransitMeetingPoint::stationName)
				.containsExactly("smallest", "wider");
	}

	@Test
	void rejectsCandidatesWithMissingOrInvalidParticipantTimes() {
		TransitMeetingPoint missingTimes = new TransitMeetingPoint(
				"missing", 0, 0, 0, 0, List.of());
		TransitMeetingPoint invalidTimes = meetingPoint("invalid", 0, 20);

		assertThatThrownBy(() -> KakaoTransitService.rankMeetingPoints(List.of(missingTimes)))
				.isInstanceOf(IllegalArgumentException.class)
				.hasMessageContaining("참여자별 이동시간이 누락");
		assertThatThrownBy(() -> KakaoTransitService.rankMeetingPoints(List.of(invalidTimes)))
				.isInstanceOf(IllegalArgumentException.class)
				.hasMessageContaining("참여자별 이동시간이 누락");
	}

	private static TransitMeetingPoint meetingPoint(String name, int... minutes) {
		return meetingPoint(name, java.util.Arrays.stream(minutes).boxed().toList());
	}

	private static TransitMeetingPoint meetingPoint(String name, List<Integer> minutes) {
		List<MemberTravelTime> memberTravelTimes = java.util.stream.IntStream.range(0, minutes.size())
				.mapToObj(index -> new MemberTravelTime("member-" + index, minutes.get(index)))
				.toList();
		int minimum = minutes.stream().mapToInt(Integer::intValue).min().orElseThrow();
		int maximum = minutes.stream().mapToInt(Integer::intValue).max().orElseThrow();
		int average = (int) Math.round(minutes.stream().mapToInt(Integer::intValue).average().orElseThrow());
		return new TransitMeetingPoint(name, 0, 0, average, maximum - minimum, memberTravelTimes);
	}
}
