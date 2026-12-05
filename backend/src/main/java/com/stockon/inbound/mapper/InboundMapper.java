
package com.stockon.inbound.mapper;

import com.stockon.inbound.dto.InboundReceiptHeader;
import com.stockon.inbound.dto.InboundReceiptLine;
import com.stockon.inbound.dto.InventoryLotInfo;
import com.stockon.inbound.dto.PurchaseItemInfo;

import org.apache.ibatis.annotations.Insert;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Options;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;
import org.apache.ibatis.annotations.Update;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

@Mapper
public interface InboundMapper {

    @Select("""
        SELECT
            p.purchase_id AS purchaseId,
            p.request_no AS requestNo,
            p.department_id AS departmentId,
            d.dept_name AS departmentName,
            s.supplier_name AS supplierName,
            u.name AS requesterName,
            p.total_amount AS totalAmount,
            p.requested_at AS requestedAt,
            p.approved_at AS approvedAt,
            (SELECT GROUP_CONCAT(CONCAT(i.item_name, ' (', pi.requested_qty, i.unit, ')') ORDER BY pi.pr_item_id SEPARATOR ', ') FROM purchase_request_items pi JOIN items i ON pi.item_id = i.item_id WHERE pi.purchase_id = p.purchase_id) AS itemSummary
        FROM purchase_requests p
        JOIN departments d ON p.department_id = d.department_id
        JOIN suppliers s ON p.supplier_id = s.supplier_id
        JOIN users u ON p.requester_id = u.user_id
        WHERE p.status = 'APPROVED'
          AND NOT EXISTS (
              SELECT 1
              FROM inbound_receipts ir
              WHERE ir.purchase_id = p.purchase_id
          )
        ORDER BY p.approved_at DESC
        """)
    List<Map<String, Object>> findApprovedPurchases();

    @Select("""
        SELECT
            p.purchase_id AS purchaseId,
            p.request_no AS requestNo,
            p.status AS status,
            p.department_id AS departmentId,
            d.dept_name AS departmentName,
            s.supplier_name AS supplierName,
            p.total_amount AS totalAmount,
            CASE WHEN BINARY LEFT(p.request_reason, CHAR_LENGTH('[STOCKON:비상대결:v1] ')) = BINARY '[STOCKON:비상대결:v1] ' AND LOCATE(CHAR(10), p.request_reason) > CHAR_LENGTH('[STOCKON:비상대결:v1] ') + 1 THEN SUBSTRING(p.request_reason, LOCATE(CHAR(10), p.request_reason) + 1) ELSE p.request_reason END AS requestReason,
            p.requested_at AS requestedAt,
            p.approved_at AS approvedAt
        FROM purchase_requests p
        JOIN departments d ON p.department_id = d.department_id
        JOIN suppliers s ON p.supplier_id = s.supplier_id
        WHERE p.purchase_id = #{purchaseId}
        """)
    Map<String, Object> findPurchaseDetail(
        @Param("purchaseId") Long purchaseId
    );

    @Select("""
        SELECT
            pri.pr_item_id AS prItemId,
            pri.item_id AS itemId,
            i.item_code AS itemCode,
            i.item_name AS itemName,
            pri.requested_qty AS requestedQty,
            i.has_expiration AS hasExpiration
        FROM purchase_request_items pri
        JOIN items i ON pri.item_id = i.item_id
        WHERE pri.purchase_id = #{purchaseId}
        ORDER BY pri.pr_item_id
        """)
    List<PurchaseItemInfo> findPurchaseItems(
        @Param("purchaseId") Long purchaseId
    );

    @Select("""
        SELECT
            pri.pr_item_id AS prItemId,
            pri.item_id AS itemId,
            i.item_code AS itemCode,
            i.item_name AS itemName,
            pri.requested_qty AS requestedQty,
            i.has_expiration AS hasExpiration
        FROM purchase_request_items pri
        JOIN items i ON pri.item_id = i.item_id
        WHERE pri.purchase_id = #{purchaseId}
        ORDER BY pri.pr_item_id
        FOR UPDATE
        """)
    List<PurchaseItemInfo> findPurchaseItemsForUpdate(
        @Param("purchaseId") Long purchaseId
    );

