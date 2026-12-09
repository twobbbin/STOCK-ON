-- STOCK:ON | MySQL 8.0.16+
-- 신규 스키마용. 기존 테이블을 삭제하거나 덮어쓰지 않습니다.
CREATE DATABASE IF NOT EXISTS stockon_test CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE stockon_test;

CREATE TABLE departments (
 department_id BIGINT AUTO_INCREMENT PRIMARY KEY,
 dept_code VARCHAR(30) NOT NULL UNIQUE,
 dept_name VARCHAR(100) NOT NULL UNIQUE,
 phone VARCHAR(30) NULL,
 is_active BOOLEAN NOT NULL DEFAULT TRUE,
 created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
 CHECK (dept_code IN ('LIVING','COSMETIC','HEALTH')),
 CHECK (is_active IN (0,1))
) ENGINE=InnoDB;

CREATE TABLE users (
 user_id BIGINT AUTO_INCREMENT PRIMARY KEY,
 department_id BIGINT NULL,
 login_id VARCHAR(50) NOT NULL UNIQUE,
 password_hash VARCHAR(255) NOT NULL,
 name VARCHAR(50) NOT NULL,
 employee_no VARCHAR(30) NOT NULL UNIQUE,
 role ENUM('ROLE_STAFF','ROLE_MANAGER','ROLE_DIRECTOR','ROLE_SYS_ADMIN') NOT NULL,
 is_active BOOLEAN NOT NULL DEFAULT TRUE,
 single_director_guard TINYINT GENERATED ALWAYS AS (CASE WHEN role='ROLE_DIRECTOR' AND is_active=1 THEN 1 ELSE NULL END) STORED UNIQUE,
 created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
 FOREIGN KEY (department_id) REFERENCES departments(department_id) ON DELETE RESTRICT,
 CHECK ((role IN ('ROLE_STAFF','ROLE_MANAGER') AND department_id IS NOT NULL) OR (role IN ('ROLE_DIRECTOR','ROLE_SYS_ADMIN') AND department_id IS NULL)),
 CHECK (is_active IN (0,1)),
 INDEX idx_users_department_role (department_id,role,is_active)
) ENGINE=InnoDB;

CREATE TABLE suppliers (
 supplier_id BIGINT AUTO_INCREMENT PRIMARY KEY,
 supplier_code VARCHAR(30) NOT NULL UNIQUE,
 supplier_name VARCHAR(100) NOT NULL,
 contact_name VARCHAR(50) NULL,
 contact_phone VARCHAR(30) NULL,
 is_active BOOLEAN NOT NULL DEFAULT TRUE,
 created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
 CHECK (is_active IN (0,1))
) ENGINE=InnoDB;

CREATE TABLE items (
 item_id BIGINT AUTO_INCREMENT PRIMARY KEY,
 department_id BIGINT NOT NULL,
 item_code VARCHAR(50) NOT NULL UNIQUE,
 item_name VARCHAR(100) NOT NULL,
 category VARCHAR(50) NOT NULL,
 unit VARCHAR(20) NOT NULL,
 has_expiration BOOLEAN NOT NULL DEFAULT FALSE,
 safety_stock INT NOT NULL DEFAULT 0,
 unit_price DECIMAL(15,2) NOT NULL,
 is_active BOOLEAN NOT NULL DEFAULT TRUE,
 created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
 FOREIGN KEY (department_id) REFERENCES departments(department_id) ON DELETE RESTRICT,
 CHECK (safety_stock >= 0 AND unit_price >= 0),
 CHECK (has_expiration IN (0,1) AND is_active IN (0,1)),
 INDEX idx_items_department (department_id,is_active)
) ENGINE=InnoDB;

CREATE TABLE purchase_requests (
 purchase_id BIGINT AUTO_INCREMENT PRIMARY KEY,
 department_id BIGINT NOT NULL,
 requester_id BIGINT NOT NULL,
 supplier_id BIGINT NOT NULL,
 approver_id BIGINT NULL,
 request_no VARCHAR(40) NOT NULL UNIQUE,
 status ENUM('PENDING','APPROVED','REJECTED','COMPLETED','CANCELLED') NOT NULL DEFAULT 'PENDING',
 total_amount DECIMAL(15,2) NOT NULL,
 request_reason VARCHAR(500) NOT NULL,
 requested_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 approved_at DATETIME(3) NULL,
 completed_at DATETIME(3) NULL,
 cancelled_at DATETIME(3) NULL,
 FOREIGN KEY (department_id) REFERENCES departments(department_id) ON DELETE RESTRICT,
 FOREIGN KEY (requester_id) REFERENCES users(user_id) ON DELETE RESTRICT,
 FOREIGN KEY (supplier_id) REFERENCES suppliers(supplier_id) ON DELETE RESTRICT,
 FOREIGN KEY (approver_id) REFERENCES users(user_id) ON DELETE RESTRICT,
 CHECK (total_amount >= 0),
 CHECK (approver_id IS NULL OR approver_id <> requester_id),
 INDEX idx_purchase_department_status (department_id,status,requested_at)
) ENGINE=InnoDB;

