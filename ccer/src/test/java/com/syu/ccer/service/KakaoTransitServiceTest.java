package com.syu.ccer.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.header;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.queryParam;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withServerError;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import com.syu.ccer.config.RestClientConfig;
import com.syu.ccer.dto.TransitMeetingRequest;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.context.annotation.AnnotationConfigApplicationContext;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.ExpectedCount;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

class KakaoTransitServiceTest {
	private static final String ROUTE_RESPONSE = """
			{
			  "status": 200,
			  "properties": {},
			  "routes": [
				{
				  "properties": { "totalTime": 2918, "transfers": 0 },
				  "steps": []
				},
				{
				  "properties": { "totalTime": 3036, "transfers": 0 },
				  "steps": []
				},
				{
				  "properties": { "totalTime": 1978, "transfers": 2 },
				  "steps": [
					{
					  "properties": {
						"type": "WALKING",
						"time": 90,
						"distance": 350
					  }
					}
				  ]
				}
			  ]
			}
			""";

	private static final String NO_ROUTES_RESPONSE = """
			{
			  "status": "OK",
			  "properties": {},
			  "routes": []
			}
			""";

	@Test
	void registersRestClientBuilderBean() {
		try (var context = new AnnotationConfigApplicationContext(RestClientConfig.class)) {
			assertThat(context.getBean(RestClient.Builder.class)).isNotNull();
		}
	}

	@Test
	void parsesRoutesWithoutAssumingStatusIsTheStringOk() {
		RestClient.Builder builder = RestClient.builder().baseUrl("https://dapi.kakao.com");
		MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
		server.expect(ExpectedCount.manyTimes(), requestTo(org.hamcrest.Matchers.startsWith(
					"https://dapi.kakao.com/v2/routing/publictraffic?")))
				.andExpect(header("Authorization", "KakaoAK test-key"))
				.andExpect(queryParam("start_x", "127.0"))
				.andExpect(queryParam("start_y", "37.5"))
				.andRespond(withSuccess(ROUTE_RESPONSE, MediaType.APPLICATION_JSON));

		KakaoTransitService service = new KakaoTransitService(builder.build(), "test-key");
		TransitMeetingRequest request = new TransitMeetingRequest(List.of(
				new TransitMeetingRequest.MemberOrigin("A", 37.5, 127.0),
				new TransitMeetingRequest.MemberOrigin("B", 37.5, 127.0)));

		var recommendations = service.recommendMeetingPoints(request);

		assertThat(recommendations).hasSize(3);
		assertThat(recommendations).allSatisfy(point -> {
			assertThat(point.averageMinutes()).isEqualTo(33);
			assertThat(point.timeSpreadMinutes()).isZero();
			assertThat(point.memberTravelTimes()).hasSize(2).allSatisfy(member -> {
				assertThat(member.minutes()).isEqualTo(33);
				assertThat(member.transfers()).isEqualTo(2);
				assertThat(member.walkingDistanceMeters()).isEqualTo(350);
				assertThat(member.walkingTimeMinutes()).isEqualTo(2);
			});
		});
		server.verify();
	}

	@Test
	void reportsWhenKakaoReturnsNoRoutes() {
		RestClient.Builder builder = RestClient.builder().baseUrl("https://dapi.kakao.com");
		MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
		server.expect(ExpectedCount.manyTimes(), requestTo(org.hamcrest.Matchers.startsWith(
					"https://dapi.kakao.com/v2/routing/publictraffic?")))
				.andRespond(withSuccess(NO_ROUTES_RESPONSE, MediaType.APPLICATION_JSON));

		KakaoTransitService service = new KakaoTransitService(builder.build(), "test-key");
		TransitMeetingRequest request = new TransitMeetingRequest(List.of(
				new TransitMeetingRequest.MemberOrigin("A", 37.5, 127.0),
				new TransitMeetingRequest.MemberOrigin("B", 37.5, 127.0)));

		assertThatThrownBy(() -> service.recommendMeetingPoints(request))
				.isInstanceOf(IllegalStateException.class)
				.hasMessageContaining("모든 참가자가 대중교통으로 이동할 수 있는 서울 후보지를 찾지 못했습니다.");
		server.verify();
	}

