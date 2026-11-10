package com.syu.ccer.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import com.syu.ccer.dto.TransitMeetingRequest;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.ExpectedCount;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;
import org.springframework.web.util.UriComponentsBuilder;

class KakaoTransitSearchExpansionTest {
	private static final String ROUTE_URL = "https://dapi.kakao.com/v2/routing/publictraffic?";

	@Test
	void searchesTwelveCandidatesWhenTheFirstEightHaveNoBalancedPlace() {
		RestClient.Builder builder = RestClient.builder().baseUrl("https://dapi.kakao.com");
		MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
		Map<String, Integer> destinationIndexes = new HashMap<>();
		AtomicInteger requestCount = new AtomicInteger();
		server.expect(ExpectedCount.manyTimes(), requestTo(org.hamcrest.Matchers.startsWith(ROUTE_URL)))
				.andRespond(request -> {
					requestCount.incrementAndGet();
					var query = UriComponentsBuilder.fromUri(request.getURI()).build().getQueryParams();
					String destination = query.getFirst("end_x") + "," + query.getFirst("end_y");
					int destinationIndex = destinationIndexes.computeIfAbsent(destination,
							ignored -> destinationIndexes.size());
					int seconds;
					if (destinationIndex < 8) {
						seconds = "127.0".equals(query.getFirst("start_x")) ? 600 : 2400;
					} else {
						seconds = 1800;
					}
					return withSuccess(routeResponse(seconds), MediaType.APPLICATION_JSON).createResponse(request);
				});

		KakaoTransitService service = new KakaoTransitService(builder.build(), "test-key");
		var results = service.recommendMeetingPoints(requestWithMembers(2));

		assertThat(destinationIndexes).hasSize(12);
		assertThat(requestCount).hasValue(24);
		assertThat(results).hasSize(3).allSatisfy(point -> assertThat(point.timeSpreadMinutes()).isZero());
		server.verify();
	}

	@Test
	void exploresAllFifteenCandidatesAndUsesSmallestGapAsFallback() {
		RestClient.Builder builder = RestClient.builder().baseUrl("https://dapi.kakao.com");
		MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
		Map<String, Integer> destinationIndexes = new HashMap<>();
		AtomicInteger requestCount = new AtomicInteger();
		server.expect(ExpectedCount.manyTimes(), requestTo(org.hamcrest.Matchers.startsWith(ROUTE_URL)))
				.andRespond(request -> {
					requestCount.incrementAndGet();
					var query = UriComponentsBuilder.fromUri(request.getURI()).build().getQueryParams();
					String destination = query.getFirst("end_x") + "," + query.getFirst("end_y");
					destinationIndexes.computeIfAbsent(destination, ignored -> destinationIndexes.size());
					int seconds = "127.0".equals(query.getFirst("start_x")) ? 600 : 2400;
					return withSuccess(routeResponse(seconds), MediaType.APPLICATION_JSON).createResponse(request);
				});

		KakaoTransitService service = new KakaoTransitService(builder.build(), "test-key");
		var results = service.recommendMeetingPoints(requestWithMembers(2));

		assertThat(destinationIndexes).hasSize(15);
		assertThat(requestCount).hasValue(30);
		assertThat(results).hasSize(3).allSatisfy(point -> assertThat(point.timeSpreadMinutes()).isEqualTo(30));
		server.verify();
	}

	@Test
	void keepsRequestCallsAtOrBelowSeventyFiveForEightParticipants() {
		RestClient.Builder builder = RestClient.builder().baseUrl("https://dapi.kakao.com");
		MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
		AtomicInteger requestCount = new AtomicInteger();
		server.expect(ExpectedCount.manyTimes(), requestTo(org.hamcrest.Matchers.startsWith(ROUTE_URL)))
				.andRespond(request -> {
					requestCount.incrementAndGet();
					var query = UriComponentsBuilder.fromUri(request.getURI()).build().getQueryParams();
					int memberIndex = (int) Math.round((Double.parseDouble(query.getFirst("start_x")) - 120) * 10);
					return withSuccess(routeResponse((600 + memberIndex * 600L)), MediaType.APPLICATION_JSON)
							.createResponse(request);
				});

		KakaoTransitService service = new KakaoTransitService(builder.build(), "test-key");
		var results = service.recommendMeetingPoints(requestWithMembers(8));

		assertThat(requestCount.get()).isEqualTo(72);
		assertThat(requestCount.get()).isLessThanOrEqualTo(75);
		assertThat(results).hasSize(3);
		server.verify();
	}

	@Test
	void reusesIdenticalOriginsWithinOneRecommendationRequest() {
		RestClient.Builder builder = RestClient.builder().baseUrl("https://dapi.kakao.com");
		MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
		AtomicInteger requestCount = new AtomicInteger();
		server.expect(ExpectedCount.manyTimes(), requestTo(org.hamcrest.Matchers.startsWith(ROUTE_URL)))
				.andRespond(request -> {
					requestCount.incrementAndGet();
					return withSuccess(routeResponse(1800), MediaType.APPLICATION_JSON).createResponse(request);
				});
		TransitMeetingRequest request = new TransitMeetingRequest(List.of(
					new TransitMeetingRequest.MemberOrigin("A", 37.5, 127.0),
					new TransitMeetingRequest.MemberOrigin("B", 37.5, 127.0)));

		var results = new KakaoTransitService(builder.build(), "test-key").recommendMeetingPoints(request);

		assertThat(requestCount.get()).isEqualTo(8);
		assertThat(results).hasSize(3);
		assertThat(results.getFirst().memberTravelTimes()).extracting("name").containsExactly("A", "B");
		server.verify();
	}

