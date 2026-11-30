package com.stockon.dashboard.dto;

import java.math.BigDecimal;
import java.time.*;
import java.util.List;

public record DashboardResponse(LocalDate referenceDate, long totalSkuCount, long totalStockQty, BigDecimal totalInventoryValue, List<LowStockItem> lowStockItems, List<ExpiringLot> expiringLots, long pendingApprovalsCount, List<PendingApprovalDoc> pendingApprovalDocs, List<MonthlyStat> monthlyStats, List<TeamDistribution> teamDistribution) {}
