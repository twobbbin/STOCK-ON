package com.stockon.approval.service;

import com.stockon.approval.dto.ApprovalDto;
import com.stockon.approval.mapper.ApprovalMapper;
import com.stockon.purchase.dto.PurchaseRequestDto;
import com.stockon.purchase.mapper.PurchaseRequestMapper;
import java.util.List;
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

    public List<ApprovalDto.DelegationResponse> getDelegations() {
        return approvalMapper.findAllDelegations();
    }

    @Transactional
    public ApprovalDto.DelegationResponse createDelegation(ApprovalDto.DelegationCreateRequest req) {
        if (req.getDelegatorId().equals(req.getDelegateId())) {
            throw new IllegalArgumentException("위임자와 대결자는 동일인일 수 없습니다.");
        }
        PurchaseRequestDto.UserContext delegator = purchaseRequestMapper.findUserContext(req.getDelegatorId());
        PurchaseRequestDto.UserContext delegate = purchaseRequestMapper.findUserContext(req.getDelegateId());
        if (delegator == null || delegate == null) {
            throw new IllegalArgumentException("위임자 또는 대결자 정보를 찾을 수 없습니다.");
        }
        ApprovalDto.DelegationResponse holder = new ApprovalDto.DelegationResponse();
        approvalMapper.insertDelegation(holder, req);
        return approvalMapper.findDelegationById(Long.valueOf(holder.getId()));
    }

    @Transactional
    public ApprovalDto.DelegationResponse toggleDelegation(Long delegationId) {
        int updated = approvalMapper.toggleDelegation(delegationId);
        if (updated == 0) {
            throw new IllegalArgumentException("존재하지 않는 비상대결 설정입니다. ID=" + delegationId);
        }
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
            throw new IllegalArgumentException("지원하지 않는 문서 유형입니다: " + docType);
        }
        if (!"APPROVE".equals(decision) && !"REJECT".equals(decision)) {
            throw new IllegalArgumentException("결재 결정은 APPROVE 또는 REJECT여야 합니다.");
        }

        ApprovalDto.DocHeader doc = isPo
                ? approvalMapper.findPurchaseHeader(req.getDocId())
                : approvalMapper.findOutboundHeader(req.getDocId());

        if (doc == null) {
            throw new IllegalArgumentException("결재 문서를 찾을 수 없습니다. ID=" + req.getDocId());
        }
        if (!"PENDING_MANAGER".equals(doc.getStatus()) && !"PENDING_EXECUTIVE".equals(doc.getStatus())) {
            throw new IllegalStateException("결재 대기 중인 문서만 처리할 수 있습니다. 현재 상태=" + doc.getStatus());
        }

        List<ApprovalDto.DelegationResponse> activeExecDelegations =
                approvalMapper.findActiveExecDelegationsForUser(actor.getUserId());
        boolean hasExecDelegation = !activeExecDelegations.isEmpty();

        boolean canApproveStep1 = "DEPT_MANAGER".equals(uiRole)
                && actor.getDepartmentId() != null
                && actor.getDepartmentId().equals(doc.getDepartmentId());
        boolean canApproveExec = "EXECUTIVE".equals(uiRole)
                || "SYSTEM_ADMIN".equals(uiRole)
                || hasExecDelegation;

        if ("PENDING_MANAGER".equals(doc.getStatus()) && !canApproveStep1 && !canApproveExec) {
            throw new IllegalStateException("해당 부서 1차 결재 권한이 없습니다.");
        }
        if ("PENDING_EXECUTIVE".equals(doc.getStatus()) && !canApproveExec) {
            throw new IllegalStateException("최종 결재 권한(총괄 책임자 또는 비상대결자)이 없습니다.");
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
                approvalMapper.updatePurchaseStatus(doc.getDocId(), nextStatus, actor.getUserId(), false);
            } else {
                approvalMapper.updateOutboundStatus(doc.getDocId(), nextStatus, actor.getUserId(), false);
            }
            approvalMapper.insertApprovalHistory(poId, outId, actor.getUserId(), actor.getRole(), "REJECTED", approvalMode, comment);
        } else if ("PENDING_MANAGER".equals(doc.getStatus()) && !canApproveExec) {
            // 1차 결재 승인 -> 최종 결재 단계로 이관
            nextStatus = "PENDING_EXECUTIVE";
            if (isPo) {
                approvalMapper.updatePurchaseStatus(doc.getDocId(), nextStatus, actor.getUserId(), false);
            } else {
                approvalMapper.updateOutboundStatus(doc.getDocId(), nextStatus, actor.getUserId(), false);
            }
            approvalMapper.insertApprovalHistory(poId, outId, actor.getUserId(), actor.getRole(), "APPROVED", "NORMAL", comment);
        } else {
            // 최종 결재 승인
            if (isPo) {
                nextStatus = "APPROVED";
                approvalMapper.updatePurchaseStatus(doc.getDocId(), nextStatus, actor.getUserId(), true);
            } else {
                // 출고 최종 승인: FEFO 기준 즉시 재고 차감
                deductStockForOutbound(doc.getDocId(), actor.getUserId());
                nextStatus = "COMPLETED";
                approvalMapper.updateOutboundStatus(doc.getDocId(), nextStatus, actor.getUserId(), true);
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
