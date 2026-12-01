package com.stockon.outbound.mapper;

import com.stockon.outbound.domain.OutboundRequest;
import com.stockon.outbound.domain.OutboundRequestItem;
import com.stockon.outbound.domain.OutboundLotDetail;
import com.stockon.outbound.dto.OutboundResponse;
import com.stockon.outbound.dto.OutboundDetailResponse;

import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.List;

@Mapper
public interface OutboundMapper {

    // 출고 요청서 등록
    int insertOutboundRequest(OutboundRequest request);

    // 출고 요청 품목 등록
    int insertOutboundRequestItem(OutboundRequestItem item);

    // 전체 출고 요청 목록 조회
    List<OutboundResponse> findAll();

    // 부서별 출고 요청 목록 조회
    List<OutboundResponse> findByDepartmentId(
            @Param("departmentId") Long departmentId
    );

    // 출고 요청 기본 정보 조회
    OutboundRequest findById(
            @Param("outboundId") Long outboundId
    );

    // 출고 요청 행 잠금 조회
    OutboundRequest findByIdForUpdate(
            @Param("outboundId") Long outboundId
    );

    // 출고 요청 상세 조회
    OutboundDetailResponse findDetailById(
            @Param("outboundId") Long outboundId
    );

    // 출고 요청 품목 목록 조회
    List<OutboundRequestItem> findItemsByOutboundId(
            @Param("outboundId") Long outboundId
    );

    // 실제 LOT 차감 내역 등록
    int insertOutboundLotDetail(OutboundLotDetail detail);

    // 출고 요청 승인 처리
    int approveOutbound(
            @Param("outboundId") Long outboundId,
            @Param("approverId") Long approverId
    );

    // 출고 요청 반려 처리
    int rejectOutbound(
            @Param("outboundId") Long outboundId,
            @Param("approverId") Long approverId
    );

    // 출고 요청 취소 처리
    int cancelOutbound(
            @Param("outboundId") Long outboundId,
            @Param("requesterId") Long requesterId
    );

    @org.apache.ibatis.annotations.Select("""
        SELECT i.item_id, i.item_code AS sku, i.item_name, i.unit, i.has_expiration,
               SUM(l.quantity) AS available_qty
        FROM items i JOIN inventory_lots l ON l.item_id = i.item_id
        WHERE i.department_id = #{departmentId} AND i.is_active = 1 AND l.quantity > 0
          AND (l.expiration_date IS NULL OR l.expiration_date >= CURRENT_DATE)
          AND (i.has_expiration = 0 OR l.expiration_date IS NOT NULL)
        GROUP BY i.item_id, i.item_code, i.item_name, i.unit, i.has_expiration
        ORDER BY i.item_name, i.item_id
        """)
    List<com.stockon.outbound.dto.OutboundItemOption> findAvailableItems(@Param("departmentId") Long departmentId);
}