CREATE TABLE purchase_request_items (
 pr_item_id BIGINT AUTO_INCREMENT PRIMARY KEY,
 purchase_id BIGINT NOT NULL,
 item_id BIGINT NOT NULL,
 requested_qty INT NOT NULL,
 unit_price DECIMAL(15,2) NOT NULL,
 FOREIGN KEY (purchase_id) REFERENCES purchase_requests(purchase_id) ON DELETE RESTRICT,
 FOREIGN KEY (item_id) REFERENCES items(item_id) ON DELETE RESTRICT,
 UNIQUE (purchase_id,item_id),
 UNIQUE (pr_item_id,purchase_id,item_id),
 CHECK (requested_qty > 0 AND unit_price >= 0)
) ENGINE=InnoDB;

CREATE TABLE outbound_requests (
 outbound_id BIGINT AUTO_INCREMENT PRIMARY KEY,
 department_id BIGINT NOT NULL,
 requester_id BIGINT NOT NULL,
 approver_id BIGINT NULL,
 request_no VARCHAR(40) NOT NULL UNIQUE,
 usage_purpose VARCHAR(500) NOT NULL,
 status ENUM('PENDING','APPROVED','REJECTED','CANCELLED') NOT NULL DEFAULT 'PENDING',
 requested_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 approved_at DATETIME(3) NULL,
 cancelled_at DATETIME(3) NULL,
 FOREIGN KEY (department_id) REFERENCES departments(department_id) ON DELETE RESTRICT,
 FOREIGN KEY (requester_id) REFERENCES users(user_id) ON DELETE RESTRICT,
 FOREIGN KEY (approver_id) REFERENCES users(user_id) ON DELETE RESTRICT,
 CHECK (approver_id IS NULL OR approver_id <> requester_id),
 INDEX idx_outbound_department_status (department_id,status,requested_at)
) ENGINE=InnoDB;

CREATE TABLE approval_histories (
 history_id BIGINT AUTO_INCREMENT PRIMARY KEY,
 purchase_id BIGINT NULL UNIQUE,
 outbound_id BIGINT NULL UNIQUE,
 approver_id BIGINT NOT NULL,
 approver_role ENUM('ROLE_MANAGER','ROLE_DIRECTOR') NOT NULL,
 action ENUM('APPROVED','REJECTED') NOT NULL,
 approval_mode ENUM('NORMAL','EMERGENCY_PROXY') NOT NULL DEFAULT 'NORMAL',
 comment VARCHAR(500) NULL,
 acted_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 FOREIGN KEY (purchase_id) REFERENCES purchase_requests(purchase_id) ON DELETE RESTRICT,
 FOREIGN KEY (outbound_id) REFERENCES outbound_requests(outbound_id) ON DELETE RESTRICT,
 FOREIGN KEY (approver_id) REFERENCES users(user_id) ON DELETE RESTRICT,
 CHECK ((purchase_id IS NOT NULL AND outbound_id IS NULL) OR (purchase_id IS NULL AND outbound_id IS NOT NULL)),
 CHECK (approval_mode <> 'EMERGENCY_PROXY' OR approver_role='ROLE_DIRECTOR'),
 CHECK ((action <> 'REJECTED' AND approval_mode <> 'EMERGENCY_PROXY') OR (comment IS NOT NULL AND CHAR_LENGTH(TRIM(comment)) > 0)),
 INDEX idx_approval_actor_time (approver_id,acted_at)
) ENGINE=InnoDB;

CREATE TABLE inbound_receipts (
 inbound_id BIGINT AUTO_INCREMENT PRIMARY KEY,
 purchase_id BIGINT NOT NULL UNIQUE,
 receiver_id BIGINT NOT NULL,
 inbound_no VARCHAR(40) NOT NULL UNIQUE,
 received_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 note VARCHAR(500) NULL,
 FOREIGN KEY (purchase_id) REFERENCES purchase_requests(purchase_id) ON DELETE RESTRICT,
 FOREIGN KEY (receiver_id) REFERENCES users(user_id) ON DELETE RESTRICT,
 UNIQUE (inbound_id,purchase_id),
 INDEX idx_inbound_time (received_at)
) ENGINE=InnoDB;

