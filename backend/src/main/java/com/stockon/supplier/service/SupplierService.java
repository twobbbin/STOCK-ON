package com.stockon.supplier.service;

import com.stockon.common.exception.BusinessException;
import com.stockon.common.exception.ErrorCode;

import com.stockon.supplier.dto.SupplierDto;
import com.stockon.supplier.mapper.SupplierMapper;
import java.util.List;
import java.util.Objects;
import com.stockon.purchase.dto.PurchaseRequestDto;
import com.stockon.purchase.mapper.PurchaseRequestMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class SupplierService {

    private final SupplierMapper supplierMapper;
    private final com.stockon.audit.service.AuditLogService auditLogService;
    private final PurchaseRequestMapper purchaseRequestMapper;

    private PurchaseRequestDto.UserContext resolveManager(Long userId) {
        if (userId == null) {
            throw new BusinessException(ErrorCode.UNAUTHORIZED, "사용자 인증 정보가 필요합니다.");
        }

        PurchaseRequestDto.UserContext actor =
                purchaseRequestMapper.findUserContext(userId);

        if (actor == null || !Boolean.TRUE.equals(actor.getIsActive())) {
            throw new BusinessException(ErrorCode.UNAUTHORIZED, "유효하지 않거나 비활성화된 사용자입니다.");
        }

        String role = actor.getRole();

        if (!"ROLE_MANAGER".equals(role)) {
            throw new BusinessException(ErrorCode.ACCESS_DENIED, "거래처 관리 권한이 없습니다.");
        }

        return actor;
    }


    public List<SupplierDto.Response> getSuppliers(String keyword, String status) {
        return supplierMapper.findAll(keyword, status);
    }

    public SupplierDto.Response getSupplier(Long supplierId) {
        SupplierDto.Response supplier = supplierMapper.findById(supplierId);
        if (supplier == null) {
            throw new BusinessException(ErrorCode.NOT_FOUND, "존재하지 않는 거래처입니다. ID=" + supplierId);
        }
        return supplier;
    }

    @Transactional
    public SupplierDto.Response createSupplier(Long userId, SupplierDto.SaveRequest req) {
        PurchaseRequestDto.UserContext actor = resolveManager(userId);

        if (supplierMapper.countByCode(req.getCode().trim(), null) > 0) {
            throw new BusinessException(ErrorCode.DUPLICATE_DATA, "이미 사용 중인 거래처 코드입니다: " + req.getCode());
        }
        SupplierDto.Response entity = toEntity(req);
        supplierMapper.insert(entity);
        return supplierMapper.findById(Long.valueOf(entity.getId()));
    }

    @Transactional
    public SupplierDto.Response updateSupplier(
            Long userId, Long supplierId, SupplierDto.SaveRequest req) {

        PurchaseRequestDto.UserContext actor = resolveManager(userId);

        SupplierDto.Response existing = getSupplier(supplierId);


        if (supplierMapper.countByCode(req.getCode().trim(), supplierId) > 0) {
            throw new BusinessException(ErrorCode.DUPLICATE_DATA, "이미 사용 중인 거래처 코드입니다: " + req.getCode());
        }
        SupplierDto.Response entity = toEntity(req);
        supplierMapper.update(supplierId, entity);
        return supplierMapper.findById(supplierId);
    }

    @Transactional
    public void deactivateSupplier(Long userId, Long supplierId) {
        PurchaseRequestDto.UserContext actor = resolveManager(userId);
        SupplierDto.Response existing = getSupplier(supplierId);
        supplierMapper.deactivate(supplierId);
    }

    private SupplierDto.Response toEntity(SupplierDto.SaveRequest req) {
        SupplierDto.Response entity = new SupplierDto.Response();
        entity.setCode(req.getCode().trim());
        entity.setName(req.getName().trim());
        entity.setContactName(req.getContactName());
        entity.setContactPhone(req.getContactPhone());
        entity.setStatus("INACTIVE".equalsIgnoreCase(req.getStatus()) ? "INACTIVE" : "ACTIVE");
        return entity;
    }
    public List<SupplierDto.ItemResponse> getItems(Long supplierId) {
        getSupplier(supplierId);
        return supplierMapper.findItems(supplierId);
    }
    private void requireOwnItem(PurchaseRequestDto.UserContext actor, PurchaseRequestDto.ItemInfo item) {
        if (item == null) throw new BusinessException(ErrorCode.NOT_FOUND, "존재하지 않는 품목입니다.");
        if (actor.getDepartmentId() == null || !Objects.equals(actor.getDepartmentId(), item.getDepartmentId()))
            throw new BusinessException(ErrorCode.ACCESS_DENIED, "소속 부서 품목만 관리할 수 있습니다.");
    }
    @Transactional
    public void registerItems(Long userId, Long supplierId, SupplierDto.ItemRegistration req) {
        var actor = resolveManager(userId);
        getSupplier(supplierId);
        if (!Boolean.TRUE.equals(purchaseRequestMapper.isSupplierActive(supplierId)))
            throw new BusinessException(ErrorCode.INVALID_INPUT, "비활성 거래처입니다.");
        var ids = new java.util.TreeSet<>(req.getItemIds());
        if (ids.size() != req.getItemIds().size()) throw new BusinessException(ErrorCode.DUPLICATE_DATA);
        for (Long itemId : ids) {
            var item = purchaseRequestMapper.findItemInfo(itemId);
            requireOwnItem(actor, item);
            if (!Boolean.TRUE.equals(item.getIsActive())) throw new BusinessException(ErrorCode.INVALID_INPUT, "비활성 품목입니다.");
            try { supplierMapper.insertItem(supplierId, itemId); }
            catch (org.springframework.dao.DuplicateKeyException ex) { throw new BusinessException(ErrorCode.DUPLICATE_DATA, "이미 등록된 취급 품목입니다."); }
            auditLogService.record(userId,"SUPPLIER_ITEM_ADD","supplier_items",supplierId,"취급 품목 등록",null,java.util.Map.of("supplierId",supplierId,"itemId",itemId));
        }
    }
    @Transactional
    public void removeItem(Long userId, Long supplierId, Long itemId) {
        var actor = resolveManager(userId);
        getSupplier(supplierId);
        requireOwnItem(actor,purchaseRequestMapper.findItemInfo(itemId));
        if (supplierMapper.deleteItem(supplierId,itemId)!=1) throw new BusinessException(ErrorCode.NOT_FOUND,"등록되지 않은 취급 품목입니다.");
        auditLogService.record(userId,"SUPPLIER_ITEM_DELETE","supplier_items",supplierId,"취급 품목 삭제",java.util.Map.of("supplierId",supplierId,"itemId",itemId),null);
    }

}
