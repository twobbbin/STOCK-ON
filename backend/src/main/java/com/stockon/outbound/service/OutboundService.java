
package com.stockon.outbound.service;

import com.stockon.outbound.domain.OutboundRequest;
import com.stockon.outbound.domain.OutboundRequestItem;
import com.stockon.outbound.domain.OutboundStatus;
import com.stockon.outbound.dto.OutboundCreateRequest;
import com.stockon.outbound.dto.OutboundDetailResponse;
import com.stockon.outbound.dto.OutboundItemRequest;
import com.stockon.outbound.dto.OutboundResponse;
import com.stockon.outbound.mapper.OutboundMapper;

import lombok.RequiredArgsConstructor;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class OutboundService {

    private final OutboundMapper outboundMapper;
    private final OutboundStockService outboundStockService;
    private final com.stockon.purchase.mapper.PurchaseRequestMapper purchaseRequestMapper;


    // 1. 복수 품목 출고 요청 등록
    @Transactional
    public OutboundDetailResponse createOutboundRequest(
            Long departmentId,
            Long requesterId,
            OutboundCreateRequest request
    ) {

        validateId(departmentId, "부서");
        validateId(requesterId, "요청자");

        if (request == null) {
            throw new IllegalArgumentException(
                    "출고 요청 정보가 없습니다."
            );
        }

        if (request.getUsagePurpose() == null
                || request.getUsagePurpose().isBlank()) {

            throw new IllegalArgumentException(
                    "출고 목적을 입력해야 합니다."
            );
        }

        if (request.getItems() == null
                || request.getItems().isEmpty()) {

            throw new IllegalArgumentException(
                    "출고 품목을 1개 이상 등록해야 합니다."
            );
        }


        var requester = purchaseRequestMapper.findUserContext(requesterId);
        var routing = com.stockon.common.approval.ApprovalRouting.validate(requester == null ? null : requester.getRole(), request.getApprovalRequestMode(), request.getEmergencyReason());
        // 동일 품목 중복 등록 방지
        Set<Long> itemIds = new HashSet<>();


        // 전체 요청 품목 및 재고 검증
        for (OutboundItemRequest item : request.getItems()) {

            if (item == null) {
                throw new IllegalArgumentException(
                        "유효하지 않은 출고 품목입니다."
                );
            }

            validateId(item.getItemId(), "품목");

            if (!itemIds.add(item.getItemId())) {
                throw new IllegalArgumentException(
                        "동일한 품목을 중복 등록할 수 없습니다."
                        + " itemId=" + item.getItemId()
                );
            }

            outboundStockService.validateStock(
                    departmentId,
                    item.getItemId(),
                    item.getRequestedQty()
            );
        }


        // 출고 요청 문서 생성
        OutboundRequest outbound = new OutboundRequest();

        outbound.setDepartmentId(departmentId);
        outbound.setRequesterId(requesterId);
        outbound.setRequestNo(generateRequestNo());
        outbound.setUsagePurpose(
                routing.encode(request.getUsagePurpose().trim())
        );
        outbound.setStatus(OutboundStatus.PENDING);
        outbound.setApprovalRequestMode(routing.mode());
        outbound.setEmergencyReason(routing.reason());


        // 출고 요청 문서 저장
        int insertedRows =
                outboundMapper.insertOutboundRequest(outbound);

        if (insertedRows != 1
                || outbound.getOutboundId() == null) {

            throw new IllegalStateException(
                    "출고 요청 등록에 실패했습니다."
            );
        }


        // 복수 품목 저장
        for (OutboundItemRequest item : request.getItems()) {

            OutboundRequestItem outboundItem =
                    new OutboundRequestItem();

            outboundItem.setOutboundId(
                    outbound.getOutboundId()
            );

            outboundItem.setItemId(item.getItemId());

            outboundItem.setRequestedQty(
                    item.getRequestedQty()
            );

            int insertedItem =
                    outboundMapper.insertOutboundRequestItem(
                            outboundItem
                    );

            if (insertedItem != 1
                    || outboundItem.getOrItemId() == null) {

                throw new IllegalStateException(
                        "출고 요청 품목 등록에 실패했습니다."
                );
            }
        }


        // 등록된 출고 요청 상세 반환
        OutboundDetailResponse response =
                outboundMapper.findDetailById(
                        outbound.getOutboundId()
                );

        if (response == null) {
            throw new IllegalStateException(
                    "등록된 출고 요청을 조회할 수 없습니다."
            );
        }

        return response;
    }


    // 2. 부서별 출고 요청 목록 조회
    @Transactional(readOnly = true)
    public List<OutboundResponse> getOutboundRequests(
            Long departmentId
    ) {

        validateId(departmentId, "부서");

        return outboundMapper.findByDepartmentId(
                departmentId
        );
    }


    // 3. 전체 출고 요청 목록 조회
    // 추후 Controller에서 임원 권한 검증 필요
    @Transactional(readOnly = true)
    public List<OutboundResponse> getAllOutboundRequests() {

        return outboundMapper.findAll();
    }


    // 4. 부서별 출고 요청 상세 조회
    @Transactional(readOnly = true)
    public OutboundDetailResponse getOutboundDetail(
            Long outboundId,
            Long departmentId
    ) {

        validateId(outboundId, "출고 요청");
        validateId(departmentId, "부서");

        OutboundDetailResponse response =
                outboundMapper.findDetailById(outboundId);

        if (response == null) {
            throw new IllegalArgumentException(
                    "존재하지 않는 출고 요청입니다."
            );
        }

        if (!departmentId.equals(response.getDepartmentId())) {

            throw new IllegalArgumentException(
                    "다른 부서의 출고 요청은 조회할 수 없습니다."
            );
        }

        return response;
    }


    // 5. 전체 출고 요청 상세 조회
    // 추후 Controller에서 임원 권한 검증 필요
    @Transactional(readOnly = true)
    public OutboundDetailResponse getAllOutboundDetail(
            Long outboundId
    ) {

        validateId(outboundId, "출고 요청");

        OutboundDetailResponse response =
                outboundMapper.findDetailById(outboundId);

        if (response == null) {
            throw new IllegalArgumentException(
                    "존재하지 않는 출고 요청입니다."
            );
        }

        return response;
    }


    // 6. 본인의 출고 요청 취소
    @Transactional
    public void cancelOutboundRequest(
            Long outboundId,
            Long requesterId
    ) {

        validateId(outboundId, "출고 요청");
        validateId(requesterId, "요청자");


        // 출고 요청 행 잠금
        OutboundRequest outbound =
                outboundMapper.findByIdForUpdate(outboundId);

        if (outbound == null) {
            throw new IllegalArgumentException(
                    "존재하지 않는 출고 요청입니다."
            );
        }


        // 본인 요청 여부 확인
        if (!requesterId.equals(outbound.getRequesterId())) {

            throw new IllegalArgumentException(
                    "본인이 등록한 출고 요청만 취소할 수 있습니다."
            );
        }


        // 승인 대기 상태인지 확인
        if (outbound.getStatus() != OutboundStatus.PENDING) {

            throw new IllegalStateException(
                    "승인 대기 상태의 출고 요청만 취소할 수 있습니다."
            );
        }


        // 출고 요청 취소 처리
        int updatedRows =
                outboundMapper.cancelOutbound(
                        outboundId,
                        requesterId
                );

        if (updatedRows != 1) {
            throw new IllegalStateException(
                    "출고 요청 취소에 실패했습니다."
            );
        }
    }


    // 7. 출고 요청 승인 및 실제 재고 차감
    @Transactional
    public OutboundDetailResponse approveOutboundRequest(
            Long outboundId,
            Long approverId
    ) {

        validateId(outboundId, "출고 요청");
        validateId(approverId, "승인자");


        // 출고 요청 행 잠금
        OutboundRequest outbound =
                outboundMapper.findByIdForUpdate(outboundId);


        // 승인 가능 상태 검증
        validatePendingRequest(outbound, approverId);


        // 출고 요청 품목 조회
        List<OutboundRequestItem> items =
                outboundMapper.findItemsByOutboundId(outboundId);

        if (items == null || items.isEmpty()) {

            throw new IllegalStateException(
                    "출고 요청 품목이 존재하지 않습니다."
            );
        }


        // 품목 ID 순서로 정렬
        // 동시 출고 시 데드락 발생 가능성 감소
        List<OutboundRequestItem> sortedItems =
                items.stream()
                        .sorted(
                                Comparator.comparing(
                                        OutboundRequestItem::getItemId
                                )
                        )
                        .toList();


        // 전체 품목 가용 재고 재검증
        for (OutboundRequestItem item : sortedItems) {

            outboundStockService.validateStock(
                    outbound.getDepartmentId(),
                    item.getItemId(),
                    item.getRequestedQty()
            );
        }


        // FEFO/FIFO 방식 실제 재고 차감
        // LOT 차감 상세 및 재고 이동 이력 등록
        for (OutboundRequestItem item : sortedItems) {

            outboundStockService.deductStock(
                    outbound.getDepartmentId(),
                    item,
                    approverId
            );
        }


        // 출고 요청 승인 상태 변경
        int updatedRows =
                outboundMapper.approveOutbound(
                        outboundId,
                        approverId
                );

        if (updatedRows != 1) {

            throw new IllegalStateException(
                    "출고 승인 처리에 실패했습니다."
            );
        }


        // 승인 완료된 출고 요청 상세 반환
        OutboundDetailResponse response =
                outboundMapper.findDetailById(outboundId);

        if (response == null) {

            throw new IllegalStateException(
                    "승인된 출고 요청을 조회할 수 없습니다."
            );
        }

        return response;
    }


    // 8. 출고 요청 반려
    @Transactional
    public OutboundDetailResponse rejectOutboundRequest(
            Long outboundId,
            Long approverId
    ) {

        validateId(outboundId, "출고 요청");
        validateId(approverId, "승인자");


        // 출고 요청 행 잠금
        OutboundRequest outbound =
                outboundMapper.findByIdForUpdate(outboundId);


        // 반려 가능 상태 검증
        validatePendingRequest(outbound, approverId);


        // 출고 요청 반려 상태 변경
        int updatedRows =
                outboundMapper.rejectOutbound(
                        outboundId,
                        approverId
                );

        if (updatedRows != 1) {

            throw new IllegalStateException(
                    "출고 반려 처리에 실패했습니다."
            );
        }


        // 반려 완료된 출고 요청 상세 반환
        OutboundDetailResponse response =
                outboundMapper.findDetailById(outboundId);

        if (response == null) {

            throw new IllegalStateException(
                    "반려된 출고 요청을 조회할 수 없습니다."
            );
        }

        return response;
    }


    // 9. 승인 및 반려 공통 상태 검증
    private void validatePendingRequest(
            OutboundRequest outbound,
            Long approverId
    ) {

        // 출고 요청 존재 여부 확인
        if (outbound == null) {

            throw new IllegalArgumentException(
                    "존재하지 않는 출고 요청입니다."
            );
        }


        // 본인 요청 승인 및 반려 방지
        if (approverId.equals(outbound.getRequesterId())) {

            throw new IllegalArgumentException(
                    "본인이 등록한 출고 요청은 승인하거나 "
                            + "반려할 수 없습니다."
            );
        }


        // 승인 대기 상태에서만 처리 가능
        if (outbound.getStatus() != OutboundStatus.PENDING) {

            throw new IllegalStateException(
                    "승인 대기 상태의 출고 요청만 "
                            + "승인하거나 반려할 수 있습니다."
            );
        }
    }


    // 10. 출고 요청 번호 자동 생성
    private String generateRequestNo() {

        String date = LocalDate.now().format(
                DateTimeFormatter.ofPattern("yyyyMM")
        );

        String uniqueId = UUID.randomUUID()
                .toString()
                .replace("-", "")
                .substring(0, 12)
                .toUpperCase();

        return "OUT-" + date + "-" + uniqueId;
    }


    // 11. ID 유효성 검증
    private void validateId(
            Long id,
            String fieldName
    ) {

        if (id == null || id <= 0) {

            throw new IllegalArgumentException(
                    "유효하지 않은 " + fieldName + " ID입니다."
            );
        }
    }
}
