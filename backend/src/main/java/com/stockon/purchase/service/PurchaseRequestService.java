package com.stockon.purchase.service;

import com.stockon.purchase.dto.PurchaseRequestDto;
import com.stockon.purchase.mapper.PurchaseRequestMapper;
import java.math.BigDecimal;
import java.time.LocalDateTime;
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

    private PurchaseRequestDto.UserContext resolveUser(Long userId) {
        PurchaseRequestDto.UserContext user = (userId != null)
                ? purchaseRequestMapper.findUserContext(userId)
                : purchaseRequestMapper.findFirstActiveUser();
        if (user == null || !Boolean.TRUE.equals(user.getIsActive())) {
            throw new IllegalArgumentException("유효하지 않거나 비활성화된 사용자입니다.");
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

    private boolean isGlobalViewer(String role) {
        String uiRole = toUiRole(role);
        return "EXECUTIVE".equals(uiRole) || "SYSTEM_ADMIN".equals(uiRole);
    }

    private boolean isManagerOrAbove(String role) {
        String uiRole = toUiRole(role);
        return "DEPT_MANAGER".equals(uiRole) || "EXECUTIVE".equals(uiRole) || "SYSTEM_ADMIN".equals(uiRole);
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
        submitEntry.setTimestamp(po.getRequestDate());
        entries.add(submitEntry);

        entries.addAll(purchaseRequestMapper.findApprovalEntries(purchaseId));
        po.setApprovalHistory(entries);
    }

    @Transactional
    public PurchaseRequestDto.Response createPurchaseOrder(Long userId, PurchaseRequestDto.CreateRequest req) {
        PurchaseRequestDto.UserContext user = resolveUser(userId);
        Long targetDeptId = user.getDepartmentId();
        if (req.getTeam() != null && !req.getTeam().isBlank()) {
            Long reqDeptId = purchaseRequestMapper.findDepartmentIdByName(req.getTeam().trim());
            if (reqDeptId != null) {
                targetDeptId = reqDeptId;
            }
        }
        if (targetDeptId == null) {
            throw new IllegalStateException("소속 부서 정보를 확인할 수 없습니다.");
        }

        Boolean supplierActive = purchaseRequestMapper.isSupplierActive(req.getSupplierId());
        if (supplierActive == null || !supplierActive) {
            throw new IllegalArgumentException("존재하지 않거나 비활성화된 거래처입니다. ID=" + req.getSupplierId());
        }

        Set<Long> seenItemIds = new HashSet<>();
        BigDecimal totalAmount = BigDecimal.ZERO;
        List<PurchaseRequestDto.ItemInfo> validatedItems = new ArrayList<>();

        for (PurchaseRequestDto.LineRequest lineReq : req.getLines()) {
            if (!seenItemIds.add(lineReq.getItemId())) {
                throw new IllegalArgumentException("동일 발주서에 중복된 품목이 포함되어 있습니다. itemId=" + lineReq.getItemId());
            }
            PurchaseRequestDto.ItemInfo itemInfo = purchaseRequestMapper.findItemInfo(lineReq.getItemId());
            if (itemInfo == null || !Boolean.TRUE.equals(itemInfo.getIsActive())) {
                throw new IllegalArgumentException("존재하지 않거나 비활성화된 품목입니다. itemId=" + lineReq.getItemId());
            }
            if (!isGlobalViewer(user.getRole()) && !targetDeptId.equals(itemInfo.getDepartmentId())) {
                throw new IllegalStateException("타 부서 품목은 발주 신청할 수 없습니다. itemId=" + lineReq.getItemId());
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
        Long filterDeptId = isGlobalViewer(user.getRole()) ? null : user.getDepartmentId();
        List<PurchaseRequestDto.Response> list = purchaseRequestMapper.findAll(filterDeptId, status);
        for (PurchaseRequestDto.Response po : list) {
            hydrateDetails(po);
        }
        return list;
    }

    public PurchaseRequestDto.Response getPurchaseOrderDetail(Long userId, Long purchaseId) {
        PurchaseRequestDto.UserContext user = resolveUser(userId);
        PurchaseRequestDto.Response detail = purchaseRequestMapper.findById(purchaseId);
        if (detail == null) {
            throw new IllegalArgumentException("존재하지 않는 발주서입니다. ID=" + purchaseId);
        }
        hydrateDetails(detail);
        return detail;
    }

    @Transactional
    public PurchaseRequestDto.Response cancelPurchaseOrder(Long userId, Long purchaseId) {
        PurchaseRequestDto.UserContext user = resolveUser(userId);
        PurchaseRequestDto.Response detail = purchaseRequestMapper.findById(purchaseId);
        if (detail == null) {
            throw new IllegalArgumentException("존재하지 않는 발주서입니다. ID=" + purchaseId);
        }
        if (!"PENDING_MANAGER".equals(detail.getStatus()) && !"PENDING_EXECUTIVE".equals(detail.getStatus())) {
            throw new IllegalStateException("결재 대기 상태의 발주서만 취소할 수 있습니다. 현재 상태=" + detail.getStatus());
        }
        purchaseRequestMapper.cancelPurchase(purchaseId);
        return getPurchaseOrderDetail(user.getUserId(), purchaseId);
    }
}
