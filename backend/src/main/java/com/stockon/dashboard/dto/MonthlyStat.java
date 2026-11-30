package com.stockon.dashboard.dto;

import java.math.BigDecimal;
import java.time.*;
import java.util.List;

public record MonthlyStat(String month, long inboundQty, long outboundQty) {}
