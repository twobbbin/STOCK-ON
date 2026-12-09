package com.stockon.common.service;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.concurrent.*;
import java.util.function.Supplier;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(properties = {
        "admin.init.enabled=false",
        "spring.datasource.url=jdbc:mysql://${DB_HOST}:${DB_PORT}/stockon_test?serverTimezone=Asia/Seoul&characterEncoding=UTF-8"
})
class IdentifierSequenceConcurrencyIntegrationTest {

    private static final int REQUEST_COUNT = 20;
    private static final ZoneId ZONE = ZoneId.of("Asia/Seoul");

    @Autowired
    private IdentifierSequenceService service;

    @Autowired
    private JdbcTemplate db;

    @Autowired
    private PlatformTransactionManager transactionManager;

    @Test
    void concurrentLotNumberGeneration() throws Exception {
        String period = LocalDate.now(ZONE)
                .format(DateTimeFormatter.ofPattern("yyyyMM"));

        verifyConcurrentGeneration(
                "LOT", period, 6, service::nextLotNumber
        );
    }

    @Test
    void concurrentEmployeeNumberGeneration() throws Exception {
        String period = String.valueOf(LocalDate.now(ZONE).getYear());

        verifyConcurrentGeneration(
                "EMP", period, 4, service::nextEmployeeNumber
        );
    }

    private void verifyConcurrentGeneration(
            String type,
            String period,
            int digits,
            Supplier<String> generator
    ) throws Exception {

        // 테스트 DB 안전장치
        assertEquals(
                "stockon_test",
                db.queryForObject("SELECT DATABASE()", String.class)
        );

        List<Long> previous = db.queryForList(
                """
                SELECT last_number
                FROM identifier_sequences
                WHERE sequence_type = ?
                  AND period_key = ?
                """,
                Long.class, type, period
        );

        long initial = previous.isEmpty() ? 0L : previous.get(0);

        ExecutorService executor =
                Executors.newFixedThreadPool(REQUEST_COUNT);

        CountDownLatch ready =
                new CountDownLatch(REQUEST_COUNT);

        CountDownLatch start =
                new CountDownLatch(1);

        TransactionTemplate tx =
                new TransactionTemplate(transactionManager);

        tx.setTimeout(60);

        List<Future<String>> futures = new ArrayList<>();

        try {
            for (int i = 0; i < REQUEST_COUNT; i++) {
                futures.add(executor.submit(() -> {
                    ready.countDown();

                    if (!start.await(10, TimeUnit.SECONDS)) {
                        throw new IllegalStateException("시작 대기 시간 초과");
                    }

                    return tx.execute(status -> generator.get());
                }));
            }

            assertTrue(
                    ready.await(10, TimeUnit.SECONDS),
                    "스레드 준비 시간 초과"
            );

            start.countDown();

            List<String> results = new ArrayList<>();

            for (Future<String> future : futures) {
                results.add(future.get(90, TimeUnit.SECONDS));
            }

            // 발급 건수 및 중복 검증
            assertEquals(REQUEST_COUNT, results.size());
            assertEquals(
                    REQUEST_COUNT,
                    new HashSet<>(results).size()
            );

            // 번호 형식 및 연속성 검증
            Set<String> expected = new HashSet<>();

            for (int i = 1; i <= REQUEST_COUNT; i++) {
                expected.add(String.format(
                        Locale.ROOT,
                        "%s-%s-%0" + digits + "d",
                        type, period, initial + i
                ));
            }

            assertEquals(expected, new HashSet<>(results));

            // DB 시퀀스 증가량 검증
            Long actual = db.queryForObject(
                    """
                    SELECT last_number
                    FROM identifier_sequences
                    WHERE sequence_type = ?
                      AND period_key = ?
                    """,
                    Long.class, type, period
            );

            assertEquals(initial + REQUEST_COUNT, actual);

            System.out.println(
                    type + " 동시 발급 성공: " + results.size() + "건"
            );
            System.out.println(
                    "발급 번호: " + results.stream().sorted().toList()
            );
            System.out.println(
                    "시퀀스: " + initial + " -> " + actual
            );

        } finally {
            start.countDown();
            executor.shutdownNow();

            assertTrue(
                    executor.awaitTermination(90, TimeUnit.SECONDS),
                    "테스트 스레드 종료 실패"
            );

            // 테스트 실행 전 시퀀스 상태 복구
            if (previous.isEmpty()) {
                db.update(
                        """
                        DELETE FROM identifier_sequences
                        WHERE sequence_type = ?
                          AND period_key = ?
                        """,
                        type, period
                );
            } else {
                db.update(
                        """
                        UPDATE identifier_sequences
                        SET last_number = ?
                        WHERE sequence_type = ?
                          AND period_key = ?
                        """,
                        initial, type, period
                );
            }
        }
    }
}
