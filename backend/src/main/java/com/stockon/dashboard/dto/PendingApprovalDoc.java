package com.stockon.dashboard.dto;

import java.math.BigDecimal;
import java.time.*;
import java.util.List;

public record PendingApprovalDoc(String docType, long id, String docNo, String team, String title, String requesterName, LocalDateTime requestDate, String status) {}