CREATE TABLE inventory_lots (
 lot_id BIGINT AUTO_INCREMENT PRIMARY KEY,
 item_id BIGINT NOT NULL,
 lot_number VARCHAR(50) NOT NULL,
 manufacture_date DATE NULL,
 expiration_date DATE NULL,
 quantity INT NOT NULL DEFAULT 0,
 received_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
 version INT NOT NULL DEFAULT 0,
 FOREIGN KEY (item_id) REFERENCES items(item_id) ON DELETE RESTRICT,
 UNIQUE (item_id,lot_number),
 UNIQUE KEY uk_inventory_lot_number (lot_number),
 UNIQUE (lot_id,item_id),
 CHECK (quantity >= 0 AND version >= 0),
 CHECK (manufacture_date IS NULL OR expiration_date IS NULL OR expiration_date >= manufacture_date),
 INDEX idx_lot_fefo (item_id,expiration_date,received_at),
 INDEX idx_lot_fifo (item_id,received_at)
) ENGINE=InnoDB;

CREATE TABLE inbound_receipt_items (
 ir_item_id BIGINT AUTO_INCREMENT PRIMARY KEY,
 inbound_id BIGINT NOT NULL,
 purchase_id BIGINT NOT NULL,
 pr_item_id BIGINT NOT NULL,
 item_id BIGINT NOT NULL,
 lot_id BIGINT NOT NULL,
 received_qty INT NOT NULL,
 FOREIGN KEY (inbound_id,purchase_id) REFERENCES inbound_receipts(inbound_id,purchase_id) ON DELETE RESTRICT,
 FOREIGN KEY (pr_item_id,purchase_id,item_id) REFERENCES purchase_request_items(pr_item_id,purchase_id,item_id) ON DELETE RESTRICT,
 FOREIGN KEY (lot_id,item_id) REFERENCES inventory_lots(lot_id,item_id) ON DELETE RESTRICT,
 UNIQUE (inbound_id,pr_item_id,lot_id),
 UNIQUE (ir_item_id,lot_id,item_id),
 CHECK (received_qty > 0)
) ENGINE=InnoDB;

CREATE TABLE outbound_request_items (
 or_item_id BIGINT AUTO_INCREMENT PRIMARY KEY,
 outbound_id BIGINT NOT NULL,
 item_id BIGINT NOT NULL,
 requested_qty INT NOT NULL,
 FOREIGN KEY (outbound_id) REFERENCES outbound_requests(outbound_id) ON DELETE RESTRICT,
 FOREIGN KEY (item_id) REFERENCES items(item_id) ON DELETE RESTRICT,
 UNIQUE (outbound_id,item_id),
 UNIQUE (or_item_id,item_id),
 CHECK (requested_qty > 0)
) ENGINE=InnoDB;

CREATE TABLE outbound_lot_details (
 detail_id BIGINT AUTO_INCREMENT PRIMARY KEY,
 or_item_id BIGINT NOT NULL,
 item_id BIGINT NOT NULL,
 lot_id BIGINT NOT NULL,
 deducted_qty INT NOT NULL,
 FOREIGN KEY (or_item_id,item_id) REFERENCES outbound_request_items(or_item_id,item_id) ON DELETE RESTRICT,
 FOREIGN KEY (lot_id,item_id) REFERENCES inventory_lots(lot_id,item_id) ON DELETE RESTRICT,
 UNIQUE (or_item_id,lot_id),
 UNIQUE (detail_id,lot_id,item_id),
 CHECK (deducted_qty > 0)
) ENGINE=InnoDB;

CREATE TABLE stocktakes (
 stocktake_id BIGINT AUTO_INCREMENT PRIMARY KEY,
 department_id BIGINT NOT NULL,
 lot_id BIGINT NOT NULL,
 checker_id BIGINT NOT NULL,
 system_qty INT NOT NULL,
 actual_qty INT NOT NULL,
 diff_qty INT GENERATED ALWAYS AS (actual_qty-system_qty) STORED,
 expected_version INT NOT NULL,
 reason VARCHAR(500) NOT NULL,
 checked_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 FOREIGN KEY (department_id) REFERENCES departments(department_id) ON DELETE RESTRICT,
 FOREIGN KEY (lot_id) REFERENCES inventory_lots(lot_id) ON DELETE RESTRICT,
 FOREIGN KEY (checker_id) REFERENCES users(user_id) ON DELETE RESTRICT,
 UNIQUE (stocktake_id,lot_id),
 CHECK (system_qty >= 0 AND actual_qty >= 0 AND expected_version >= 0),
 CHECK (CHAR_LENGTH(TRIM(reason)) > 0),
 INDEX idx_stocktake_lot_time (lot_id,checked_at)
) ENGINE=InnoDB;

