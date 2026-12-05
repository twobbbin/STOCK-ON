
package com.stockon.inventory.mapper;

import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;
import org.apache.ibatis.annotations.Update;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

@Mapper
public interface InventoryMapper {
    @Select("SELECT department_id FROM items WHERE item_id = #{itemId}")
    Long findItemDepartment(@Param("itemId") Long itemId);

    // 품목 존재 여부 확인
    @Select("""
        SELECT COUNT(*)
        FROM items
        WHERE item_id = #{itemId}
        """)
    int countItemById(
        @Param("itemId") Long itemId
    );

    // 안전재고 변경
    @Update("""
        UPDATE items
        SET safety_stock = #{safetyStock}
        WHERE item_id = #{itemId}
        """)
    int updateSafetyStock(
        @Param("itemId") Long itemId,
        @Param("safetyStock") Integer safetyStock
    );

    // LOT별 재고 현황
    @Select("""
        <script>
        SELECT
            il.lot_id AS lotId,
            i.item_id AS itemId,
            i.department_id AS departmentId,
            d.dept_name AS departmentName,
            i.item_code AS itemCode,
            i.item_name AS itemName,
            i.category AS category,
            i.unit AS unit,
            i.has_expiration AS hasExpiration,
            il.lot_number AS lotNumber,
            DATE_FORMAT(il.manufacture_date, '%Y-%m-%d') AS manufactureDate,
            DATE_FORMAT(il.expiration_date, '%Y-%m-%d') AS expirationDate,
            il.quantity AS quantity,
            i.safety_stock AS safetyStock,
            COALESCE(total.total_quantity, 0) AS totalQuantity,
            il.version AS version,
            il.received_at AS receivedAt,
            il.updated_at AS updatedAt,

            CASE
                WHEN i.has_expiration = FALSE
                     OR il.expiration_date IS NULL
                    THEN 'NO_EXPIRATION'

                WHEN il.expiration_date &lt; CURDATE()
                    THEN 'EXPIRED'

                WHEN il.manufacture_date IS NULL
                     OR il.expiration_date &lt;= il.manufacture_date
                    THEN 'NORMAL'

                WHEN DATEDIFF(
                    il.expiration_date,
                    CURDATE()
                ) &lt;= DATEDIFF(
                    il.expiration_date,
                    il.manufacture_date
                ) * 0.30
                    THEN 'EXPIRING'

                ELSE 'NORMAL'
            END AS expirationStatus,

            CASE
                WHEN COALESCE(total.total_quantity, 0) &lt; i.safety_stock
                    THEN 'LOW'
                ELSE 'NORMAL'
            END AS stockStatus

        FROM inventory_lots il

        JOIN items i
            ON il.item_id = i.item_id

        JOIN departments d
            ON i.department_id = d.department_id

        LEFT JOIN (
            SELECT
                item_id,
                SUM(quantity) AS total_quantity
            FROM inventory_lots
            GROUP BY item_id
        ) total
            ON total.item_id = i.item_id

        WHERE 1 = 1

        <if test="departmentId != null">
            AND i.department_id = #{departmentId}
        </if>

        <if test="itemId != null">
            AND i.item_id = #{itemId}
        </if>

        <if test="keyword != null and keyword != ''">
            AND (
                i.item_code LIKE CONCAT('%', #{keyword}, '%')
                OR i.item_name LIKE CONCAT('%', #{keyword}, '%')
                OR il.lot_number LIKE CONCAT('%', #{keyword}, '%')
            )
        </if>

        <if test="expirationStatus != null and expirationStatus != ''">
            AND CASE
                WHEN i.has_expiration = FALSE
                     OR il.expiration_date IS NULL
                    THEN 'NO_EXPIRATION'

                WHEN il.expiration_date &lt; CURDATE()
                    THEN 'EXPIRED'

                WHEN il.manufacture_date IS NULL
                     OR il.expiration_date &lt;= il.manufacture_date
                    THEN 'NORMAL'

                WHEN DATEDIFF(
                    il.expiration_date,
                    CURDATE()
                ) &lt;= DATEDIFF(
                    il.expiration_date,
                    il.manufacture_date
                ) * 0.30
                    THEN 'EXPIRING'

                ELSE 'NORMAL'
            END = #{expirationStatus}
        </if>

        <if test="stockStatus != null and stockStatus != ''">
            AND CASE
                WHEN COALESCE(total.total_quantity, 0) &lt; i.safety_stock
                    THEN 'LOW'
                ELSE 'NORMAL'
            END = #{stockStatus}
        </if>

        ORDER BY
            i.item_name ASC,
            il.expiration_date ASC,
            il.lot_id ASC
        </script>
        """)
    List<Map<String, Object>> findInventoryLots(
        @Param("departmentId") Long departmentId,
        @Param("itemId") Long itemId,
        @Param("keyword") String keyword,
        @Param("expirationStatus") String expirationStatus,
        @Param("stockStatus") String stockStatus
    );

