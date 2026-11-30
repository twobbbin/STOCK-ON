package com.stockon.dashboard.dto;

import java.math.BigDecimal;
import java.time.*;
import java.util.List;

public record ExpiringLot(long id, String lotNo, String itemName, String team, String unit, int quantity, LocalDate expiryDate, int daysLeft) {}
