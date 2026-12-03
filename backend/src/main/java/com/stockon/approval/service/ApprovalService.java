package com.stockon.approval.service;

import com.stockon.common.exception.BusinessException;
import com.stockon.common.exception.ErrorCode;

import com.stockon.approval.dto.ApprovalDto;
import com.stockon.approval.mapper.ApprovalMapper;
import com.stockon.purchase.dto.PurchaseRequestDto;
import com.stockon.purchase.mapper.PurchaseRequestMapper;
import java.util.List;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class ApprovalService {

    private final ApprovalMapper approvalMapper;
    private final PurchaseRequestMapper purchaseRequestMapper;

    private PurchaseRequestDto.UserContext resolveUser(Long userId) {
        if (userId == null) {
            throw new BusinessException(ErrorCode.UNAUTHORIZED, "사용자 인증 정보가 필요합니다.");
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

    private void validateDelegationManager(
            PurchaseRequestDto.UserContext actor,
            Long delegatorId) {

        String role = toUiRole(actor.getRole());

        if ("SYSTEM_ADMIN".equals(role)) {
            return;
        }

        if ("EXECUTIVE".equals(role)
                && actor.getUserId().equals(delegatorId)) {
            return;
        }

        throw new BusinessException(ErrorCode.ACCESS_DENIED, "비상대결 위임 관리 권한이 없습니다.");
    }

    private void validateDelegation(
            Long delegatorId, Long delegateId,
            String startDate, String endDate) {

        if (delegatorId.equals(delegateId)) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "위임자와 대결자는 동일인일 수 없습니다.");
        }

        PurchaseRequestDto.UserContext delegator =
                purchaseRequestMapper.findUserContext(delegatorId);

        PurchaseRequestDto.UserContext delegate =
                purchaseRequestMapper.findUserContext(delegateId);

        if (delegator == null || delegate == null
                || !Boolean.TRUE.equals(delegator.getIsActive())
                || !Boolean.TRUE.equals(delegate.getIsActive())) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "활성 상태의 사용자만 위임할 수 있습니다.");
        }

        if (!"EXECUTIVE".equals(toUiRole(delegator.getRole()))) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "총괄 책임자만 위임자가 될 수 있습니다.");
        }

        if (!"DEPT_MANAGER".equals(toUiRole(delegate.getRole()))) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "부서 팀장만 비상대결자가 될 수 있습니다.");
        }

        try {
            LocalDate start = LocalDate.parse(startDate);
            LocalDate end = LocalDate.parse(endDate);

            if (end.isBefore(start)) {
                throw new BusinessException(ErrorCode.INVALID_INPUT, "종료일은 시작일보다 빠를 수 없습니다.");
            }

            if (end.isBefore(LocalDate.now())) {
                throw new BusinessException(ErrorCode.INVALID_INPUT, "이미 종료된 위임 기간입니다.");
            }

        } catch (DateTimeParseException e) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "위임 날짜 형식이 올바르지 않습니다.");
        }
    }

    public List<ApprovalDto.DelegationResponse> getDelegations(
            Long actorId) {

        resolveUser(actorId);
        return approvalMapper.findAllDelegations();
    }

    @Transactional
    public ApprovalDto.DelegationResponse createDelegation(
            Long actorId,
            ApprovalDto.DelegationCreateRequest req) {

        PurchaseRequestDto.UserContext actor = resolveUser(actorId);

        validateDelegationManager(actor, req.getDelegatorId());

        validateDelegation(
                req.getDelegatorId(),
                req.getDelegateId(),
                req.getStartDate(),
                req.getEndDate());

        ApprovalDto.DelegationResponse holder =
                new ApprovalDto.DelegationResponse();

        approvalMapper.insertDelegation(holder, req);

        return approvalMapper.findDelegationById(
                Long.valueOf(holder.getId()));
    }

    @Transactional
    public ApprovalDto.DelegationResponse toggleDelegation(
            Long actorId, Long delegationId) {

        PurchaseRequestDto.UserContext actor = resolveUser(actorId);

        ApprovalDto.DelegationResponse target =
                approvalMapper.findDelegationById(delegationId);

        if (target == null) {
            throw new BusinessException(ErrorCode.NOT_FOUND, "존재하지 않는 비상대결 설정입니다.");
        }

        Long delegatorId = Long.valueOf(target.getDelegatorId());

        validateDelegationManager(actor, delegatorId);

        if (!Boolean.TRUE.equals(target.getActive())) {
            validateDelegation(
                    delegatorId,
                    Long.valueOf(target.getDelegateId()),
                    target.getStartDate(),
                    target.getEndDate());
        }

        ensureUpdated(
                approvalMapper.toggleDelegation(delegationId));

        return approvalMapper.findDelegationById(delegationId);
    }

    @Transactional
    public ApprovalDto.ProcessResponse processApproval(Long actorId, ApprovalDto.ProcessRequest req) {
        PurchaseRequestDto.UserContext actor = resolveUser(actorId);
        String uiRole = toUiRole(actor.getRole());
        String docType = req.getDocType().trim().toUpperCase();
        String decision = req.getDecision().trim().toUpperCase();

        boolean isPo = "PO".equals(docType);
        boolean isOutbound = "OUTBOUND".equals(docType);
        if (!isPo && !isOutbound) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "지원하지 않는 문서 유형입니다: " + docType);
        }
        if (!"APPROVE".equals(decision) && !"REJECT".equals(decision)) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "결재 결정은 APPROVE 또는 REJECT여야 합니다.");
        }

        ApprovalDto.DocHeader doc = isPo
                ? approvalMapper.findPurchaseHeader(req.getDocId())
                : approvalMapper.findOutboundHeader(req.getDocId());

        if (doc == null) {
            throw new BusinessException(ErrorCode.NOT_FOUND, "결재 문서를 찾을 수 없습니다. ID=" + req.getDocId());
        }
        if (!"PENDING_MANAGER".equals(doc.getStatus()) && !"PENDING_EXECUTIVE".equals(doc.getStatus())) {
            throw new BusinessException(ErrorCode.INVALID_DOCUMENT_STATUS, "결재 대기 중인 문서만 처리할 수 있습니다. 현재 상태=" + doc.getStatus());
        }

        // 기안자는 본인의 문서를 결재할 수 없음
        if (doc.getRequesterId() == null) {
            throw new BusinessException(ErrorCode.INVALID_DOCUMENT_STATUS, "문서 기안자 정보를 확인할 수 없습니다.");
        }

        if (actor.getUserId().equals(doc.getRequesterId())) {
            throw new BusinessException(ErrorCode.SELF_APPROVAL_NOT_ALLOWED, "본인이 상신한 문서는 결재할 수 없습니다.");
        }

        // 동일 문서에 대한 동일 사용자의 중복 결재 방지
        if (!approvalMapper.findActorApprovalHistory(
                isPo ? doc.getDocId() : null,
                isOutbound ? doc.getDocId() : null,
                actor.getUserId()).isEmpty()) {
            throw new BusinessException(ErrorCode.ALREADY_PROCESSED, "이미 결재 처리한 문서입니다.");
        }

        List<ApprovalDto.DelegationResponse> activeExecDelegations =
                approvalMapper.findActiveExecDelegationsForUser(actor.getUserId());
        boolean hasExecDelegation = !activeExecDelegations.isEmpty();

        boolean canApproveStep1 = "DEPT_MANAGER".equals(uiRole)
                && actor.getDepartmentId() != null
                && actor.getDepartmentId().equals(doc.getDepartmentId());
        boolean canApproveExec = "EXECUTIVE".equals(uiRole)
                || "SYSTEM_ADMIN".equals(uiRole)
                || (hasExecDelegation
                    && "PENDING_EXECUTIVE".equals(doc.getStatus()));

        if ("PENDING_MANAGER".equals(doc.getStatus()) && !canApproveStep1 && !canApproveExec) {
            throw new BusinessException(ErrorCode.ACCESS_DENIED, "해당 부서 1차 결재 권한이 없습니다.");
        }
        if ("PENDING_EXECUTIVE".equals(doc.getStatus()) && !canApproveExec) {
            throw new BusinessException(ErrorCode.ACCESS_DENIED, "최종 결재 권한(총괄 책임자 또는 비상대결자)이 없습니다.");
        }

        boolean isDelegatedAction = hasExecDelegation
                && !"EXECUTIVE".equals(uiRole)
                && !"SYSTEM_ADMIN".equals(uiRole)
                && "PENDING_EXECUTIVE".equals(doc.getStatus());

        String approvalMode = isDelegatedAction ? "EMERGENCY_PROXY" : "NORMAL";
        Long poId = isPo ? doc.getDocId() : null;
        Long outId = isOutbound ? doc.getDocId() : null;
        String comment = (req.getComment() != null && !req.getComment().isBlank())
                ? req.getComment().trim()
                : ("REJECT".equals(decision) ? "반려 처리되었습니다." : "승인 완료");

        String nextStatus;
        if ("REJECT".equals(decision)) {
            nextStatus = "REJECTED";
            if (isPo) {
                ensureUpdated(approvalMapper.updatePurchaseStatus(doc.getDocId(), nextStatus, actor.getUserId(), false));
            } else {
                ensureUpdated(approvalMapper.updateOutboundStatus(doc.getDocId(), nextStatus, actor.getUserId(), false));
            }
            approvalMapper.insertApprovalHistory(poId, outId, actor.getUserId(), actor.getRole(), "REJECTED", approvalMode, comment);
        } else if ("PENDING_MANAGER".equals(doc.getStatus()) && !canApproveExec) {
            // 1차 결재 승인 -> 최종 결재 단계로 이관
            nextStatus = "PENDING_EXECUTIVE";
            if (isPo) {
                ensureUpdated(approvalMapper.updatePurchaseStatus(doc.getDocId(), nextStatus, actor.getUserId(), false));
            } else {
                ensureUpdated(approvalMapper.updateOutboundStatus(doc.getDocId(), nextStatus, actor.getUserId(), false));
            }
            approvalMapper.insertApprovalHistory(poId, outId, actor.getUserId(), actor.getRole(), "APPROVED", "NORMAL", comment);
        } else {
            // 최종 결재 승인
            if (isPo) {
                nextStatus = "APPROVED";
                ensureUpdated(approvalMapper.updatePurchaseStatus(doc.getDocId(), nextStatus, actor.getUserId(), true));
            } else {
                // 출고 최종 승인: FEFO 기준 즉시 재고 차감
                deductStockForOutbound(doc.getDocId(), actor.getUserId());
                nextStatus = "COMPLETED";
                ensureUpdated(approvalMapper.updateOutboundStatus(doc.getDocId(), nextStatus, actor.getUserId(), true));
            }
            approvalMapper.insertApprovalHistory(poId, outId, actor.getUserId(), actor.getRole(), "APPROVED", approvalMode, comment);
        }

        ApprovalDto.ProcessResponse res = new ApprovalDto.ProcessResponse();
        res.setDocType(docType);
        res.setDocId(String.valueOf(doc.getDocId()));
        res.setDocNo(doc.getDocNo());
        res.setStatus(nextStatus);
        res.setIsDelegated(isDelegatedAction);
        res.setApproverName(actor.getFullName());
        return res;
    }

    private void ensureUpdated(int updatedRows) {
        if (updatedRows != 1) {
            throw new BusinessException(ErrorCode.INVALID_DOCUMENT_STATUS, "문서 상태 변경에 실패했습니다.");
        }
    }

    private void deductStockForOutbound(Long outboundId, Long actorId) {
        List<ApprovalDto.OutboundItemRow> items = approvalMapper.findOutboundItems(outboundId);
        for (ApprovalDto.OutboundItemRow item : items) {
            List<ApprovalDto.LotRow> lots = approvalMapper.findAvailableLotsForUpdate(item.getItemId());
            int totalAvailable = lots.stream().mapToInt(ApprovalDto.LotRow::getQuantity).sum();
            if (totalAvailable < item.getRequestedQty()) {
                throw new IllegalStateException(
                        item.getItemName() + "의 가용 재고(" + totalAvailable + item.getUnit()
                                + ")가 요청 수량(" + item.getRequestedQty() + item.getUnit() + ")보다 부족합니다.");
            }
            int remaining = item.getRequestedQty();
            for (ApprovalDto.LotRow lot : lots) {
                if (remaining <= 0) break;
                int take = Math.min(lot.getQuantity(), remaining);
                int beforeQty = lot.getQuantity();
                int afterQty = beforeQty - take;
                approvalMapper.deductLotQuantity(lot.getLotId(), take);
                approvalMapper.insertOutboundMovement(item.getItemId(), lot.getLotId(), actorId, beforeQty, -take, afterQty);
                remaining -= take;
            }
        }
    }
}