    // 품목별 총재고 및 안전재고 현황
    @Select("""
        <script>
        SELECT
            i.item_id AS itemId,
            i.department_id AS departmentId,
            d.dept_name AS departmentName,
            i.item_code AS itemCode,
            i.item_name AS itemName,
            i.category AS category,
            i.unit AS unit,
            i.safety_stock AS safetyStock,
            COALESCE(SUM(il.quantity), 0) AS totalQuantity,
            COUNT(il.lot_id) AS lotCount,

            CASE
                WHEN COALESCE(SUM(il.quantity), 0) &lt; i.safety_stock
                    THEN 'LOW'
                ELSE 'NORMAL'
            END AS stockStatus

        FROM items i

        JOIN departments d
            ON i.department_id = d.department_id

        LEFT JOIN inventory_lots il
            ON i.item_id = il.item_id

        WHERE i.is_active = TRUE

        <if test="departmentId != null">
            AND i.department_id = #{departmentId}
        </if>

        <if test="keyword != null and keyword != ''">
            AND (
                i.item_code LIKE CONCAT('%', #{keyword}, '%')
                OR i.item_name LIKE CONCAT('%', #{keyword}, '%')
                OR i.category LIKE CONCAT('%', #{keyword}, '%')
            )
        </if>

        GROUP BY
            i.item_id,
            i.department_id,
            d.dept_name,
            i.item_code,
            i.item_name,
            i.category,
            i.unit,
            i.safety_stock

        <if test="stockStatus != null and stockStatus != ''">
            HAVING stockStatus = #{stockStatus}
        </if>

        ORDER BY i.item_name ASC
        </script>
        """)
    List<Map<String, Object>> findInventorySummary(
        @Param("departmentId") Long departmentId,
        @Param("keyword") String keyword,
        @Param("stockStatus") String stockStatus
    );

    // 재고 이동 이력
    @Select("""
        <script>
        SELECT
            im.movement_id AS movementId,
            im.item_id AS itemId,
            i.department_id AS departmentId,
            d.dept_name AS departmentName,
            i.item_code AS itemCode,
            i.item_name AS itemName,
            im.lot_id AS lotId,
            il.lot_number AS lotNumber,
            im.movement_type AS movementType,
            im.before_qty AS beforeQty,
            im.change_qty AS changeQty,
            im.after_qty AS afterQty,
            im.actor_id AS actorId,
            u.name AS actorName,
            im.occurred_at AS occurredAt,
            i.unit AS unit, DATE_FORMAT(il.expiration_date, '%Y-%m-%d') AS expirationDate, ip.request_no AS purchaseNo,
            COALESCE(ir.inbound_no, obr.request_no, CONCAT('실사-', st.stocktake_id)) AS refDocNo,
            CASE im.movement_type WHEN 'INBOUND' THEN ir.note WHEN 'ADJUSTMENT' THEN st.reason WHEN 'OUTBOUND' THEN CASE WHEN BINARY LEFT(obr.usage_purpose, CHAR_LENGTH('[STOCKON:비상대결:v1] ')) = BINARY '[STOCKON:비상대결:v1] ' AND LOCATE(CHAR(10), obr.usage_purpose) > CHAR_LENGTH('[STOCKON:비상대결:v1] ') + 1 THEN SUBSTRING(obr.usage_purpose, LOCATE(CHAR(10), obr.usage_purpose) + 1) ELSE obr.usage_purpose END ELSE NULL END AS reason

        FROM inventory_movements im

        JOIN items i
            ON im.item_id = i.item_id

        JOIN departments d
            ON i.department_id = d.department_id

        JOIN inventory_lots il
            ON im.lot_id = il.lot_id

        LEFT JOIN users u
            ON im.actor_id = u.user_id
        LEFT JOIN inbound_receipt_items iri ON im.ir_item_id = iri.ir_item_id
        LEFT JOIN inbound_receipts ir ON iri.inbound_id = ir.inbound_id
        LEFT JOIN purchase_requests ip ON ir.purchase_id = ip.purchase_id
        LEFT JOIN outbound_lot_details old ON im.detail_id = old.detail_id
        LEFT JOIN outbound_request_items ori ON old.or_item_id = ori.or_item_id
        LEFT JOIN outbound_requests obr ON ori.outbound_id = obr.outbound_id
        LEFT JOIN stocktakes st ON im.stocktake_id = st.stocktake_id

        WHERE 1 = 1

        <if test="departmentId != null">
            AND i.department_id = #{departmentId}
        </if>

        <if test="itemId != null">
            AND im.item_id = #{itemId}
        </if>

        <if test="movementType != null and movementType != ''">
            AND im.movement_type = #{movementType}
        </if>

        <if test="fromDate != null">
            AND im.occurred_at &gt;= #{fromDate}
        </if>

        <if test="toDate != null">
            AND im.occurred_at &lt; DATE_ADD(#{toDate}, INTERVAL 1 DAY)
        </if>

        ORDER BY
            im.occurred_at DESC,
            im.movement_id DESC
        </script>
        """)
    List<Map<String, Object>> findInventoryMovements(
        @Param("departmentId") Long departmentId,
        @Param("itemId") Long itemId,
        @Param("movementType") String movementType,
        @Param("fromDate") LocalDate fromDate,
        @Param("toDate") LocalDate toDate
    );
}
