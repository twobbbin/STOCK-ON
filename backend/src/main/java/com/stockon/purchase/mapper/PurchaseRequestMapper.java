package com.stockon.purchase.mapper;

import com.stockon.purchase.dto.PurchaseRequestDto;
import java.math.BigDecimal;
import java.util.List;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

@Mapper
public interface PurchaseRequestMapper {
    PurchaseRequestDto.UserContext findUserContext(@Param("userId") Long userId);
    PurchaseRequestDto.UserContext findFirstActiveUser();
    Long findDepartmentIdByName(@Param("departmentName") String departmentName);
    Boolean isSupplierActive(@Param("supplierId") Long supplierId);
    PurchaseRequestDto.ItemInfo findItemInfo(@Param("itemId") Long itemId);

    void insertHeader(
            @Param("holder") PurchaseRequestDto.Response holder,
            @Param("requestNo") String requestNo,
            @Param("departmentId") Long departmentId,
            @Param("supplierId") Long supplierId,
            @Param("requesterId") Long requesterId,
            @Param("status") String status,
            @Param("totalAmount") BigDecimal totalAmount,
            @Param("requestReason") String requestReason,
            @Param("expectedDate") String expectedDate);

    void insertItem(
            @Param("purchaseId") Long purchaseId,
            @Param("itemId") Long itemId,
            @Param("orderedQty") Integer orderedQty,
            @Param("unitPrice") BigDecimal unitPrice);

    List<PurchaseRequestDto.Response> findAll(
            @Param("departmentId") Long departmentId,
            @Param("requesterId") Long requesterId,
            @Param("status") String status,
            @Param("hasExecDelegation") boolean hasExecDelegation);

    PurchaseRequestDto.Response findById(@Param("purchaseId") Long purchaseId);
    List<PurchaseRequestDto.LineResponse> findLinesByPurchaseId(@Param("purchaseId") Long purchaseId);
    List<PurchaseRequestDto.ApprovalEntry> findApprovalEntries(@Param("purchaseId") Long purchaseId);
    int cancelPurchase(@Param("purchaseId") Long purchaseId);
}
