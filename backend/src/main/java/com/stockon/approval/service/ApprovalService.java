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
import com.stockon.outbound.service.OutboundService;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class ApprovalService {

    private final ApprovalMapper approvalMapper;
    private final PurchaseRequestMapper purchaseRequestMapper;
    private final OutboundService outboundService;

    private PurchaseRequestDto.UserContext resolveUser(Long userId) {
        if (userId == null) {
            throw new BusinessException(ErrorCode.UNAUTHORIZED, "사용자 인증 정보가 필요합니다.");
        }

        PurchaseRequestDto.UserContext user = purchaseRequestMapper.findUserContext(userId);
        if (user == null || !Boolean.TRUE.equals(user.getIsActive())) {
            throw new BusinessException(ErrorCode.UNAUTHORIZED, "유효하지 않거나 비활성화된 사용자입니다.");
        }
        return user;
    }

    private String toUiRole(String dbRole) {
        if (dbRole == null)
            return "GENERAL_STAFF";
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

        PurchaseRequestDto.UserContext delegator = purchaseRequestMapper.findUserContext(delegatorId);

        PurchaseRequestDto.UserContext delegate = purchaseRequestMapper.findUserContext(delegateId);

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

        ApprovalDto.DelegationResponse holder = new ApprovalDto.DelegationResponse();

        approvalMapper.insertDelegation(holder, req);

        return approvalMapper.findDelegationById(
                Long.valueOf(holder.getId()));
    }

    @Transactional
    public ApprovalDto.DelegationResponse toggleDelegation(
            Long actorId, Long delegationId) {

        PurchaseRequestDto.UserContext actor = resolveUser(actorId);

        ApprovalDto.DelegationResponse target = approvalMapper.findDelegationById(delegationId);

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
    public ApprovalDto.ProcessResponse processApproval(
            Long actorId,
            ApprovalDto.ProcessRequest req) {

        PurchaseRequestDto.UserContext actor = resolveUser(actorId);

        String docType = req.getDocType().trim().toUpperCase();
        String decision = req.getDecision().trim().toUpperCase();

        boolean isPo = "PO".equals(docType);
        boolean isOutbound = "OUTBOUND".equals(docType);
        boolean isApprove = "APPROVE".equals(decision);
        boolean isReject = "REJECT".equals(decision);

        // 1. 요청값 검증
        if (!isPo && !isOutbound) {
            throw new BusinessException(
                    ErrorCode.INVALID_INPUT,
                    "지원하지 않는 문서 유형입니다.");
        }

        if (!isApprove && !isReject) {
            throw new BusinessException(
                    ErrorCode.INVALID_INPUT,
                    "결재 결정은 APPROVE 또는 REJECT여야 합니다.");
        }

        if (req.getDocId() == null || req.getDocId() <= 0) {
            throw new BusinessException(
                    ErrorCode.INVALID_INPUT,
                    "유효하지 않은 문서 ID입니다.");
        }

        // 2. 결재 가능 역할 검증
        boolean isManager = "ROLE_MANAGER".equals(actor.getRole());
        boolean isDirector = "ROLE_DIRECTOR".equals(actor.getRole());

        if (!isManager && !isDirector) {
            throw new BusinessException(
                    ErrorCode.ACCESS_DENIED,
                    "결재 권한이 없습니다.");
        }

        // 3. 결재 문서 조회 및 행 잠금
        ApprovalDto.DocHeader doc = isPo
                ? approvalMapper.findPurchaseHeader(req.getDocId())
                : approvalMapper.findOutboundHeader(req.getDocId());

        if (doc == null) {
            throw new BusinessException(
                    ErrorCode.NOT_FOUND,
                    "결재 문서를 찾을 수 없습니다.");
        }

        // 4. 문서 상태 검증
        if (!"PENDING".equals(doc.getStatus())) {
            throw new BusinessException(
                    ErrorCode.INVALID_DOCUMENT_STATUS,
                    "결재 대기 중인 문서만 처리할 수 있습니다.");
        }

        // 5. 본인 문서 결재 방지
        if (actor.getUserId().equals(doc.getRequesterId())) {
            throw new BusinessException(
                    ErrorCode.SELF_APPROVAL_NOT_ALLOWED,
                    "본인이 상신한 문서는 결재할 수 없습니다.");
        }

        // 6. 기안자 정보 조회
        PurchaseRequestDto.UserContext requester = purchaseRequestMapper.findUserContext(
                doc.getRequesterId());

        if (requester == null) {
            throw new BusinessException(
                    ErrorCode.INVALID_DOCUMENT_STATUS,
                    "문서 기안자 정보를 확인할 수 없습니다.");
        }

        boolean requesterIsStaff = "ROLE_STAFF".equals(requester.getRole());

        boolean requesterIsManager = "ROLE_MANAGER".equals(requester.getRole());

        boolean emergencyProxy = "EMERGENCY_PROXY".equals(doc.getApprovalRequestMode());

        // 7. 결재 권한 검증
        if (isManager) {

            boolean sameDepartment = actor.getDepartmentId() != null
                    && actor.getDepartmentId()
                            .equals(doc.getDepartmentId());

            if (!sameDepartment || !requesterIsStaff || emergencyProxy) {
                throw new BusinessException(
                        ErrorCode.ACCESS_DENIED,
                        "소속 부서 일반사원의 정상 결재 문서만 처리할 수 있습니다.");
            }

        } else if (isDirector) {

            if (!(requesterIsStaff && emergencyProxy) && !(requesterIsManager && !emergencyProxy)) {
                throw new BusinessException(
                        ErrorCode.ACCESS_DENIED,
                        "부서 관리자 정상 기안 또는 일반사원 비상대결 문서만 처리할 수 있습니다.");
            }
        }

        // 8. 반려 및 비상대결 사유 검증
        String comment = req.getComment() == null
                ? null
                : req.getComment().trim();

        if ((isReject || emergencyProxy)
                && (comment == null || comment.isBlank())) {

            throw new BusinessException(
                    ErrorCode.INVALID_INPUT,
                    "반려 또는 비상대결 사유를 입력해야 합니다.");
        }

        if (comment != null && comment.length() > 500) {
            throw new BusinessException(
                    ErrorCode.INVALID_INPUT,
                    "결재 의견은 500자 이하여야 합니다.");
        }

        String approvalMode = emergencyProxy
                ? "EMERGENCY_PROXY"
                : "NORMAL";

        String nextStatus = isApprove
                ? "APPROVED"
                : "REJECTED";

        // 9. 문서별 결재 처리
        if (isPo) {

            // 발주 승인 시 재고 변동 없음
            ensureUpdated(
                    approvalMapper.updatePurchaseStatus(
                            doc.getDocId(),
                            nextStatus,
                            actor.getUserId(),
                            isApprove));

        } else {

            // D의 기존 출고 처리 서비스 재사용
            if (isApprove) {
                outboundService.approveOutboundRequest(
                        doc.getDocId(),
                        actor.getUserId());
            } else {
                outboundService.rejectOutboundRequest(
                        doc.getDocId(),
                        actor.getUserId());
            }
        }

        // 10. 결재 이력 저장
        approvalMapper.insertApprovalHistory(
                isPo ? doc.getDocId() : null,
                isOutbound ? doc.getDocId() : null,
                actor.getUserId(),
                actor.getRole(),
                nextStatus,
                approvalMode,
                comment);

        // 11. 결재 처리 결과 반환
        ApprovalDto.ProcessResponse res = new ApprovalDto.ProcessResponse();

        res.setDocType(docType);
        res.setDocId(String.valueOf(doc.getDocId()));
        res.setDocNo(doc.getDocNo());
        res.setStatus(nextStatus);
        res.setIsDelegated(emergencyProxy);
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
                if (remaining <= 0)
                    break;
                int take = Math.min(lot.getQuantity(), remaining);
                int beforeQty = lot.getQuantity();
                int afterQty = beforeQty - take;
                approvalMapper.deductLotQuantity(lot.getLotId(), take);
                approvalMapper.insertOutboundMovement(item.getItemId(), lot.getLotId(), actorId, beforeQty, -take,
                        afterQty);
                remaining -= take;
            }
        }
    }
}