CREATE TABLE inventory_movements (
 movement_id BIGINT AUTO_INCREMENT PRIMARY KEY,
 item_id BIGINT NOT NULL,
 lot_id BIGINT NOT NULL,
 ir_item_id BIGINT NULL UNIQUE,
 detail_id BIGINT NULL UNIQUE,
 stocktake_id BIGINT NULL UNIQUE,
 actor_id BIGINT NOT NULL,
 movement_type ENUM('INBOUND','OUTBOUND','ADJUSTMENT') NOT NULL,
 before_qty INT NOT NULL,
 change_qty INT NOT NULL,
 after_qty INT NOT NULL,
 occurred_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 FOREIGN KEY (lot_id,item_id) REFERENCES inventory_lots(lot_id,item_id) ON DELETE RESTRICT,
 FOREIGN KEY (ir_item_id,lot_id,item_id) REFERENCES inbound_receipt_items(ir_item_id,lot_id,item_id) ON DELETE RESTRICT,
 FOREIGN KEY (detail_id,lot_id,item_id) REFERENCES outbound_lot_details(detail_id,lot_id,item_id) ON DELETE RESTRICT,
 FOREIGN KEY (stocktake_id,lot_id) REFERENCES stocktakes(stocktake_id,lot_id) ON DELETE RESTRICT,
 FOREIGN KEY (actor_id) REFERENCES users(user_id) ON DELETE RESTRICT,
 CHECK (before_qty >= 0 AND after_qty >= 0 AND before_qty + change_qty = after_qty),
 CHECK ((movement_type='INBOUND' AND ir_item_id IS NOT NULL AND detail_id IS NULL AND stocktake_id IS NULL AND change_qty > 0)
 OR (movement_type='OUTBOUND' AND ir_item_id IS NULL AND detail_id IS NOT NULL AND stocktake_id IS NULL AND change_qty < 0)
 OR (movement_type='ADJUSTMENT' AND ir_item_id IS NULL AND detail_id IS NULL AND stocktake_id IS NOT NULL AND change_qty <> 0)),
 INDEX idx_movement_lot_time (lot_id,occurred_at),
 INDEX idx_movement_type_time (movement_type,occurred_at)
) ENGINE=InnoDB;

CREATE TABLE audit_logs (
 log_id BIGINT AUTO_INCREMENT PRIMARY KEY,
 actor_id BIGINT NULL,
 action_type VARCHAR(50) NOT NULL,
 target_entity VARCHAR(100) NOT NULL,
 target_id BIGINT NULL,
 detail VARCHAR(500) NULL,
 before_data JSON NULL,
 after_data JSON NULL,
 created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 FOREIGN KEY (actor_id) REFERENCES users(user_id) ON DELETE RESTRICT,
 INDEX idx_audit_actor_time (actor_id,created_at)
) ENGINE=InnoDB;

-- 초기 부서 데이터
INSERT INTO departments (dept_code,dept_name) VALUES
 ('LIVING','생활용품사업팀'),
 ('COSMETIC','화장품사업팀'),
 ('HEALTH','건강식품사업팀');

CREATE TABLE supplier_items (
 supplier_id BIGINT NOT NULL,
 item_id BIGINT NOT NULL,
 created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 PRIMARY KEY (supplier_id,item_id),
 CONSTRAINT fk_supplier_items_supplier FOREIGN KEY (supplier_id) REFERENCES suppliers(supplier_id) ON DELETE RESTRICT,
 CONSTRAINT fk_supplier_items_item FOREIGN KEY (item_id) REFERENCES items(item_id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE identifier_sequences (
    sequence_type VARCHAR(20) NOT NULL,
    period_key VARCHAR(10) NOT NULL,
    last_number BIGINT NOT NULL DEFAULT 0,
    PRIMARY KEY (sequence_type, period_key),
    CHECK (last_number >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 생성 결과 확인
SHOW TABLES;
SELECT COUNT(*) AS table_count FROM information_schema.tables WHERE table_schema=DATABASE() AND table_type='BASE TABLE';
SELECT * FROM departments;

-- 서비스 계층 필수: 권한/부서 검증, 상태 전이, 결재 이력과 헤더 일치,
-- 발주 금액 및 전량 입고 합계 검증, LOT 유효기간/FEFO/FIFO,
-- 수불 수량과 원본 상세 일치, version 조건부 갱신, 전체 트랜잭션.
-- 실사 차이가 0이면 수불 이력 생성하지 않음.
-- 입고 상세별 신규 LOT 번호 자동 발급 및 기존 LOT 보존.
-- 비밀번호는 BCrypt 해시만 저장하고 감사 로그에서 비밀번호/토큰 제외.