    @Select("""
        SELECT COUNT(*)
        FROM users
        WHERE user_id = #{receiverId}
          AND is_active = TRUE
        """)
    int countActiveReceiver(
        @Param("receiverId") Long receiverId
    );

    @Select("""
        SELECT purchase_id
        FROM purchase_requests
        WHERE purchase_id = #{purchaseId}
          AND status = 'APPROVED'
        FOR UPDATE
        """)
    Long findApprovedPurchaseForUpdate(
        @Param("purchaseId") Long purchaseId
    );

    @Insert("""
        INSERT INTO inbound_receipts (
            purchase_id,
            receiver_id,
            inbound_no,
            received_at,
            note
        )
        VALUES (
            #{purchaseId},
            #{receiverId},
            #{inboundNo},
            NOW(),
            #{note}
        )
        """)
    @Options(
        useGeneratedKeys = true,
        keyProperty = "inboundId",
        keyColumn = "inbound_id"
    )
    int insertReceipt(InboundReceiptHeader receipt);

    // 기존 날짜 컬럼을 이용한 LOT 조회
    // NULL 날짜도 동일한 값으로 비교
    @Select("""
        SELECT
            lot_id AS lotId,
            item_id AS itemId,
            lot_number AS lotNumber,
            manufacture_date AS manufactureDate,
            expiration_date AS expirationDate,
            quantity AS quantity,
            version AS version
        FROM inventory_lots
        WHERE item_id = #{itemId}
          AND lot_number = #{lotNumber}
        FOR UPDATE
        """)
    InventoryLotInfo findLotForUpdate(
        @Param("itemId") Long itemId,
        @Param("lotNumber") String lotNumber,
        @Param("manufactureDate") LocalDate manufactureDate,
        @Param("expirationDate") LocalDate expirationDate
    );

    @Insert("""
        INSERT INTO inventory_lots (
            item_id,
            lot_number,
            manufacture_date,
            expiration_date,
            quantity,
            received_at,
            updated_at,
            version
        )
        VALUES (
            #{itemId},
            #{lotNumber},
            #{manufactureDate},
            #{expirationDate},
            0,
            NOW(),
            NOW(),
            0
        )
        """)
    @Options(
        useGeneratedKeys = true,
        keyProperty = "lotId",
        keyColumn = "lot_id"
    )
    int insertLot(InventoryLotInfo lot);

    @Update("""
        UPDATE inventory_lots
        SET quantity = quantity + #{receivedQty},
            version = version + 1,
            updated_at = NOW()
        WHERE lot_id = #{lotId}
        """)
    int increaseLotQuantity(
        @Param("lotId") Long lotId,
        @Param("receivedQty") Long receivedQty
    );

    @Insert("""
        INSERT INTO inbound_receipt_items (
            inbound_id,
            purchase_id,
            pr_item_id,
            item_id,
            lot_id,
            received_qty
        )
        VALUES (
            #{inboundId},
            #{purchaseId},
            #{prItemId},
            #{itemId},
            #{lotId},
            #{receivedQty}
        )
        """)
    @Options(
        useGeneratedKeys = true,
        keyProperty = "irItemId",
        keyColumn = "ir_item_id"
    )
    int insertReceiptLine(InboundReceiptLine line);

    @Insert("""
        INSERT INTO inventory_movements (
            item_id,
            lot_id,
            ir_item_id,
            detail_id,
            stocktake_id,
            actor_id,
            movement_type,
            before_qty,
            change_qty,
            after_qty,
            occurred_at
        )
        VALUES (
            #{itemId},
            #{lotId},
            #{irItemId},
            NULL,
            NULL,
            #{actorId},
            'INBOUND',
            #{beforeQty},
            #{changeQty},
            #{afterQty},
            NOW()
        )
        """)
    int insertInboundMovement(
        @Param("itemId") Long itemId,
        @Param("lotId") Long lotId,
        @Param("irItemId") Long irItemId,
        @Param("actorId") Long actorId,
        @Param("beforeQty") Long beforeQty,
        @Param("changeQty") Long changeQty,
        @Param("afterQty") Long afterQty
    );

    @Update("""
        UPDATE purchase_requests
        SET status = 'COMPLETED',
            completed_at = NOW()
        WHERE purchase_id = #{purchaseId}
          AND status = 'APPROVED'
        """)
    int completePurchase(
        @Param("purchaseId") Long purchaseId
    );
}
