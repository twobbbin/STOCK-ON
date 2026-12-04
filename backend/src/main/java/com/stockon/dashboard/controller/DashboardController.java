package com.stockon.dashboard.controller;
import com.stockon.dashboard.dto.DashboardResponse;
import com.stockon.dashboard.service.DashboardService;
import com.stockon.common.response.ApiResponse;
import com.stockon.common.security.CustomUserDetails;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
@RestController
@RequestMapping("/api/dashboard")
@RequiredArgsConstructor
public class DashboardController {
 private final DashboardService service;
 @GetMapping("/summary")
 public ApiResponse<DashboardResponse> summary(@AuthenticationPrincipal CustomUserDetails actor) {
  return ApiResponse.success(service.summary(actor));
 }
}
