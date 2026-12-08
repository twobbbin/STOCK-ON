package com.stockon.supplier.mapper;

import com.stockon.supplier.dto.SupplierDto;
import java.util.List;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

@Mapper
public interface SupplierMapper {
    List<SupplierDto.Response> findAll(@Param("keyword") String keyword, @Param("status") String status);
    SupplierDto.Response findById(@Param("supplierId") Long supplierId);
    int countByCode(@Param("code") String code, @Param("excludeId") Long excludeId);
    void insert(SupplierDto.Response entity);
    int update(@Param("supplierId") Long supplierId, @Param("entity") SupplierDto.Response entity);
    int deactivate(@Param("supplierId") Long supplierId);
    List<SupplierDto.ItemResponse> findItems(@Param("supplierId") Long supplierId);
    int insertItem(@Param("supplierId") Long supplierId, @Param("itemId") Long itemId);
    int deleteItem(@Param("supplierId") Long supplierId, @Param("itemId") Long itemId);

}