	@Test
	void returnsOnlyCompleteCandidatesWhenTheDailyBudgetRunsOut() {
		RestClient.Builder builder = RestClient.builder().baseUrl("https://dapi.kakao.com");
		MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
		AtomicInteger requestCount = new AtomicInteger();
		server.expect(ExpectedCount.manyTimes(), requestTo(org.hamcrest.Matchers.startsWith(ROUTE_URL)))
				.andRespond(request -> {
					requestCount.incrementAndGet();
					var query = UriComponentsBuilder.fromUri(request.getURI()).build().getQueryParams();
					int seconds = "127.0".equals(query.getFirst("start_x")) ? 600 : 2400;
					return withSuccess(routeResponse(seconds), MediaType.APPLICATION_JSON).createResponse(request);
				});
		AtomicInteger reservations = new AtomicInteger();
		KakaoTransitService service = new KakaoTransitService(builder.build(), "test-key",
				() -> reservations.getAndIncrement() < 4);

		var results = service.recommendMeetingPoints(requestWithMembers(2));

		assertThat(requestCount.get()).isEqualTo(4);
		assertThat(results).hasSize(2).allSatisfy(point -> assertThat(point.memberTravelTimes()).hasSize(2));
		server.verify();
	}

	@Test
	void reportsQuotaExhaustionWhenNoCompleteCandidateCouldBeEvaluated() {
		KakaoTransitService service = new KakaoTransitService(
				RestClient.builder().baseUrl("https://dapi.kakao.com").build(), "test-key", () -> false);

		assertThatThrownBy(() -> service.recommendMeetingPoints(requestWithMembers(2)))
				.isInstanceOf(KakaoApiQuotaExceededException.class)
				.hasMessageContaining("일일 내부 호출 예산");
	}

	@Test
	void concurrentRecommendationsShareOneDailyBudget() throws Exception {
		RestClient.Builder builder = RestClient.builder().baseUrl("https://dapi.kakao.com");
		MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
		AtomicInteger requestCount = new AtomicInteger();
		server.expect(ExpectedCount.manyTimes(), requestTo(org.hamcrest.Matchers.startsWith(ROUTE_URL)))
				.andRespond(request -> {
					requestCount.incrementAndGet();
					return withSuccess(routeResponse(1800), MediaType.APPLICATION_JSON).createResponse(request);
				});
		AtomicInteger reservedCalls = new AtomicInteger();
		KakaoApiCallBudget sharedBudget = () -> tryReserve(reservedCalls, 20);
		ExecutorService executor = Executors.newFixedThreadPool(5);
		try {
			List<Future<?>> requests = new ArrayList<>();
			for (int index = 0; index < 5; index++) {
				requests.add(executor.submit(() -> {
					try {
						new KakaoTransitService(builder.build(), "test-key", sharedBudget)
								.recommendMeetingPoints(requestWithMembers(2));
					} catch (KakaoApiQuotaExceededException ignored) {
						return;
					}
				}));
			}
			for (Future<?> request : requests) {
				request.get();
			}
		} finally {
			executor.shutdownNow();
		}

		assertThat(reservedCalls).hasValue(20);
		assertThat(requestCount).hasValue(20);
		server.verify();
	}

	@Test
	void supportsThreeFourAndFiveParticipants() {
		RestClient.Builder builder = RestClient.builder().baseUrl("https://dapi.kakao.com");
		MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
		AtomicInteger requestCount = new AtomicInteger();
		server.expect(ExpectedCount.manyTimes(), requestTo(org.hamcrest.Matchers.startsWith(ROUTE_URL)))
				.andRespond(request -> {
					requestCount.incrementAndGet();
					return withSuccess(routeResponse(1800), MediaType.APPLICATION_JSON).createResponse(request);
				});

		for (int memberCount : List.of(3, 4, 5)) {
			int before = requestCount.get();
			var results = new KakaoTransitService(builder.build(), "test-key")
					.recommendMeetingPoints(requestWithMembers(memberCount));
			assertThat(results).hasSize(3);
			assertThat(requestCount.get() - before).isEqualTo(memberCount * 8);
		}
		server.verify();
	}

	private static boolean tryReserve(AtomicInteger reservedCalls, int maximum) {
		int current;
		do {
			current = reservedCalls.get();
			if (current >= maximum) {
				return false;
			}
		} while (!reservedCalls.compareAndSet(current, current + 1));
		return true;
	}

	private static TransitMeetingRequest requestWithMembers(int count) {
		List<TransitMeetingRequest.MemberOrigin> members = new ArrayList<>();
		for (int index = 0; index < count; index++) {
			members.add(new TransitMeetingRequest.MemberOrigin(
					"member-" + index, 37.5 + index * 0.01, 127.0 + index));
		}
		return new TransitMeetingRequest(members);
	}

	private static String routeResponse(long seconds) {
		return """
				{"status":200,"routes":[{"properties":{"totalTime":%d,"transfers":0},"steps":[]}]}
				""".formatted(seconds);
	}
}
