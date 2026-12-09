-- 기존 LOT 번호 중복 여부를 확인한 후 실행.
-- 중복 데이터가 존재하면 ALTER TABLE은 실패하며,
-- 기존 LOT 번호를 자동 변경하거나 삭제하지 않는다.

ALTER TABLE inventory_lots
    ADD UNIQUE KEY uk_inventory_lot_number (lot_number);
