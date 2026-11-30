package com.stockon.audit.mapper;

import com.stockon.audit.domain.AuditLog;

import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.List;
import java.util.Optional;

@Mapper
public interface AuditLogMapper {

    int insert(AuditLog auditLog);

    Optional<AuditLog> findById(
            @Param("logId") Long logId
    );

    List<AuditLog> findAll(
            @Param("actorId") Long actorId,
            @Param("actionType") String actionType,
            @Param("targetEntity") String targetEntity,
            @Param("limit") int limit,
            @Param("offset") long offset
    );

    long countAll(
            @Param("actorId") Long actorId,
            @Param("actionType") String actionType,
            @Param("targetEntity") String targetEntity
    );
}