CREATE TABLE IF NOT EXISTS identifier_sequences (
    sequence_type VARCHAR(20) NOT NULL,
    period_key VARCHAR(10) NOT NULL,
    last_number BIGINT NOT NULL DEFAULT 0,
    PRIMARY KEY (sequence_type, period_key),
    CHECK (last_number >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT INTO identifier_sequences
    (sequence_type, period_key, last_number)
SELECT
    'LOT',
    SUBSTRING(lot_number, 5, 6),
    MAX(CAST(RIGHT(lot_number, 6) AS UNSIGNED))
FROM inventory_lots
WHERE lot_number REGEXP '^LOT-[0-9]{6}-[0-9]{6}$'
GROUP BY SUBSTRING(lot_number, 5, 6)
ON DUPLICATE KEY UPDATE
    last_number = GREATEST(
        identifier_sequences.last_number,
        VALUES(last_number)
    );

INSERT INTO identifier_sequences
    (sequence_type, period_key, last_number)
SELECT
    'EMP',
    SUBSTRING(employee_no, 5, 4),
    MAX(CAST(RIGHT(employee_no, 4) AS UNSIGNED))
FROM users
WHERE employee_no REGEXP '^EMP-[0-9]{4}-[0-9]{4}$'
GROUP BY SUBSTRING(employee_no, 5, 4)
ON DUPLICATE KEY UPDATE
    last_number = GREATEST(
        identifier_sequences.last_number,
        VALUES(last_number)
    );
