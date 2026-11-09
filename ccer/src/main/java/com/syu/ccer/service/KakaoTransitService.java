package com.syu.ccer.service;

import tools.jackson.databind.JsonNode;
import com.syu.ccer.dto.TransitMeetingPoint;
import com.syu.ccer.dto.TransitMeetingPoint.MemberTravelTime;
import com.syu.ccer.dto.TransitMeetingRequest;
import com.syu.ccer.dto.TransitMeetingRequest.MemberOrigin;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

@Service
public class KakaoTransitService {
	private static final int CANDIDATE_COUNT = 5;
	private static final int PREFERRED_MAX_TIME_GAP_MINUTES = 15;
	private static final int MAX_TRAVEL_TIME_MINUTES = 45;
	private static final double MEAN_WEIGHT = 0.15;
	private static final double STANDARD_DEVIATION_WEIGHT = 0.45;
	private static final double TIME_GAP_WEIGHT = 0.40;
	private static final double MAX_TRAVEL_PENALTY_PER_MINUTE = 0.5;
	private static final List<MeetingStation> SEOUL_STATIONS = List.of(
			new MeetingStation("서울역", 37.5547, 126.9707),
			new MeetingStation("시청역", 37.5657, 126.9779),
			new MeetingStation("종로3가역", 37.5710, 126.9918),
			new MeetingStation("홍대입구역", 37.5572, 126.9245),
			new MeetingStation("여의도역", 37.5219, 126.9243),
			new MeetingStation("용산역", 37.5299, 126.9648),
			new MeetingStation("왕십리역", 37.5615, 127.0381),
			new MeetingStation("동대문역사문화공원역", 37.5657, 127.0095),
			new MeetingStation("강남역", 37.4979, 127.0276),
			new MeetingStation("사당역", 37.4765, 126.9816),
			new MeetingStation("고속터미널역", 37.5048, 127.0049),
			new MeetingStation("잠실역", 37.5133, 127.1001));

	private final RestClient restClient;
	private final String apiKey;

	@Autowired
	public KakaoTransitService(
			RestClient.Builder restClientBuilder,
			@Value("${kakao.maps.rest-api-key:}") String apiKey) {
		this(createRestClient(restClientBuilder), apiKey);
	}

	private static RestClient createRestClient(RestClient.Builder restClientBuilder) {
		SimpleClientHttpRequestFactory requestFactory = new SimpleClientHttpRequestFactory();
		requestFactory.setConnectTimeout(Duration.ofSeconds(5));
		requestFactory.setReadTimeout(Duration.ofSeconds(12));
		return restClientBuilder
				.baseUrl("https://dapi.kakao.com")
				.requestFactory(requestFactory)
				.build();
	}

	KakaoTransitService(RestClient restClient, String apiKey) {
		this.restClient = restClient;
		this.apiKey = apiKey;
	}

	public List<TransitMeetingPoint> recommendMeetingPoints(TransitMeetingRequest request) {
		if (apiKey == null || apiKey.isBlank()) {
			throw new IllegalStateException("백엔드 KAKAO_REST_API_KEY 환경변수를 설정해 주세요.");
		}

		List<MemberOrigin> members = request.members();
		double centerLat = members.stream().mapToDouble(MemberOrigin::lat).average().orElseThrow();
		double centerLng = members.stream().mapToDouble(MemberOrigin::lng).average().orElseThrow();
		List<MeetingStation> candidates = SEOUL_STATIONS.stream()
				.sorted(Comparator.comparingDouble(station -> distanceSquared(
						centerLat, centerLng, station.lat(), station.lng())))
				.limit(CANDIDATE_COUNT)
				.toList();

		List<TransitMeetingPoint> evaluated = new ArrayList<>();
		for (MeetingStation candidate : candidates) {
			List<MemberTravelTime> travelTimes = new ArrayList<>();
			boolean reachableByEveryone = true;
			for (MemberOrigin member : members) {
				Optional<MemberTravelTime> travelTime = findTravelTime(member, candidate);
				if (travelTime.isEmpty()) {
					reachableByEveryone = false;
					break;
				}
				travelTimes.add(travelTime.get());
			}

			if (reachableByEveryone) {
				int minimum = travelTimes.stream().mapToInt(MemberTravelTime::minutes).min().orElseThrow();
				int maximum = travelTimes.stream().mapToInt(MemberTravelTime::minutes).max().orElseThrow();
				int average = (int) Math.round(travelTimes.stream()
						.mapToInt(MemberTravelTime::minutes)
						.average()
						.orElseThrow());
				evaluated.add(new TransitMeetingPoint(
						candidate.name(), candidate.lat(), candidate.lng(), average,
						maximum - minimum, List.copyOf(travelTimes)));
			}
		}

		if (evaluated.isEmpty()) {
			throw new IllegalStateException("모든 참가자가 대중교통으로 이동할 수 있는 서울 후보지를 찾지 못했습니다.");
		}

		return rankMeetingPoints(evaluated);
	}