	@Test
	void excludesOnlyTheCandidateMissingAValidMemberRoute() {
		RestClient.Builder builder = RestClient.builder().baseUrl("https://dapi.kakao.com");
		MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
		server.expect(ExpectedCount.once(), requestTo(org.hamcrest.Matchers.startsWith(
					"https://dapi.kakao.com/v2/routing/publictraffic?")))
				.andRespond(withSuccess(NO_ROUTES_RESPONSE, MediaType.APPLICATION_JSON));
		server.expect(ExpectedCount.manyTimes(), requestTo(org.hamcrest.Matchers.startsWith(
					"https://dapi.kakao.com/v2/routing/publictraffic?")))
				.andRespond(withSuccess(ROUTE_RESPONSE, MediaType.APPLICATION_JSON));

		KakaoTransitService service = new KakaoTransitService(builder.build(), "test-key");
		TransitMeetingRequest request = new TransitMeetingRequest(List.of(
				new TransitMeetingRequest.MemberOrigin("A", 37.5, 127.0),
				new TransitMeetingRequest.MemberOrigin("B", 37.5, 127.0)));

		assertThat(service.recommendMeetingPoints(request)).hasSize(3);
		server.verify();
	}

	@Test
	void reportsWhenKakaoRouteRequestFails() {
		RestClient.Builder builder = RestClient.builder().baseUrl("https://dapi.kakao.com");
		MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
		server.expect(ExpectedCount.times(2), requestTo(org.hamcrest.Matchers.startsWith(
					"https://dapi.kakao.com/v2/routing/publictraffic?")))
				.andRespond(withServerError());
		java.util.concurrent.atomic.AtomicInteger reservedCalls = new java.util.concurrent.atomic.AtomicInteger();
		KakaoTransitService service = new KakaoTransitService(
				builder.build(), "test-key", () -> {
					reservedCalls.incrementAndGet();
					return true;
				});
		TransitMeetingRequest request = new TransitMeetingRequest(List.of(
				new TransitMeetingRequest.MemberOrigin("A", 37.5, 127.0),
				new TransitMeetingRequest.MemberOrigin("B", 37.6, 127.1)));

		assertThatThrownBy(() -> service.recommendMeetingPoints(request))
				.isInstanceOf(IllegalStateException.class)
				.hasMessageContaining("카카오 대중교통 경로 조회에 실패했습니다.");
		assertThat(reservedCalls).hasValue(2);
		server.verify();
	}

	@Test
	void reportsWhenRoutePropertiesAreMissing() {
		RestClient.Builder builder = RestClient.builder().baseUrl("https://dapi.kakao.com");
		MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
		server.expect(ExpectedCount.once(), requestTo(org.hamcrest.Matchers.startsWith(
					"https://dapi.kakao.com/v2/routing/publictraffic?")))
				.andRespond(withSuccess("""
						{ "status": "OK", "routes": [{ "properties": {}, "steps": [] }] }
						""", MediaType.APPLICATION_JSON));

		KakaoTransitService service = new KakaoTransitService(builder.build(), "test-key");
		TransitMeetingRequest request = new TransitMeetingRequest(List.of(
				new TransitMeetingRequest.MemberOrigin("A", 37.5, 127.0),
				new TransitMeetingRequest.MemberOrigin("B", 37.6, 127.1)));

		assertThatThrownBy(() -> service.recommendMeetingPoints(request))
				.isInstanceOf(IllegalStateException.class)
				.hasMessageContaining("유효한 totalTime, transfers, steps 또는 도보 정보가 없습니다.");
		server.verify();
	}

	@Test
	void requiresKakaoRestApiKey() {
		KakaoTransitService service = new KakaoTransitService(RestClient.builder().build(), " ");
		TransitMeetingRequest request = new TransitMeetingRequest(List.of(
				new TransitMeetingRequest.MemberOrigin("A", 37.5, 127.0),
				new TransitMeetingRequest.MemberOrigin("B", 37.6, 127.1)));

		assertThatThrownBy(() -> service.recommendMeetingPoints(request))
				.isInstanceOf(IllegalStateException.class)
				.hasMessageContaining("KAKAO_REST_API_KEY");
	}
}
