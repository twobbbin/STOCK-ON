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

        if (!"ROLE_MANAGER".equals(role)
                && !"ROLE_DIRECTOR".equals(role)
                && !"ROLE_SYS_ADMIN".equals(role)) {
            throw new BusinessException(ErrorCode.ACCESS_DENIED, "거래처 관리 권한이 없습니다.");
        }

        return actor;
    }

    private void validateTeam(
            PurchaseRequestDto.UserContext actor,
            String category) {

        if ("ROLE_DIRECTOR".equals(actor.getRole())
                || "ROLE_SYS_ADMIN".equals(actor.getRole())) {
            return;
        }

        if (actor.getDepartmentId() == null
                || actor.getDepartmentName() == null
                || !Objects.equals(actor.getDepartmentName(), category)) {
            throw new BusinessException(ErrorCode.ACCESS_DENIED, "소속 사업팀의 거래처만 관리할 수 있습니다.");
        }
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
        SupplierDto.Response candidate = toEntity(req);
        validateTeam(actor, candidate.getCategory());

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
        validateTeam(actor, existing.getCategory());

        SupplierDto.Response candidate = toEntity(req);
        validateTeam(actor, candidate.getCategory());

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
        validateTeam(actor, existing.getCategory());
        supplierMapper.deactivate(supplierId);
    }

    private SupplierDto.Response toEntity(SupplierDto.SaveRequest req) {
        SupplierDto.Response entity = new SupplierDto.Response();
        entity.setCode(req.getCode().trim());
        entity.setName(req.getName().trim());
        entity.setBusinessNo(req.getBusinessNo());
        entity.setContactName(req.getContactName());
        entity.setContactPhone(req.getContactPhone());
        entity.setEmail(req.getEmail());
        entity.setAddress(req.getAddress());
        entity.setLeadTimeDays(req.getLeadTimeDays() != null ? req.getLeadTimeDays() : 3);
        entity.setCategory(req.getCategory() != null ? req.getCategory() : "생활용품사업팀");
        entity.setStatus("INACTIVE".equalsIgnoreCase(req.getStatus()) ? "INACTIVE" : "ACTIVE");
        return entity;
    }
}
