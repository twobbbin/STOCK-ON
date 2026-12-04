package com.stockon.dashboard.service;
import com.stockon.dashboard.dto.*;
import com.stockon.dashboard.mapper.DashboardMapper;
import com.stockon.common.security.CustomUserDetails;
import com.stockon.user.domain.Role;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.*;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class DashboardService {
 private final DashboardMapper mapper;
 public DashboardResponse summary(CustomUserDetails actor) {
  LocalDate today = LocalDate.now(ZoneId.of("Asia/Seoul"));
  YearMonth first = YearMonth.from(today).minusMonths(5);
  Long dept = actor.getDepartmentId();
  boolean global = actor.getRole() == Role.ROLE_DIRECTOR || actor.getRole() == Role.ROLE_SYS_ADMIN;
  var pending = global || dept != null ? mapper.pending(global ? null : dept, actor.getRole().name(), actor.getUserId()) : List.<PendingApprovalDoc>of();
  var overview = mapper.overview();
  var byMonth = mapper.monthly(first.atDay(1), today.plusDays(1)).stream().collect(Collectors.toMap(MonthlyStat::month, Function.identity()));
  List<MonthlyStat> months = new ArrayList<>();
  for (int i=0;i<6;i++) {
   String month = first.plusMonths(i).toString();
   months.add(byMonth.getOrDefault(month, new MonthlyStat(month,0,0)));
  }
  return new DashboardResponse(today, overview.totalSkuCount(), overview.totalStockQty(), overview.totalInventoryValue(), mapper.lowStock(), mapper.expiring(today), pending.size(), pending, months, mapper.teams());
 }
}
