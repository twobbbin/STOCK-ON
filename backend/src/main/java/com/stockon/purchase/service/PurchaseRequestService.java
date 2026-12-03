package com.stockon.purchase.service;

import com.stockon.common.exception.BusinessException;
import com.stockon.common.exception.ErrorCode;

import com.stockon.purchase.dto.PurchaseRequestDto;
import com.stockon.purchase.mapper.PurchaseRequestMapper;
import com.stockon.approval.mapper.ApprovalMapper;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeParseException;
import java.util.Objects;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.concurrent.ThreadLocalRandom;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class PurchaseRequestService {

    private final PurchaseRequestMapper purchaseRequestMapper;
    private final ApprovalMapper approvalMapper;

    private PurchaseRequestDto.UserContext resolveUser(Long userId) {
        if (userId == null) {
            throw new BusinessException(ErrorCode.UNAUTHORIZED, "사용자 ID가 필요합니다.");
        }

        PurchaseRequestDto.UserContext user =
                purchaseRequestMapper.findUserContext(userId);
        if (user == null || !Boolean.TRUE.equals(user.getIsActive())) {
            throw new BusinessException(ErrorCode.UNAUTHORIZED, "유효하지 않거나 비활성화된 사용자입니다.");
        }
        return user;
    }

    private String toUiRole(String dbRole) {
        if (dbRole == null) return "GENERAL_STAFF";
        return switch (dbRole) {
            case "ROLE_STAFF" -> "GENERAL_STAFF";
            case "ROLE_MANAGER" -> "DEPT_MANAGER";
            case "ROLE_DIRECTOR" -> "EXECUTIVE";
            case "ROLE_SYS_ADMIN" -> "SYSTEM_ADMIN";
            default -> dbRole;
        };
    }

    private boolean isGeneralStaff(String role) {
        return "GENERAL_STAFF".equals(toUiRole(role));
    }

    private boolean isGlobalViewer(String role) {
        String uiRole = toUiRole(role);
        return "EXECUTIVE".equals(uiRole) || "SYSTEM_ADMIN".equals(uiRole);
    }

    private boolean isManagerOrAbove(String role) {
        String uiRole = toUiRole(role);
        return "DEPT_MANAGER".equals(uiRole) || "EXECUTIVE".equals(uiRole) || "SYSTEM_ADMIN".equals(uiRole);
    }

    private boolean hasActiveExecDelegation(
            PurchaseRequestDto.UserContext user) {
        return "DEPT_MANAGER".equals(toUiRole(user.getRole()))
                && !approvalMapper.findActiveExecDelegationsForUser(
                        user.getUserId()).isEmpty();
    }

    private void hydrateDetails(PurchaseRequestDto.Response po) {
        Long purchaseId = Long.valueOf(po.getId());
        po.setLines(purchaseRequestMapper.findLinesByPurchaseId(purchaseId));

        List<PurchaseRequestDto.ApprovalEntry> entries = new ArrayList<>();
        PurchaseRequestDto.UserContext requester = purchaseRequestMapper.findUserContext(Long.valueOf(po.getRequesterId()));

        PurchaseRequestDto.ApprovalEntry submitEntry = new PurchaseRequestDto.ApprovalEntry();
        submitEntry.setStep(0);
        submitEntry.setStepName("발주 요청 상신");
        submitEntry.setApproverId(po.getRequesterId());
        submitEntry.setApproverName(po.getRequesterName());
        submitEntry.setApproverRole(requester != null ? toUiRole(requester.getRole()) : "GENERAL_STAFF");
        submitEntry.setAction("SUBMITTED");
        submitEntry.setComment(po.getNote() != null && !po.getNote().isBlank() ? po.getNote() : "발주 결재 요청드립니다.");
        submitEntry.setTimestamp(po.getRequestedAt());
        submitEntry.setIsDelegated(false);
        entries.add(submitEntry);

        entries.addAll(purchaseRequestMapper.findApprovalEntries(purchaseId));
        if ("CANCELLED".equals(po.getStatus())
                && po.getCancelledAt() != null) {

            PurchaseRequestDto.ApprovalEntry cancelEntry =
                    new PurchaseRequestDto.ApprovalEntry();

            cancelEntry.setStep(entries.size());
            cancelEntry.setStepName("발주 요청 취소");
            cancelEntry.setApproverId(po.getRequesterId());
            cancelEntry.setApproverName(po.getRequesterName());
            cancelEntry.setApproverRole(
                    requester != null
                            ? toUiRole(requester.getRole())
                            : "GENERAL_STAFF"
            );
            cancelEntry.setAction("CANCELLED");
            cancelEntry.setComment("발주 요청이 취소되었습니다.");
            cancelEntry.setTimestamp(po.getCancelledAt());
            cancelEntry.setIsDelegated(false);

            entries.add(cancelEntry);
        }

        po.setApprovalHistory(entries);
    }

    @Transactional
    public PurchaseRequestDto.Response createPurchaseOrder(Long userId, PurchaseRequestDto.CreateRequest req) {
        PurchaseRequestDto.UserContext user = resolveUser(userId);
        Long targetDeptId = user.getDepartmentId();
        if (req.getTeam() != null && !req.getTeam().isBlank()) {
            Long reqDeptId = purchaseRequestMapper.findDepartmentIdByName(req.getTeam().trim());
            if (reqDeptId == null) {
                throw new BusinessException(ErrorCode.DEPARTMENT_NOT_FOUND, "존재하지 않는 부서입니다.");
            }

            if (!isGlobalViewer(user.getRole())
                    && !Objects.equals(user.getDepartmentId(), reqDeptId)) {
                throw new BusinessException(ErrorCode.ACCESS_DENIED, "타부서 명의로 발주를 신청할 수 없습니다.");
            }

            targetDeptId = reqDeptId;
        }
        if (targetDeptId == null) {
            throw new BusinessException(ErrorCode.INVALID_DEPARTMENT, "소속 부서 정보를 확인할 수 없습니다.");
        }

        if (req.getExpectedDate() == null
                || req.getExpectedDate().isBlank()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "입고 희망일은 필수입니다.");
        }

        LocalDate expectedDate;
        try {
            expectedDate = LocalDate.parse(req.getExpectedDate());
        } catch (DateTimeParseException e) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "입고 희망일은 yyyy-MM-dd 형식이어야 합니다.");
        }

        if (expectedDate.isBefore(LocalDate.now())) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "입고 희망일은 오늘보다 이전일 수 없습니다.");
        }

        Boolean supplierActive = purchaseRequestMapper.isSupplierActive(req.getSupplierId());
        if (supplierActive == null || !supplierActive) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "존재하지 않거나 비활성화된 거래처입니다. ID=" + req.getSupplierId());
        }

        Set<Long> seenItemIds = new HashSet<>();
        BigDecimal totalAmount = BigDecimal.ZERO;
        List<PurchaseRequestDto.ItemInfo> validatedItems = new ArrayList<>();

        for (PurchaseRequestDto.LineRequest lineReq : req.getLines()) {
            if (!seenItemIds.add(lineReq.getItemId())) {
                throw new BusinessException(ErrorCode.INVALID_INPUT, "동일 발주서에 중복된 품목이 포함되어 있습니다. itemId=" + lineReq.getItemId());
            }
            PurchaseRequestDto.ItemInfo itemInfo = purchaseRequestMapper.findItemInfo(lineReq.getItemId());
            if (itemInfo == null || !Boolean.TRUE.equals(itemInfo.getIsActive())) {
                throw new BusinessException(ErrorCode.INVALID_INPUT, "존재하지 않거나 비활성화된 품목입니다. itemId=" + lineReq.getItemId());
            }
            if (!isGlobalViewer(user.getRole()) && !targetDeptId.equals(itemInfo.getDepartmentId())) {
                throw new BusinessException(ErrorCode.ACCESS_DENIED, "타 부서 품목은 발주 신청할 수 없습니다. itemId=" + lineReq.getItemId());
            }
            validatedItems.add(itemInfo);
            totalAmount = totalAmount.add(itemInfo.getUnitPrice().multiply(BigDecimal.valueOf(lineReq.getOrderedQty())));
        }

        String poNo = "PO-" + LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyyMMddHHmm"))
                + "-" + ThreadLocalRandom.current().nextInt(100, 999);
        String initialStatus = isManagerOrAbove(user.getRole()) ? "PENDING_EXECUTIVE" : "PENDING_MANAGER";
        String reason = (req.getNote() != null && !req.getNote().isBlank()) ? req.getNote().trim() : "정기 발주 요청";

        PurchaseRequestDto.Response holder = new PurchaseRequestDto.Response();
        purchaseRequestMapper.insertHeader(
                holder, poNo, targetDeptId, req.getSupplierId(), user.getUserId(),
                initialStatus, totalAmount, reason, req.getExpectedDate());

        Long newPurchaseId = Long.valueOf(holder.getId());
        List<PurchaseRequestDto.LineRequest> lines = req.getLines();
        for (int i = 0; i < lines.size(); i++) {
            PurchaseRequestDto.LineRequest lineReq = lines.get(i);
            PurchaseRequestDto.ItemInfo info = validatedItems.get(i);
            purchaseRequestMapper.insertItem(newPurchaseId, lineReq.getItemId(), lineReq.getOrderedQty(), info.getUnitPrice());
        }

        return getPurchaseOrderDetail(user.getUserId(), newPurchaseId);
    }

    public List<PurchaseRequestDto.Response> getPurchaseOrders(Long userId, String status) {
        PurchaseRequestDto.UserContext user = resolveUser(userId);
        if (!isGlobalViewer(user.getRole())
                && user.getDepartmentId() == null) {
            throw new BusinessException(ErrorCode.INVALID_DEPARTMENT, "소속 부서 정보가 없습니다.");
        }

        Long filterRequesterId =
                isGeneralStaff(user.getRole())
                        ? user.getUserId() : null;

        Long filterDeptId = isGlobalViewer(user.getRole())
                ? null : user.getDepartmentId();
        List<PurchaseRequestDto.Response> list = purchaseRequestMapper.findAll(
                filterDeptId,
                filterRequesterId,
                status,
                hasActiveExecDelegation(user));
        for (PurchaseRequestDto.Response po : list) {
            hydrateDetails(po);
        }
        return list;
    }

    public PurchaseRequestDto.Response getPurchaseOrderDetail(Long userId, Long purchaseId) {
        PurchaseRequestDto.UserContext user = resolveUser(userId);
        PurchaseRequestDto.Response detail = purchaseRequestMapper.findById(purchaseId);
        if (detail == null) {
            throw new BusinessException(ErrorCode.NOT_FOUND, "존재하지 않는 발주서입니다. ID=" + purchaseId);
        }
        if (!isGlobalViewer(user.getRole())
                && (user.getDepartmentName() == null
                || !Objects.equals(user.getDepartmentName(), detail.getTeam()))
                && !(hasActiveExecDelegation(user)
                    && "PENDING_EXECUTIVE".equals(detail.getStatus()))) {
            throw new BusinessException(ErrorCode.ACCESS_DENIED, "타부서 발주서는 조회할 수 없습니다.");
        }

        if (isGeneralStaff(user.getRole())
                && !String.valueOf(user.getUserId())
                        .equals(detail.getRequesterId())) {
            throw new BusinessException(ErrorCode.ACCESS_DENIED, "본인이 상신한 발주서만 조회할 수 있습니다.");
        }

        hydrateDetails(detail);
        return detail;
    }

    @Transactional
    public PurchaseRequestDto.Response cancelPurchaseOrder(Long userId, Long purchaseId) {
        PurchaseRequestDto.UserContext user = resolveUser(userId);
        PurchaseRequestDto.Response detail = purchaseRequestMapper.findById(purchaseId);
        if (detail == null) {
            throw new BusinessException(ErrorCode.NOT_FOUND, "존재하지 않는 발주서입니다. ID=" + purchaseId);
        }
        if (!String.valueOf(user.getUserId()).equals(detail.getRequesterId())) {
            throw new BusinessException(ErrorCode.ACCESS_DENIED, "본인이 상신한 발주서만 취소할 수 있습니다.");
        }

        if (!"PENDING_MANAGER".equals(detail.getStatus()) && !"PENDING_EXECUTIVE".equals(detail.getStatus())) {
            throw new BusinessException(ErrorCode.INVALID_DOCUMENT_STATUS, "결재 대기 상태의 발주서만 취소할 수 있습니다. 현재 상태=" + detail.getStatus());
        }
        int updatedRows = purchaseRequestMapper.cancelPurchase(purchaseId);

        if (updatedRows != 1) {
            throw new BusinessException(ErrorCode.INVALID_DOCUMENT_STATUS, "발주 상태가 변경되어 취소할 수 없습니다.");
        }
        return getPurchaseOrderDetail(user.getUserId(), purchaseId);
    }
}
