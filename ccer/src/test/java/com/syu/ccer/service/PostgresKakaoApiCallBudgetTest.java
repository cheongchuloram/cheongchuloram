package com.syu.ccer.service;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;
import java.time.ZoneId;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;

class PostgresKakaoApiCallBudgetTest {
	@Test
	void storesAndAtomicallyLimitsDailyCallsByConfiguredDateAndBudget() {
		RecordingJdbcTemplate jdbcTemplate = new RecordingJdbcTemplate(800);
		PostgresKakaoApiCallBudget budget = new PostgresKakaoApiCallBudget(
				jdbcTemplate, 800, "Asia/Seoul");
		budget.initializeTable();

		for (int call = 0; call < 800; call++) {
			assertThat(budget.tryReserveCall()).isTrue();
		}
		assertThat(budget.tryReserveCall()).isFalse();

		assertThat(jdbcTemplate.createTableSql).contains("CREATE TABLE IF NOT EXISTS kakao_api_daily_usage");
		assertThat(jdbcTemplate.reservationSql)
				.contains("SET call_count = call_count + 1")
				.contains("call_count < ?");
		assertThat(jdbcTemplate.reservationLimit).isEqualTo(800);
		assertThat(jdbcTemplate.reservationDate).isEqualTo(LocalDate.now(ZoneId.of("Asia/Seoul")));
	}

	private static final class RecordingJdbcTemplate extends JdbcTemplate {
		private final int allowedReservations;
		private int reservations;
		private String createTableSql;
		private String reservationSql;
		private LocalDate reservationDate;
		private int reservationLimit;

		private RecordingJdbcTemplate(int allowedReservations) {
			this.allowedReservations = allowedReservations;
		}

		@Override
		public void execute(String sql) {
			createTableSql = sql;
		}

		@Override
		public int update(String sql, Object... args) {
			if (sql.contains("INSERT INTO kakao_api_daily_usage")) {
				return 1;
			}
			reservationSql = sql;
			reservationDate = (LocalDate) args[0];
			reservationLimit = (int) args[1];
			if (reservations >= allowedReservations) {
				return 0;
			}
			reservations++;
			return 1;
		}
	}
}
