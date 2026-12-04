
package com.stockon.stocktake.service;

import com.stockon.stocktake.dto.StocktakeInsert;
import com.stockon.stocktake.dto.StocktakeLotInfo;
import com.stockon.stocktake.dto.StocktakeRequest;
import com.stockon.stocktake.mapper.StocktakeMapper;
import com.stockon.common.exception.BusinessException;
import com.stockon.common.exception.ErrorCode;

import org.springframework.stereotype.Service;
import com.stockon.common.security.InventoryAccess;
import org.springframework.transaction.annotation.Transactional;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Service
public class StocktakeService {

    private final StocktakeMapper stocktakeMapper;

    public StocktakeService(StocktakeMapper stocktakeMapper) {
        this.stocktakeMapper = stocktakeMapper;
    }

    // 실사 대상 LOT 조회
    public List<StocktakeLotInfo> getStocktakeLots(
            Long departmentId,
            String keyword) {
        departmentId = InventoryAccess.manager().getDepartmentId();
        return stocktakeMapper.findStocktakeLots(
                departmentId,
                normalize(keyword));
    }

    // 실사 및 즉시 재고 조정
    @Transactional
    public Map<String, Object> processStocktake(
            Long lotId,
            StocktakeRequest request) {

        request.setCheckerId(InventoryAccess.manager().getUserId());
        if (stocktakeMapper.countActiveChecker(
                request.getCheckerId()) == 0) {
            throw new IllegalArgumentException(
                    "유효한 실사 담당자 정보가 없습니다.");
        }

        StocktakeLotInfo lot = stocktakeMapper.findLotForUpdate(lotId);

        if (lot == null) {
            throw new IllegalArgumentException(
                    "존재하지 않는 LOT입니다.");
        }

        InventoryAccess.own(lot.getDepartmentId());
        // 다른 작업자가 먼저 재고를 변경했는지 확인
        if (!lot.getVersion().equals(request.getExpectedVersion())) {
            throw new BusinessException(
                    ErrorCode.STOCK_CONFLICT,
                    "재고가 다른 작업에 의해 변경되었습니다. "
                            + "최신 재고를 다시 조회한 후 실사해 주세요.");
        }

        Long systemQty = lot.getQuantity();
        Long actualQty = request.getActualQty();
        Long changeQty = actualQty - systemQty;

        // 실사 기록 등록
        StocktakeInsert stocktake = new StocktakeInsert();

        stocktake.setDepartmentId(lot.getDepartmentId());
        stocktake.setLotId(lotId);
        stocktake.setCheckerId(request.getCheckerId());
        stocktake.setSystemQty(systemQty);
        stocktake.setActualQty(actualQty);
        stocktake.setExpectedVersion(request.getExpectedVersion());
        stocktake.setReason(request.getReason().trim());

        stocktakeMapper.insertStocktake(stocktake);

        if (stocktake.getStocktakeId() == null) {
            throw new IllegalStateException(
                    "실사 기록 등록에 실패했습니다.");
        }

        // 수량 차이가 있을 때만 재고 변경 및 이동 기록 등록
        if (changeQty != 0) {

            int updated = stocktakeMapper.updateLotQuantity(
                    lotId,
                    actualQty,
                    request.getExpectedVersion());

            if (updated != 1) {
                throw new BusinessException(
                        ErrorCode.STOCK_CONFLICT,
                        "재고가 변경되어 조정할 수 없습니다. "
                                + "최신 재고를 다시 조회해 주세요.");
            }

            stocktakeMapper.insertAdjustmentMovement(
                    lot.getItemId(),
                    lotId,
                    stocktake.getStocktakeId(),
                    request.getCheckerId(),
                    systemQty,
                    changeQty,
                    actualQty);
        }

        // 변경 전후 정보를 JSON으로 감사 로그에 기록
        String beforeData = "{\"lotId\":" + lotId
                + ",\"quantity\":" + systemQty
                + ",\"version\":" + lot.getVersion() + "}";

        long afterVersion = changeQty == 0
                ? lot.getVersion()
                : lot.getVersion() + 1;

        String afterData = "{\"lotId\":" + lotId
                + ",\"quantity\":" + actualQty
                + ",\"version\":" + afterVersion + "}";

        stocktakeMapper.insertAuditLog(
                request.getCheckerId(),
                lotId,
                request.getReason().trim(),
                beforeData,
                afterData);

        Map<String, Object> result = new HashMap<>();

        result.put("stocktakeId", stocktake.getStocktakeId());
        result.put("lotId", lotId);
        result.put("itemName", lot.getItemName());
        result.put("lotNumber", lot.getLotNumber());
        result.put("systemQty", systemQty);
        result.put("actualQty", actualQty);
        result.put("changeQty", changeQty);
        result.put("version", afterVersion);
        result.put("status", "COMPLETED");
        result.put(
                "message",
                changeQty == 0
                        ? "실사가 완료되었습니다. 재고 차이는 없습니다."
                        : "실사가 완료되었으며 재고가 즉시 조정되었습니다.");

        return result;
    }

    private String normalize(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }

        return value.trim();
    }
}
