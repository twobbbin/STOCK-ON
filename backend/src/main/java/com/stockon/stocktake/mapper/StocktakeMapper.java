
package com.stockon.stocktake.mapper;

import com.stockon.stocktake.dto.StocktakeInsert;
import com.stockon.stocktake.dto.StocktakeLotInfo;

import org.apache.ibatis.annotations.Insert;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Options;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;
import org.apache.ibatis.annotations.Update;

import java.util.List;

@Mapper
public interface StocktakeMapper {

    // 실사 대상 LOT 조회
    @Select("""
        <script>
        SELECT
            il.lot_id AS lotId,
            i.item_id AS itemId,
            i.department_id AS departmentId,
            d.dept_name AS departmentName,
            i.item_code AS itemCode,
            i.item_name AS itemName,
            i.unit AS unit,
            il.lot_number AS lotNumber,
            il.quantity AS quantity,
            il.version AS version
        FROM inventory_lots il
        JOIN items i ON il.item_id = i.item_id
        JOIN departments d ON i.department_id = d.department_id
        WHERE 1 = 1

        <if test="departmentId != null">
            AND i.department_id = #{departmentId}
        </if>

        <if test="keyword != null and keyword != ''">
            AND (
                i.item_code LIKE CONCAT('%', #{keyword}, '%')
                OR i.item_name LIKE CONCAT('%', #{keyword}, '%')
                OR il.lot_number LIKE CONCAT('%', #{keyword}, '%')
            )
        </if>

        ORDER BY i.item_name, il.lot_number
        </script>
        """)
    List<StocktakeLotInfo> findStocktakeLots(
        @Param("departmentId") Long departmentId,
        @Param("keyword") String keyword
    );

    // 실사 처리 전 LOT 잠금 및 최신 수량 조회
    @Select("""
        SELECT
            il.lot_id AS lotId,
            i.item_id AS itemId,
            i.department_id AS departmentId,
            d.dept_name AS departmentName,
            i.item_code AS itemCode,
            i.item_name AS itemName,
            i.unit AS unit,
            il.lot_number AS lotNumber,
            il.quantity AS quantity,
            il.version AS version
        FROM inventory_lots il
        JOIN items i ON il.item_id = i.item_id
        JOIN departments d ON i.department_id = d.department_id
        WHERE il.lot_id = #{lotId}
        FOR UPDATE
        """)
    StocktakeLotInfo findLotForUpdate(
        @Param("lotId") Long lotId
    );

    // 실사 담당자 활성 상태 확인
    @Select("""
        SELECT COUNT(*)
        FROM users
        WHERE user_id = #{checkerId}
          AND is_active = TRUE
        """)
    int countActiveChecker(
        @Param("checkerId") Long checkerId
    );

    // 실사 결과 등록
    @Insert("""
        INSERT INTO stocktakes (
            department_id,
            lot_id,
            checker_id,
            system_qty,
            actual_qty,
            expected_version,
            reason,
            checked_at
        )
        VALUES (
            #{departmentId},
            #{lotId},
            #{checkerId},
            #{systemQty},
            #{actualQty},
            #{expectedVersion},
            #{reason},
            NOW()
        )
        """)
    @Options(
        useGeneratedKeys = true,
        keyProperty = "stocktakeId",
        keyColumn = "stocktake_id"
    )
    int insertStocktake(StocktakeInsert stocktake);

    // 실제 수량으로 재고 즉시 조정
    @Update("""
        UPDATE inventory_lots
        SET quantity = #{actualQty},
            version = version + 1,
            updated_at = NOW()
        WHERE lot_id = #{lotId}
          AND version = #{expectedVersion}
        """)
    int updateLotQuantity(
        @Param("lotId") Long lotId,
        @Param("actualQty") Long actualQty,
        @Param("expectedVersion") Long expectedVersion
    );

    // 재고 조정 이동 내역 등록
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
            NULL,
            NULL,
            #{stocktakeId},
            #{checkerId},
            'ADJUSTMENT',
            #{systemQty},
            #{changeQty},
            #{actualQty},
            NOW()
        )
        """)
    int insertAdjustmentMovement(
        @Param("itemId") Long itemId,
        @Param("lotId") Long lotId,
        @Param("stocktakeId") Long stocktakeId,
        @Param("checkerId") Long checkerId,
        @Param("systemQty") Long systemQty,
        @Param("changeQty") Long changeQty,
        @Param("actualQty") Long actualQty
    );

    // 감사 로그 등록
    @Insert("""
        INSERT INTO audit_logs (
            actor_id,
            action_type,
            target_entity,
            target_id,
            detail,
            before_data,
            after_data,
            created_at
        )
        VALUES (
            #{checkerId},
            'STOCKTAKE',
            'INVENTORY_LOT',
            #{lotId},
            #{reason},
            CAST(#{beforeData} AS JSON),
            CAST(#{afterData} AS JSON),
            NOW()
        )
        """)
    int insertAuditLog(
        @Param("checkerId") Long checkerId,
        @Param("lotId") Long lotId,
        @Param("reason") String reason,
        @Param("beforeData") String beforeData,
        @Param("afterData") String afterData
    );
}
