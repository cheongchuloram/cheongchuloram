package com.syu.ccer.service;

import tools.jackson.databind.JsonNode;
import com.syu.ccer.dto.TransitMeetingPoint;
import com.syu.ccer.dto.TransitMeetingPoint.MemberTravelTime;
import com.syu.ccer.dto.TransitMeetingRequest;
import com.syu.ccer.dto.TransitMeetingRequest.MemberOrigin;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;

@Service
public class KakaoTransitService {
	private static final Logger LOGGER = LoggerFactory.getLogger(KakaoTransitService.class);
	private static final int RECOMMENDATION_COUNT = 3;
	private static final int[] SEARCH_STAGE_SIZES = { 8, 4, 3 };
	private static final int BASE_CANDIDATE_POOL_SIZE = 12;
	private static final int FIRST_EXPANSION_POOL_SIZE = 8;
	private static final int MAX_CANDIDATE_COUNT = 15;
	private static final int MAX_REQUEST_API_CALLS = 75;
	private static final int PREFERRED_MAX_TIME_GAP_MINUTES = 10;
	private static final int MAX_PREFERRED_AVERAGE_MINUTES = 45;
	private static final int MAX_RETRIES = 1;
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
			new MeetingStation("잠실역", 37.5133, 127.1001),
			new MeetingStation("을지로입구역", 37.5660, 126.9827),
			new MeetingStation("종각역", 37.5704, 126.9831),
			new MeetingStation("신촌역", 37.5551, 126.9369),
			new MeetingStation("합정역", 37.5496, 126.9139),
			new MeetingStation("건대입구역", 37.5404, 127.0693),
			new MeetingStation("신도림역", 37.5088, 126.8913),
			new MeetingStation("선릉역", 37.5045, 127.0490),
			new MeetingStation("잠실새내역", 37.5110, 127.0860),
			new MeetingStation("성수역", 37.5446, 127.0557),
			new MeetingStation("압구정로데오역", 37.5272, 127.0404),
			new MeetingStation("명동역", 37.5609, 126.9860),
			new MeetingStation("이태원역", 37.5345, 126.9946),
			new MeetingStation("구로디지털단지역", 37.4853, 126.9015),
			new MeetingStation("노량진역", 37.5134, 126.9420),
			new MeetingStation("오목교역", 37.5245, 126.8750),
			new MeetingStation("미아사거리역", 37.6133, 127.0300),
			new MeetingStation("연신내역", 37.6190, 126.9210),
			new MeetingStation("공덕역", 37.5441, 126.9516),
			new MeetingStation("청량리역", 37.5800, 127.0473),
			new MeetingStation("강변역", 37.5351, 127.0947),
			new MeetingStation("동대문역", 37.5714, 127.0097),
			new MeetingStation("신당역", 37.5657, 127.0175),
			new MeetingStation("교대역", 37.4934, 127.0140),
			new MeetingStation("삼각지역", 37.5347, 126.9730),
			new MeetingStation("불광역", 37.6105, 126.9290),
			new MeetingStation("신설동역", 37.5761, 127.0247));

	private static RestClient createRestClient(RestClient.Builder restClientBuilder) {
		SimpleClientHttpRequestFactory requestFactory = new SimpleClientHttpRequestFactory();
		requestFactory.setConnectTimeout(Duration.ofSeconds(5));
		requestFactory.setReadTimeout(Duration.ofSeconds(12));
		return restClientBuilder
				.baseUrl("https://dapi.kakao.com")
				.requestFactory(requestFactory)
				.build();
	}

	private final RestClient restClient;
	private final String apiKey;
	private final KakaoApiCallBudget callBudget;

	@Autowired
	public KakaoTransitService(
			RestClient.Builder restClientBuilder,
			@Value("${kakao.maps.rest-api-key:}") String apiKey,
			KakaoApiCallBudget callBudget) {
		this(createRestClient(restClientBuilder), apiKey, callBudget);
	}

	KakaoTransitService(RestClient restClient, String apiKey) {
		this(restClient, apiKey, () -> true);
	}

	KakaoTransitService(RestClient restClient, String apiKey, KakaoApiCallBudget callBudget) {
		this.restClient = restClient;
		this.apiKey = apiKey;
		this.callBudget = callBudget;
	}

	public List<TransitMeetingPoint> recommendMeetingPoints(TransitMeetingRequest request) {
		if (apiKey == null || apiKey.isBlank()) {
			throw new IllegalStateException("백엔드 KAKAO_REST_API_KEY 환경변수를 설정해 주세요.");
		}

		List<MemberOrigin> members = request.members();
		int candidateLimit = Math.min(MAX_CANDIDATE_COUNT, MAX_REQUEST_API_CALLS / members.size());
		double centerLat = members.stream().mapToDouble(MemberOrigin::lat).average().orElseThrow();
		double centerLng = members.stream().mapToDouble(MemberOrigin::lng).average().orElseThrow();
		Comparator<MeetingStation> byDistance = Comparator.comparingDouble(station ->
				distanceSquared(centerLat, centerLng, station.lat(), station.lng()));
		List<List<MeetingStation>> candidateStages = new ArrayList<>();
		int[] candidatePoolSizes = {
				BASE_CANDIDATE_POOL_SIZE,
				FIRST_EXPANSION_POOL_SIZE,
				SEOUL_STATIONS.size() - BASE_CANDIDATE_POOL_SIZE - FIRST_EXPANSION_POOL_SIZE
		};
		int remainingCandidates = candidateLimit;
		int poolStart = 0;
		for (int stageIndex = 0; stageIndex < SEARCH_STAGE_SIZES.length; stageIndex++) {
			int stageSize = SEARCH_STAGE_SIZES[stageIndex];
			int poolEnd = Math.min(poolStart + candidatePoolSizes[stageIndex], SEOUL_STATIONS.size());
			int selectedCount = Math.min(stageSize, remainingCandidates);
			if (selectedCount == 0) {
				break;
			}
			List<MeetingStation> stageCandidates = SEOUL_STATIONS.subList(poolStart, poolEnd).stream()
					.distinct()
					.sorted(byDistance)
					.limit(selectedCount)
					.toList();
			candidateStages.add(stageCandidates);
			remainingCandidates -= stageCandidates.size();
			poolStart = poolEnd;
		}

		List<TransitMeetingPoint> evaluated = new ArrayList<>();
		Map<RouteKey, Optional<RouteMetrics>> routeCache = new HashMap<>();
		RequestUsage usage = new RequestUsage();
		boolean quotaLimitReached = false;
		try {
			for (List<MeetingStation> stageCandidates : candidateStages) {
				for (MeetingStation candidate : stageCandidates) {
					List<MemberTravelTime> travelTimes = new ArrayList<>();
					boolean reachableByEveryone = true;
					for (MemberOrigin member : members) {
						RouteKey routeKey = RouteKey.of(member, candidate);
						Optional<RouteMetrics> route = routeCache.computeIfAbsent(routeKey,
								ignored -> findRoute(member, candidate, usage));
						if (route.isEmpty()) {
							reachableByEveryone = false;
							break;
						}
						travelTimes.add(route.get().toMemberTravelTime(member.name()));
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

				if (hasReasonableBalancedCandidate(evaluated)) {
					break;
				}
			}
		} catch (KakaoApiQuotaExceededException exception) {
			quotaLimitReached = true;
			if (evaluated.isEmpty()) {
				throw exception;
			}
		} finally {
			LOGGER.info("Kakao transit recommendation usage: calls={}, failures={}, retries={}, results={}, quotaLimitReached={}",
					usage.calls, usage.failures, usage.retries, evaluated.size(), quotaLimitReached);
		}

		if (evaluated.isEmpty()) {
			throw new IllegalStateException("모든 참가자가 대중교통으로 이동할 수 있는 서울 후보지를 찾지 못했습니다.");
		}

		return rankMeetingPoints(evaluated).stream()
				.limit(RECOMMENDATION_COUNT)
				.toList();
	}

	private static boolean hasReasonableBalancedCandidate(List<TransitMeetingPoint> points) {
		return points.stream().anyMatch(point -> point.timeSpreadMinutes() <= PREFERRED_MAX_TIME_GAP_MINUTES
				&& point.averageMinutes() <= MAX_PREFERRED_AVERAGE_MINUTES);
	}

	static List<TransitMeetingPoint> rankMeetingPoints(List<TransitMeetingPoint> meetingPoints) {
		return meetingPoints.stream()
				.map(KakaoTransitService::scoreMeetingPoint)
				.sorted(Comparator
						.comparingInt((ScoredMeetingPoint scored) ->
								scored.timeGapMinutes() <= PREFERRED_MAX_TIME_GAP_MINUTES ? 0 : 1)
						.thenComparingInt(scored -> scored.timeGapMinutes() <= PREFERRED_MAX_TIME_GAP_MINUTES
								? 0 : scored.timeGapMinutes())
						.thenComparingDouble(ScoredMeetingPoint::meanMinutes)
						.thenComparingInt(ScoredMeetingPoint::maximumMinutes))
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
		int minimumMinutes = travelTimes.stream().mapToInt(MemberTravelTime::minutes).min().orElseThrow();
		int maximumMinutes = travelTimes.stream().mapToInt(MemberTravelTime::minutes).max().orElseThrow();
		return new ScoredMeetingPoint(meetingPoint, meanMinutes, maximumMinutes, maximumMinutes - minimumMinutes);
	}

	private record ScoredMeetingPoint(
			TransitMeetingPoint meetingPoint,
		double meanMinutes,
		int maximumMinutes,
		int timeGapMinutes) {
	}

	private Optional<RouteMetrics> findRoute(
			MemberOrigin origin,
			MeetingStation destination,
			RequestUsage usage) {
		for (int attempt = 0; attempt <= MAX_RETRIES; attempt++) {
			if (usage.calls >= MAX_REQUEST_API_CALLS) {
				throw new KakaoApiQuotaExceededException(
						"추천 1회당 카카오 API 호출 한도에 도달해 계산을 중단했습니다.");
			}
			if (!callBudget.tryReserveCall()) {
				throw new KakaoApiQuotaExceededException(
						"카카오 API 일일 내부 호출 예산에 도달해 추천 계산을 중단했습니다.");
			}
			usage.calls++;

			try {
				return parseRoute(origin, destination);
			} catch (RestClientException exception) {
				usage.failures++;
				if (attempt < MAX_RETRIES && isRetryable(exception)) {
					usage.retries++;
					continue;
				}
				throw new IllegalStateException(
						"카카오 대중교통 경로 조회에 실패했습니다. REST API 키, 쿼터, 네트워크를 확인해 주세요.",
						exception);
			}
		}
		throw new IllegalStateException("카카오 대중교통 경로 조회 재시도에 실패했습니다.");
	}

	private Optional<RouteMetrics> parseRoute(MemberOrigin origin, MeetingStation destination) {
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

		return Optional.of(new RouteMetrics(
				toMinutes(shortestTimeSeconds),
				shortestTransfers,
				Math.toIntExact(shortestWalkingDistanceMeters),
				toMinutes(shortestWalkingTimeSeconds)));
	}

	private static boolean isRetryable(RestClientException exception) {
		return exception instanceof ResourceAccessException
				|| exception instanceof RestClientResponseException responseException
						&& responseException.getStatusCode().is5xxServerError();
	}

	private record RouteMetrics(int minutes, int transfers, int walkingDistanceMeters, int walkingTimeMinutes) {
		MemberTravelTime toMemberTravelTime(String name) {
			return new MemberTravelTime(name, minutes, transfers, walkingDistanceMeters, walkingTimeMinutes);
		}
	}

	private record RouteKey(double originLat, double originLng, double destinationLat, double destinationLng) {
		static RouteKey of(MemberOrigin origin, MeetingStation destination) {
			return new RouteKey(normalizeZero(origin.lat()), normalizeZero(origin.lng()),
					destination.lat(), destination.lng());
		}

		private static double normalizeZero(double coordinate) {
			return coordinate == 0 ? 0 : coordinate;
		}
	}

	private static final class RequestUsage {
		private int calls;
		private int failures;
		private int retries;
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
