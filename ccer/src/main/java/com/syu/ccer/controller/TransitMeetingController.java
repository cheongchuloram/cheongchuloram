package com.syu.ccer.controller;

import com.syu.ccer.dto.TransitMeetingPoint;
import com.syu.ccer.dto.TransitMeetingRequest;
import com.syu.ccer.service.KakaoApiQuotaExceededException;
import com.syu.ccer.service.KakaoTransitService;
import jakarta.validation.Valid;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/transit")
public class TransitMeetingController {
	private final KakaoTransitService transitService;

	public TransitMeetingController(KakaoTransitService transitService) {
		this.transitService = transitService;
	}

	@PostMapping("/meeting-points")
	public ResponseEntity<?> recommendMeetingPoints(@Valid @RequestBody TransitMeetingRequest request) {
		try {
			List<TransitMeetingPoint> meetingPoints = transitService.recommendMeetingPoints(request);
			return ResponseEntity.ok(meetingPoints);
		} catch (KakaoApiQuotaExceededException exception) {
			return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
					.body(Map.of("message", exception.getMessage()));
		} catch (IllegalStateException exception) {
			HttpStatus status = exception.getMessage().contains("KAKAO_REST_API_KEY")
					? HttpStatus.SERVICE_UNAVAILABLE
					: HttpStatus.BAD_GATEWAY;
			return ResponseEntity.status(status).body(Map.of("message", exception.getMessage()));
		}
	}
}
