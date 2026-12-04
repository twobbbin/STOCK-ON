package com.stockon.approval.mapper;

import com.stockon.approval.dto.ApprovalDto;
import java.util.List;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

@Mapper
public interface ApprovalMapper {
    List<ApprovalDto.DelegationResponse> findAllDelegations();
    ApprovalDto.DelegationResponse findDelegationById(@Param("delegationId") Long delegationId);
    List<ApprovalDto.DelegationResponse> findActiveExecDelegationsForUser(@Param("delegateId") Long delegateId);

    void insertDelegation(
            @Param("holder") ApprovalDto.DelegationResponse holder,
            @Param("req") ApprovalDto.DelegationCreateRequest req);

    int toggleDelegation(@Param("delegationId") Long delegationId);

    ApprovalDto.DocHeader findPurchaseHeader(@Param("purchaseId") Long purchaseId);
    ApprovalDto.DocHeader findOutboundHeader(@Param("outboundId") Long outboundId);

    int updatePurchaseStatus(
            @Param("purchaseId") Long purchaseId,
            @Param("status") String status,
            @Param("approverId") Long approverId,
            @Param("setApprovedAt") boolean setApprovedAt);

    int updateOutboundStatus(
            @Param("outboundId") Long outboundId,
            @Param("status") String status,
            @Param("approverId") Long approverId,
            @Param("setApprovedAt") boolean setApprovedAt);

    List<Long> findActorApprovalHistory(
            @Param("purchaseId") Long purchaseId,
            @Param("outboundId") Long outboundId,
            @Param("approverId") Long approverId);

    void insertApprovalHistory(
            @Param("purchaseId") Long purchaseId,
            @Param("outboundId") Long outboundId,
            @Param("approverId") Long approverId,
            @Param("approverRole") String approverRole,
            @Param("action") String action,
            @Param("approvalMode") String approvalMode,
            @Param("comment") String comment);

    List<ApprovalDto.OutboundItemRow> findOutboundItems(@Param("outboundId") Long outboundId);
    List<ApprovalDto.LotRow> findAvailableLotsForUpdate(@Param("itemId") Long itemId);

    int deductLotQuantity(@Param("lotId") Long lotId, @Param("deductQty") Integer deductQty);

    void insertOutboundMovement(
            @Param("itemId") Long itemId,
            @Param("lotId") Long lotId,
            @Param("actorId") Long actorId,
            @Param("beforeQty") Integer beforeQty,
            @Param("changeQty") Integer changeQty,
            @Param("afterQty") Integer afterQty);
}
