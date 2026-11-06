package com.syu.ccer.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.queryParam;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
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

class OdsayTransitServiceTest {
	private static final String ROUTE_RESPONSE = """
			{
			  "result": {
				"path": [
				  { "info": { "totalTime": 24 } }
				]
			  }
			}
			""";

	@Test
	void springCanInstantiateServiceWithMultipleConstructors() {
		try (var context = new AnnotationConfigApplicationContext()) {
			context.register(RestClientConfig.class, OdsayTransitService.class);
			context.refresh();

			assertThat(context.getBean(OdsayTransitService.class)).isNotNull();
			assertThat(context.getBean(RestClient.Builder.class)).isNotNull();
		}
	}

	@Test
	void ranksSeoulCandidatesUsingTravelTimeSpread() {
		RestClient.Builder builder = RestClient.builder();
		MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
		server.expect(ExpectedCount.manyTimes(), requestTo(org.hamcrest.Matchers.startsWith(
						"https://api.odsay.com/v1/api/searchPubTransPathT?")))
				.andExpect(queryParam("apiKey", "test-key"))
				.andExpect(queryParam("SX", "127.0"))
				.andExpect(queryParam("SY", "37.5"))
				.andRespond(withSuccess(ROUTE_RESPONSE, MediaType.APPLICATION_JSON));

		OdsayTransitService service = new OdsayTransitService(
				builder.baseUrl("https://api.odsay.com").build(), "test-key");
		TransitMeetingRequest request = new TransitMeetingRequest(List.of(
				new TransitMeetingRequest.MemberOrigin("A", 37.5, 127.0),
				new TransitMeetingRequest.MemberOrigin("B", 37.5, 127.0)));

		var recommendations = service.recommendMeetingPoints(request);

		assertThat(recommendations).hasSize(5);
		assertThat(recommendations).allSatisfy(point -> {
			assertThat(point.averageMinutes()).isEqualTo(24);
			assertThat(point.timeSpreadMinutes()).isZero();
			assertThat(point.memberTravelTimes()).hasSize(2);
		});
		server.verify();
	}

	@Test
	void requiresAnOdsayApiKey() {
		OdsayTransitService service = new OdsayTransitService(
				RestClient.builder(), " ");
		TransitMeetingRequest request = new TransitMeetingRequest(List.of(
				new TransitMeetingRequest.MemberOrigin("A", 37.5, 127.0),
				new TransitMeetingRequest.MemberOrigin("B", 37.6, 127.1)));

		assertThatThrownBy(() -> service.recommendMeetingPoints(request))
				.isInstanceOf(IllegalStateException.class)
				.hasMessageContaining("ODSAY_API_KEY");
	}
}
