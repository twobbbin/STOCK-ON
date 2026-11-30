package com.stockon.dashboard.dto;

import java.math.BigDecimal;
import java.time.*;
import java.util.List;

public record TeamDistribution(String team, long qty, BigDecimal value) {}
