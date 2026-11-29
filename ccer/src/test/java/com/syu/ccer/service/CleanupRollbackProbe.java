
package com.syu.ccer.service;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class CleanupRollbackProbe {

    private final JdbcTemplate jdbcTemplate;

    public CleanupRollbackProbe(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    @Transactional
    public void deleteThenFail(Long roomId) {

        jdbcTemplate.update(
                "DELETE FROM public.rooms WHERE id = ?",
                roomId
        );

        throw new IllegalStateException("롤백 테스트용 강제 오류");
    }
}
