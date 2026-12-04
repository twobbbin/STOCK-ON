package com.stockon.dashboard.mapper;
import com.stockon.dashboard.dto.*;
import org.apache.ibatis.annotations.*;
import java.time.LocalDate;
import java.util.List;
@Mapper
public interface DashboardMapper {
 StockOverview overview();
 List<LowStockItem> lowStock();
 List<ExpiringLot> expiring(@Param("today") LocalDate today);
 List<PendingApprovalDoc> pending(@Param("departmentId") Long departmentId, @Param("role") String role, @Param("actorId") Long actorId);
 List<MonthlyStat> monthly(@Param("start") LocalDate start, @Param("end") LocalDate end);
 List<TeamDistribution> teams();
}
