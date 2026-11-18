package com.syu.ccer.service;

import jakarta.annotation.PostConstruct;
import java.time.LocalDate;
import java.time.ZoneId;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

@Component
class PostgresKakaoApiCallBudget implements KakaoApiCallBudget {
	private static final String CREATE_TABLE_SQL = """
			CREATE TABLE IF NOT EXISTS kakao_api_daily_usage (
				usage_date DATE PRIMARY KEY,
				call_count INTEGER NOT NULL CHECK (call_count >= 0)
			)
			""";
	private static final String ENSURE_DATE_SQL = """
			INSERT INTO kakao_api_daily_usage (usage_date, call_count)
			VALUES (?, 0)
			ON CONFLICT (usage_date) DO NOTHING
			""";
	private static final String RESERVE_CALL_SQL = """
			UPDATE kakao_api_daily_usage
			SET call_count = call_count + 1
			WHERE usage_date = ? AND call_count < ?
			""";

	private final JdbcTemplate jdbcTemplate;
	private final int dailyLimit;
	private final ZoneId usageZone;

	PostgresKakaoApiCallBudget(
			JdbcTemplate jdbcTemplate,
			@Value("${kakao.api-usage.daily-limit:800}") int dailyLimit,
			@Value("${kakao.api-usage.time-zone:Asia/Seoul}") String usageTimeZone) {
		if (dailyLimit <= 0) {
			throw new IllegalArgumentException("카카오 API 일일 내부 호출 한도는 0보다 커야 합니다.");
		}
		this.jdbcTemplate = jdbcTemplate;
		this.dailyLimit = dailyLimit;
		this.usageZone = ZoneId.of(usageTimeZone);
	}

	@PostConstruct
	void initializeTable() {
		jdbcTemplate.execute(CREATE_TABLE_SQL);
	}

	@Override
	public boolean tryReserveCall() {
		LocalDate usageDate = LocalDate.now(usageZone);
		jdbcTemplate.update(ENSURE_DATE_SQL, usageDate);
		return jdbcTemplate.update(RESERVE_CALL_SQL, usageDate, dailyLimit) == 1;
	}
}