	static List<TransitMeetingPoint> rankMeetingPoints(List<TransitMeetingPoint> meetingPoints) {
		return meetingPoints.stream()
				.map(KakaoTransitService::scoreMeetingPoint)
				.sorted(Comparator
						.comparingInt((ScoredMeetingPoint scored) ->
								scored.timeGapMinutes() <= PREFERRED_MAX_TIME_GAP_MINUTES ? 0 : 1)
						.thenComparingInt(scored -> scored.timeGapMinutes() <= PREFERRED_MAX_TIME_GAP_MINUTES
								? 0 : scored.timeGapMinutes())
						.thenComparingDouble(ScoredMeetingPoint::fairScore)
						.thenComparingInt(ScoredMeetingPoint::maximumMinutes)
						.thenComparingDouble(ScoredMeetingPoint::meanMinutes))
				.map(ScoredMeetingPoint::meetingPoint)
				.toList();
	}

	private static ScoredMeetingPoint scoreMeetingPoint(TransitMeetingPoint meetingPoint) {
		List<MemberTravelTime> travelTimes = meetingPoint.memberTravelTimes();
		if (travelTimes == null || travelTimes.isEmpty()
				|| travelTimes.stream().anyMatch(travelTime ->
						travelTime == null || travelTime.minutes() <= 0)) {
			throw new IllegalArgumentException("후보 장소의 참여자별 이동시간이 누락되었거나 올바르지 않습니다.");
		}

		double meanMinutes = travelTimes.stream()
				.mapToInt(MemberTravelTime::minutes)
				.average()
				.orElseThrow();
		double variance = travelTimes.stream()
				.mapToDouble(travelTime -> Math.pow(travelTime.minutes() - meanMinutes, 2))
				.average()
				.orElseThrow();
		double standardDeviation = Math.sqrt(variance);
		int minimumMinutes = travelTimes.stream().mapToInt(MemberTravelTime::minutes).min().orElseThrow();
		int maximumMinutes = travelTimes.stream().mapToInt(MemberTravelTime::minutes).max().orElseThrow();
		int timeGapMinutes = maximumMinutes - minimumMinutes;
		double maxTravelPenalty = Math.max(0, maximumMinutes - MAX_TRAVEL_TIME_MINUTES)
				* MAX_TRAVEL_PENALTY_PER_MINUTE;
		double fairScore = meanMinutes * MEAN_WEIGHT
				+ standardDeviation * STANDARD_DEVIATION_WEIGHT
				+ timeGapMinutes * TIME_GAP_WEIGHT
				+ maxTravelPenalty;

		return new ScoredMeetingPoint(meetingPoint, meanMinutes, maximumMinutes, timeGapMinutes, fairScore);
	}

	private record ScoredMeetingPoint(
			TransitMeetingPoint meetingPoint,
			double meanMinutes,
			int maximumMinutes,
			int timeGapMinutes,
			double fairScore) {
	}

