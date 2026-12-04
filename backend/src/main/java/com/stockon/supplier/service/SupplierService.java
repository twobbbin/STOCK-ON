package com.stockon.supplier.service;

import com.stockon.supplier.dto.SupplierDto;
import com.stockon.supplier.mapper.SupplierMapper;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class SupplierService {

    private final SupplierMapper supplierMapper;

    public List<SupplierDto.Response> getSuppliers(String keyword, String status) {
        return supplierMapper.findAll(keyword, status);
    }

    public SupplierDto.Response getSupplier(Long supplierId) {
        SupplierDto.Response supplier = supplierMapper.findById(supplierId);
        if (supplier == null) {
            throw new IllegalArgumentException("존재하지 않는 거래처입니다. ID=" + supplierId);
        }
        return supplier;
    }

    @Transactional
    public SupplierDto.Response createSupplier(SupplierDto.SaveRequest req) {
        if (supplierMapper.countByCode(req.getCode().trim(), null) > 0) {
            throw new IllegalStateException("이미 사용 중인 거래처 코드입니다: " + req.getCode());
        }
        SupplierDto.Response entity = toEntity(req);
        supplierMapper.insert(entity);
        return supplierMapper.findById(Long.valueOf(entity.getId()));
    }

    @Transactional
    public SupplierDto.Response updateSupplier(Long supplierId, SupplierDto.SaveRequest req) {
        getSupplier(supplierId);
        if (supplierMapper.countByCode(req.getCode().trim(), supplierId) > 0) {
            throw new IllegalStateException("이미 사용 중인 거래처 코드입니다: " + req.getCode());
        }
        SupplierDto.Response entity = toEntity(req);
        supplierMapper.update(supplierId, entity);
        return supplierMapper.findById(supplierId);
    }

    @Transactional
    public void deactivateSupplier(Long supplierId) {
        getSupplier(supplierId);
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
