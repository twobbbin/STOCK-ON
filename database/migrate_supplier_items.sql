-- Select the intended existing database before executing.
CREATE TABLE IF NOT EXISTS supplier_items (
 supplier_id BIGINT NOT NULL,
 item_id BIGINT NOT NULL,
 created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 PRIMARY KEY (supplier_id,item_id),
 CONSTRAINT fk_supplier_items_supplier FOREIGN KEY (supplier_id) REFERENCES suppliers(supplier_id) ON DELETE RESTRICT,
 CONSTRAINT fk_supplier_items_item FOREIGN KEY (item_id) REFERENCES items(item_id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