	private Optional<MemberTravelTime> findTravelTime(MemberOrigin origin, MeetingStation destination) {
		try {
			JsonNode response = restClient.get()
					.uri(uriBuilder -> uriBuilder
							.path("/v2/routing/publictraffic")
							.queryParam("start_x", origin.lng())
							.queryParam("start_y", origin.lat())
							.queryParam("end_x", destination.lng())
							.queryParam("end_y", destination.lat())
							.build())
					.header("Authorization", "KakaoAK " + apiKey)
					.retrieve()
					.body(JsonNode.class);

			if (response == null || !response.hasNonNull("status")
					|| response.path("status").asText().isBlank()) {
				throw new IllegalStateException("카카오 대중교통 경로 응답에 status 필드가 없습니다.");
			}

			JsonNode routes = response.path("routes");
			if (!routes.isArray()) {
				throw new IllegalStateException("카카오 대중교통 경로 응답에 routes 목록이 없습니다.");
			}
			if (routes.isEmpty()) {
				return Optional.empty();
			}

			long shortestTimeSeconds = Long.MAX_VALUE;
			int shortestTransfers = 0;
			long shortestWalkingTimeSeconds = 0;
			long shortestWalkingDistanceMeters = 0;
			boolean foundValidRoute = false;
			for (JsonNode route : routes) {
				JsonNode properties = route.path("properties");
				JsonNode totalTime = properties.path("totalTime");
				JsonNode transfers = properties.path("transfers");
				JsonNode steps = route.path("steps");
				if (!totalTime.canConvertToLong() || totalTime.asLong() <= 0
						|| !transfers.canConvertToInt() || transfers.asInt() < 0
						|| !steps.isArray() || totalTime.asLong() >= shortestTimeSeconds) {
					continue;
				}

				long walkingTimeSeconds = 0;
				long walkingDistanceMeters = 0;
				boolean validWalkingDetails = true;
				for (JsonNode step : steps) {
					JsonNode stepProperties = step.path("properties");
					if ("WALKING".equals(stepProperties.path("type").asText())) {
						JsonNode time = stepProperties.path("time");
						JsonNode distance = stepProperties.path("distance");
						if (!time.canConvertToLong() || time.asLong() < 0
								|| !distance.canConvertToLong() || distance.asLong() < 0) {
							validWalkingDetails = false;
							break;
						}
						walkingTimeSeconds += time.asLong();
						walkingDistanceMeters += distance.asLong();
					}
				}

				if (validWalkingDetails) {
					foundValidRoute = true;
					shortestTimeSeconds = totalTime.asLong();
					shortestTransfers = transfers.asInt();
					shortestWalkingTimeSeconds = walkingTimeSeconds;
					shortestWalkingDistanceMeters = walkingDistanceMeters;
				}
			}
			if (!foundValidRoute) {
				throw new IllegalStateException(
						"카카오 대중교통 경로 응답에 유효한 totalTime, transfers, steps 또는 도보 정보가 없습니다.");
			}

			return Optional.of(new MemberTravelTime(
					origin.name(),
					toMinutes(shortestTimeSeconds),
					shortestTransfers,
					Math.toIntExact(shortestWalkingDistanceMeters),
					toMinutes(shortestWalkingTimeSeconds)));
		} catch (RestClientException exception) {
			throw new IllegalStateException(
					"카카오 대중교통 경로 조회에 실패했습니다. REST API 키, 쿼터, 네트워크를 확인해 주세요.",
					exception);
		}
	}

	private static int toMinutes(long seconds) {
		return Math.toIntExact((seconds + 59) / 60);
	}

	private static double distanceSquared(double lat1, double lng1, double lat2, double lng2) {
		double adjustedLng = (lng1 - lng2) * Math.cos(Math.toRadians((lat1 + lat2) / 2));
		double latDifference = lat1 - lat2;
		return latDifference * latDifference + adjustedLng * adjustedLng;
	}

	private record MeetingStation(String name, double lat, double lng) {
	}
}
