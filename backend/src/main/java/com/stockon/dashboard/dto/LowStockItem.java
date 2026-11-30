package com.stockon.dashboard.dto;

import java.math.BigDecimal;
import java.time.*;
import java.util.List;

public record LowStockItem(long itemId, String sku, String itemName, String team, String unit, long totalQty, int safetyStock) {}
