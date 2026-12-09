package com.stockon.common.service;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.Locale;

@Service
public class IdentifierSequenceService {

    private static final ZoneId ZONE =
            ZoneId.of("Asia/Seoul");

    private final JdbcTemplate jdbcTemplate;

    public IdentifierSequenceService(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public String nextLotNumber() {
        String period = LocalDate.now(ZONE)
                .format(DateTimeFormatter.ofPattern("yyyyMM"));

        long number = nextNumber("LOT", period, 999999L);

        return String.format(
                Locale.ROOT, "LOT-%s-%06d", period, number
        );
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public String nextEmployeeNumber() {
        String period = String.valueOf(
                LocalDate.now(ZONE).getYear()
        );

        long number = nextNumber("EMP", period, 9999L);

        return String.format(
                Locale.ROOT, "EMP-%s-%04d", period, number
        );
    }

    private long nextNumber(
            String type, String period, long maxNumber
    ) {
        jdbcTemplate.update("""
            INSERT INTO identifier_sequences
                (sequence_type, period_key, last_number)
            VALUES (?, ?, 0)
            ON DUPLICATE KEY UPDATE
                last_number = last_number
            """, type, period);

        Long current = jdbcTemplate.queryForObject("""
            SELECT last_number
            FROM identifier_sequences
            WHERE sequence_type = ?
              AND period_key = ?
            FOR UPDATE
            """, Long.class, type, period);

        if (current == null || current >= maxNumber) {
            throw new IllegalStateException(
                    "식별 번호 발급 한도를 초과했습니다."
            );
        }

        long next = current + 1;

        int updated = jdbcTemplate.update("""
            UPDATE identifier_sequences
            SET last_number = ?
            WHERE sequence_type = ?
              AND period_key = ?
            """, next, type, period);

        if (updated != 1) {
            throw new IllegalStateException(
                    "식별 번호 발급에 실패했습니다."
            );
        }

        return next;
    }
}
