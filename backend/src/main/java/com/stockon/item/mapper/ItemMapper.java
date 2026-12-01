
package com.stockon.item.mapper;

import java.util.List;
import java.util.Map;

import org.apache.ibatis.annotations.Insert;
import org.apache.ibatis.annotations.Options;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;
import org.apache.ibatis.annotations.Update;
import org.apache.ibatis.annotations.Mapper;

import com.stockon.item.dto.ItemCreateRequest;
import com.stockon.item.dto.ItemUpdateRequest;

@Mapper
public interface ItemMapper {

    // 품목 목록 조회 및 검색
    @Select("""
        <script>
        SELECT
            item_id,
            department_id,
            item_code,
            item_name,
            category,
            unit,
            has_expiration,
            safety_stock,
            unit_price,
            is_active,
            created_at,
            updated_at
        FROM items
        WHERE 1 = 1

        <if test="keyword != null and keyword != ''">
            AND (
                item_code LIKE CONCAT('%', #{keyword}, '%')
                OR item_name LIKE CONCAT('%', #{keyword}, '%')
                OR category LIKE CONCAT('%', #{keyword}, '%')
            )
        </if>

        <if test="departmentId != null">
            AND department_id = #{departmentId}
        </if>

        <if test="isActive != null">
            AND is_active = #{isActive}
        </if>

        ORDER BY item_id DESC
        </script>
    """)
    List<Map<String, Object>> findAll(
        @Param("keyword") String keyword,
        @Param("departmentId") Long departmentId,
        @Param("isActive") Boolean isActive
    );

    // 품목 상세 조회
    @Select("""
        SELECT
            item_id,
            department_id,
            item_code,
            item_name,
            category,
            unit,
            has_expiration,
            safety_stock,
            unit_price,
            is_active,
            created_at,
            updated_at
        FROM items
        WHERE item_id = #{itemId}
    """)
    Map<String, Object> findById(
        @Param("itemId") Long itemId
    );

    // 품목 코드 중복 확인
    @Select("""
        SELECT COUNT(*)
        FROM items
        WHERE item_code = #{itemCode}
    """)
    int countByItemCode(
        @Param("itemCode") String itemCode
    );

    // 수정 대상 외의 품목 코드 중복 확인
    @Select("""
        SELECT COUNT(*)
        FROM items
        WHERE item_code = #{itemCode}
          AND item_id <> #{itemId}
    """)
    int countByItemCodeExceptId(
        @Param("itemCode") String itemCode,
        @Param("itemId") Long itemId
    );

    // 부서 존재 및 활성 상태 확인
    @Select("""
        SELECT COUNT(*)
        FROM departments
        WHERE department_id = #{departmentId}
          AND is_active = 1
    """)
    int countActiveDepartment(
        @Param("departmentId") Long departmentId
    );

    // 품목 등록
    @Insert("""
        INSERT INTO items (
            department_id,
            item_code,
            item_name,
            category,
            unit,
            has_expiration,
            safety_stock,
            unit_price
        ) VALUES (
            #{departmentId},
            #{itemCode},
            #{itemName},
            #{category},
            #{unit},
            #{hasExpiration},
            #{safetyStock},
            #{unitPrice}
        )
    """)
    @Options(
        useGeneratedKeys = true,
        keyProperty = "itemId",
        keyColumn = "item_id"
    )
    int insert(ItemCreateRequest request);

    // 품목 정보 수정
    @Update("""
        UPDATE items
        SET
            department_id = #{request.departmentId},
            item_code = #{request.itemCode},
            item_name = #{request.itemName},
            category = #{request.category},
            unit = #{request.unit},
            has_expiration = #{request.hasExpiration},
            safety_stock = #{request.safetyStock},
            unit_price = #{request.unitPrice}
        WHERE item_id = #{itemId}
    """)
    int update(
        @Param("itemId") Long itemId,
        @Param("request") ItemUpdateRequest request
    );

    // 품목 활성화 및 비활성화
    @Update("""
        UPDATE items
        SET is_active = #{active}
        WHERE item_id = #{itemId}
    """)
    int updateActiveStatus(
        @Param("itemId") Long itemId,
        @Param("active") Boolean active
    );
}
