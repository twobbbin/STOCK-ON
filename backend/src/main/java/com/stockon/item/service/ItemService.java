
package com.stockon.item.service;

import java.util.List;
import java.util.Map;

import org.springframework.stereotype.Service;
import com.stockon.common.security.InventoryAccess;
import org.springframework.transaction.annotation.Transactional;

import com.stockon.common.exception.BusinessException;
import com.stockon.common.exception.ErrorCode;

import com.stockon.item.dto.ItemCreateRequest;
import com.stockon.item.dto.ItemUpdateRequest;
import com.stockon.item.mapper.ItemMapper;

@Service
public class ItemService {

    private final ItemMapper itemMapper;

    public ItemService(ItemMapper itemMapper) {
        this.itemMapper = itemMapper;
    }

    // 품목 목록 및 검색
    public List<Map<String, Object>> getItemList(
            String keyword,
            Long departmentId,
            Boolean isActive) {

        return itemMapper.findAll(
            normalize(keyword),
            departmentId,
            isActive
        );
    }

    // 품목 상세 조회
    public Map<String, Object> getItemDetail(Long itemId) {

        Map<String, Object> item = itemMapper.findById(itemId);

        if (item == null) {
            throw new BusinessException(ErrorCode.ITEM_NOT_FOUND);
        }

                return item;
            }

    // 품목 등록
    @Transactional
    public Long createItem(ItemCreateRequest request) {

        InventoryAccess.own(request.getDepartmentId());
        request.setItemCode(request.getItemCode().trim());
        request.setItemName(request.getItemName().trim());
        request.setCategory(request.getCategory().trim());
        request.setUnit(request.getUnit().trim());

        validateDepartment(request.getDepartmentId());

        if (itemMapper.countByItemCode(request.getItemCode()) > 0) {
            throw new IllegalArgumentException(
                "이미 사용 중인 품목 코드입니다."
            );
        }

        int result = itemMapper.insert(request);

        if (result != 1) {
            throw new IllegalStateException(
                "품목 등록에 실패했습니다."
            );
        }

        return request.getItemId();
    }

    // 품목 정보 수정
    @Transactional
    public void updateItem(
            Long itemId,
            ItemUpdateRequest request) {

        InventoryAccess.own(getItemDetail(itemId).get("department_id"));

        InventoryAccess.own(request.getDepartmentId());
        request.setItemCode(request.getItemCode().trim());
        request.setItemName(request.getItemName().trim());
        request.setCategory(request.getCategory().trim());
        request.setUnit(request.getUnit().trim());

        validateDepartment(request.getDepartmentId());

        if (itemMapper.countByItemCodeExceptId(
                request.getItemCode(), itemId) > 0) {

            throw new IllegalArgumentException(
                "이미 사용 중인 품목 코드입니다."
            );
        }

        itemMapper.update(itemId, request);
    }

    // 품목 활성화 및 비활성화
    @Transactional
    public void updateItemStatus(
            Long itemId,
            Boolean active) {

        InventoryAccess.own(getItemDetail(itemId).get("department_id"));

        itemMapper.updateActiveStatus(itemId, active);
    }

    // 부서 유효성 검사
    private void validateDepartment(Long departmentId) {

        if (itemMapper.countActiveDepartment(departmentId) == 0) {
            throw new IllegalArgumentException(
                "존재하지 않거나 비활성화된 부서입니다."
            );
        }
    }

    // 검색어 공백 처리
    private String normalize(String value) {

        if (value == null || value.isBlank()) {
            return null;
        }

        return value.trim();
    }
}
