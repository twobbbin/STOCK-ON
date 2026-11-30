package com.stockon.dashboard.dto;

import java.math.BigDecimal;
import java.time.*;
import java.util.List;

public record StockOverview(long totalSkuCount, long totalStockQty, BigDecimal totalInventoryValue) {}
