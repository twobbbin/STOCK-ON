import React, { useEffect, useState } from 'react';
import { ApprovalStatusBadge } from "../components/common/StatusBadge";
import { ArrowRight } from 'lucide-react';
import { erpService } from '../services/erpService';
import { DashboardPayload, MenuKey, User, AdminUser, AdminDepartment, AdminAuditPage } from '../types/erp';

interface DashboardViewProps {
  user: User;
  onNavigate: (menu: MenuKey) => void;
  refreshTick: number;
  onOpenApproval: (type: 'PO' | 'OUTBOUND', id: string) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  user,
  onNavigate,
  refreshTick,
  onOpenApproval,
}) => {
  const [retry, setRetry] = useState(0);
  const [data, setData] = useState<DashboardPayload | null>(null);
  const [showAllPending, setShowAllPending] = useState(false);
  const [hoveredMonth, setHoveredMonth] = useState<string | null>(null);

  const [error, setError] = useState<string | null>(null);
  const policy = erpService.getUserPolicy(user.role);
  const canOpen = (menu: MenuKey) => policy.allowedMenus.includes(menu);
  const navigate = (menu: MenuKey) => { if (canOpen(menu)) onNavigate(menu); };

  useEffect(() => {
    if (user.role === "SYSTEM_ADMIN") return;
    let cancelled = false;
    setData(null);
    setError(null);
    erpService.getDashboardData(user)
      .then((res) => { if (!cancelled) setData(res.data); })
      .catch((err) => { if (!cancelled) setError(err instanceof Error ? err.message : '조회에 실패했습니다.'); });
    return () => { cancelled = true; };
  }, [user, refreshTick, retry]);

  if (user.role === 'SYSTEM_ADMIN') return <AdminDashboard refreshTick={refreshTick} onNavigate={onNavigate} />;

  if (error) return (
    <div role="alert" className="bg-white border border-[#D5DBE3] p-4 rounded-[3px] text-sm">
      <p>대시보드 조회 실패: {error}</p>
      <button className="mt-3 text-[#1B365D] underline" onClick={() => setRetry(n => n + 1)}>다시 시도</button>
    </div>
  );

  if (!data) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-20 rounded-[3px] bg-white border border-[#D5DBE3] animate-pulse" />
          ))}
        </div>
        <div className="h-64 rounded-[3px] bg-white border border-[#D5DBE3] animate-pulse" />
      </div>
    );
  }

  const netQty = data.monthlyStats.reduce((sum, m) => sum + m.inboundQty - m.outboundQty, 0);
  const maxChartQty = Math.max(
    100,
    ...data.monthlyStats.flatMap((m) => [m.inboundQty, m.outboundQty])
  );
  const chartCeiling = Math.ceil(maxChartQty / 100) * 100;
  const totalTeamValue = Math.max(
    1,
    data.teamDistribution.reduce((sum, t) => sum + t.value, 0)
  );

  const kpiCells = [
<button
          type="button"
          onClick={() => navigate('inventory')}
          className="text-left px-4 py-3.5 hover:bg-[#F8FAFC] transition-colors"
        >
          <div className="text-[11px] font-medium text-slate-500">전체 재고 현황</div>
          <div className="mt-1.5 flex items-baseline gap-1.5">
            <span className="text-xl font-bold text-slate-900 font-mono tabular-nums">
              {data.totalStockQty.toLocaleString()}
            </span>
            <span className="text-[11px] text-slate-500">단위 ({data.totalSkuCount} SKU)</span>
          </div>
          <div className="mt-1 text-[11px] text-slate-600 tabular-nums">
            자산평가 {(data.totalInventoryValue / 10000).toLocaleString(undefined, { maximumFractionDigits: 0 })}만원
          </div>
        </button>,
<button
          type="button"
          onClick={() => navigate('inventory')}
          className="text-left px-4 py-3.5 hover:bg-[#F8FAFC] transition-colors"
        >
          <div className="text-[11px] font-medium text-slate-500">안전재고 부족</div>
          <div className="mt-1.5 flex items-baseline gap-1.5">
            <span
              className={`text-xl font-bold font-mono tabular-nums ${
                data.lowStockItems.length > 0 ? 'text-[#991B1B]' : 'text-slate-900'
              }`}
            >
              {data.lowStockItems.length}
            </span>
            <span className="text-[11px] text-slate-500">개 품목</span>
          </div>
          <div className="mt-1 text-[11px] text-slate-600 truncate">
            {data.lowStockItems.length > 0
              ? `발주 검토 필요 (${data.lowStockItems[0].sku})`
              : '안전재고 기준 충족'}
          </div>
        </button>,
<button
          type="button"
          onClick={() => navigate('inventory')}
          className="text-left px-4 py-3.5 hover:bg-[#F8FAFC] transition-colors"
        >
          <div className="text-[11px] font-medium text-slate-500">유효기간 임박 (잔여기간 30% 이하)</div>
          <div className="mt-1.5 flex items-baseline gap-1.5">
            <span
              className={`text-xl font-bold font-mono tabular-nums ${
                data.expiringLots.length > 0 ? 'text-[#92400E]' : 'text-slate-900'
              }`}
            >
              {data.expiringLots.length}
            </span>
            <span className="text-[11px] text-slate-500">개 LOT</span>
          </div>
          <div className="mt-1 text-[11px] text-slate-600 tabular-nums truncate">
            {data.expiringLots.length > 0
              ? `최단 잔여 D-${Math.max(0, data.expiringLots[0].daysLeft)} (${data.expiringLots[0].lotNo})`
              : '임박 LOT 없음'}
          </div>
        </button>,
<button
          type="button"
          onClick={() => navigate('approvals')}
          disabled={!canOpen('approvals')}
          className="text-left px-4 py-3.5 hover:bg-[#F8FAFC] transition-colors"
        >
          <div className="text-[11px] font-medium text-slate-500">결재 대기 문서</div>
          <div className="mt-1.5 flex items-baseline gap-1.5">
            <span className="text-xl font-bold text-[#1B365D] font-mono tabular-nums">
              {data.pendingApprovalsCount}
            </span>
            <span className="text-[11px] text-slate-500">건 대기중</span>
          </div>
          <div className="mt-1 text-[11px] text-[#1B365D] font-medium">
            {canOpen("approvals") ? "전자결재 대기함 바로가기" : "조회 전용"}
          </div>
        </button>
  ];
  const kpis = (<div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 bg-white border border-[#D5DBE3] rounded-[3px] divide-y sm:divide-y-0 sm:divide-x divide-[#D5DBE3]">
        {(user.role === "DEPT_MANAGER" ? [3,1,2,0] : user.role === "GENERAL_STAFF" ? [3,0,1,2] : [0,1,2,3]).map(i => <React.Fragment key={i}>{kpiCells[i]}</React.Fragment>)}
      </div>);
  const charts = (<div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <div className="xl:col-span-2 bg-white border border-[#D5DBE3] rounded-[3px] p-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#E5E9F0]">
            <div>
              <h3 className="text-xs font-bold text-slate-900">월별 입출고 물량 통계 (최근 6개월)</h3>
            </div>
            <div className="flex items-center gap-4 text-[11px] text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 bg-[#1B365D]" />
                입고 수량
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 bg-[#6B8BB8]" />
                출고 수량
              </span>
            </div>
          </div>

          <div className="w-full mt-3 pt-4 pb-6 pl-9">
            <div className="min-w-0">
              <div className="relative h-48 flex items-end justify-between gap-1 sm:gap-4 border-b border-[#CBD5E1]">
                {[0, 0.25, 0.5, 0.75, 1].map((ratio) => (
                  <div
                    key={ratio}
                    style={{ bottom: `${ratio * 100}%` }}
                    className="absolute left-0 right-0 border-t border-dashed border-[#E5E9F0] pointer-events-none"
                  >
                    <span className="absolute -top-2.5 right-full mr-1 text-[10px] font-mono tabular-nums text-slate-400 bg-white pr-1">
                      {Math.round(chartCeiling * ratio)}
                    </span>
                  </div>
                ))}

                {data.monthlyStats.map((stat, index) => {
                  const inHeightPct = Math.round((stat.inboundQty / chartCeiling) * 100);
                  const outHeightPct = Math.round((stat.outboundQty / chartCeiling) * 100);
                  const isHovered = hoveredMonth === stat.month;

                  return (
                    <div
                      key={stat.month}
                      onMouseEnter={() => setHoveredMonth(stat.month)}
                      onMouseLeave={() => setHoveredMonth(null)}
                      className="relative min-w-0 flex-1 flex flex-col items-center h-full justify-end"
                    >
                      {isHovered && (
                        <div className={`pointer-events-none absolute top-1 z-20 px-2 py-1 rounded-[2px] bg-[#1B365D] text-white text-[11px] font-mono tabular-nums whitespace-nowrap ${index < 2 ? "left-0" : index >= data.monthlyStats.length - 2 ? "right-0" : "left-1/2 -translate-x-1/2"}`}>
                          <div className="font-semibold">{stat.month}</div>
                          <div>입고 {stat.inboundQty.toLocaleString()}</div>
                          <div>출고 {stat.outboundQty.toLocaleString()}</div>
                        </div>
                      )}
                      <div className="flex items-end gap-1 h-full w-full justify-center">
                        <div
                          style={{ height: `${stat.inboundQty === 0 ? 0 : inHeightPct}%` }}
                          className="w-[40%] max-w-6 bg-[#1B365D] hover:bg-[#142947]"
                          title={`입고 ${stat.inboundQty}`}
                        />
                        <div
                          style={{ height: `${stat.outboundQty === 0 ? 0 : outHeightPct}%` }}
                          className="w-[40%] max-w-6 bg-[#6B8BB8] hover:bg-[#5374A3]"
                          title={`출고 ${stat.outboundQty}`}
                        />
                      </div>
                      <span className="absolute -bottom-5 text-[11px] font-mono text-slate-600">
                        {stat.month.slice(2)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="mt-3 grid grid-cols-3 gap-4 pt-2 text-xs">
            <div className="flex items-center justify-between border-r border-[#E5E9F0] pr-3">
              <span className="text-slate-500 text-[11px]">당월({Number(data.referenceDate.slice(5, 7))}월) 입고</span>
              <span className="font-mono font-semibold text-slate-900 tabular-nums">
                {data.monthlyStats[data.monthlyStats.length - 1]?.inboundQty.toLocaleString()}
              </span>
            </div>
            <div className="flex items-center justify-between border-r border-[#E5E9F0] pr-3">
              <span className="text-slate-500 text-[11px]">당월({Number(data.referenceDate.slice(5, 7))}월) 출고</span>
              <span className="font-mono font-semibold text-[#1B365D] tabular-nums">
                {data.monthlyStats[data.monthlyStats.length - 1]?.outboundQty.toLocaleString()}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500 text-[11px]">6개월 입출고 순증감</span>
              <span className="font-mono font-semibold text-slate-900 tabular-nums">
                {netQty > 0 ? "+" : ""}{netQty.toLocaleString()}
              </span>
            </div>
          </div>
        </div>

        <div className="bg-white border border-[#D5DBE3] rounded-[3px] p-4 flex flex-col justify-between">
          <div>
            <div className="pb-3 border-b border-[#E5E9F0]">
              <h3 className="text-xs font-bold text-slate-900">사업팀별 재고 자산 현황</h3>
            </div>

            <div className="mt-4 space-y-3.5">
              {data.teamDistribution.map((t) => {
                const pct = Math.round((t.value / totalTeamValue) * 100);
                return (
                  <div key={t.team} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-800">{t.team}</span>
                      <span className="font-mono tabular-nums text-[11px] text-slate-600">
                        {pct}% · {t.qty.toLocaleString()}단위
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-[#E5E9F0] overflow-hidden">
                      <div style={{ width: `${pct}%` }} className="h-full bg-[#1B365D]" />
                    </div>
                    <div className="text-[11px] font-mono tabular-nums text-slate-500 text-right">
                      {t.value.toLocaleString()}원
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-[#E5E9F0] flex items-center justify-between text-xs">
            <span className="text-slate-600 font-medium">총 재고 자산</span>
            <span className="font-mono font-bold text-slate-900 tabular-nums">
              {data.totalInventoryValue.toLocaleString()}원
            </span>
          </div>
        </div>
      </div>);
  const alerts = (<div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white border border-[#D5DBE3] rounded-[3px] overflow-hidden">
          <div className="px-3.5 py-2.5 bg-[#F8FAFC] border-b border-[#D5DBE3] flex items-center justify-between">
            <h3 className="text-xs font-bold text-slate-900">안전재고 부족 품목</h3>
            {canOpen('purchaseOrders') && (<button
              type="button"
              onClick={() => navigate('purchaseOrders')}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1B365D] hover:underline whitespace-nowrap"
            >
              <span>발주 관리</span>
              <ArrowRight className="w-3 h-3" />
            </button>)}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-[#F4F6F9] border-b border-[#CBD5E1] text-[11px] text-slate-600">
                <tr>
                  <th className="text-left font-semibold px-3 py-2">SKU</th>
                  <th className="text-left font-semibold px-3 py-2">품목명</th>
                  <th className="text-right font-semibold px-3 py-2">현재고</th>
                  <th className="text-right font-semibold px-3 py-2">안전재고</th>
                  <th className="text-right font-semibold px-3 py-2">부족</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E9F0]">
                {data.lowStockItems.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-3 py-6 text-center text-slate-500">
                      안전재고 미만 품목이 없습니다.
                    </td>
                  </tr>
                ) : (
                  data.lowStockItems.map((s) => (
                    <tr key={s.itemId} className="hover:bg-[#F8FAFC]">
                      <td className="px-3 py-2 font-mono text-[11px] font-semibold text-[#1B365D] whitespace-nowrap">
                        {s.sku}
                      </td>
                      <td className="px-3 py-2 font-medium text-slate-900 truncate max-w-[180px]">
                        {s.itemName}
                      </td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums font-semibold text-[#991B1B] whitespace-nowrap">
                        {s.totalQty} {s.unit}
                      </td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                        {s.safetyStock} {s.unit}
                      </td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums font-semibold text-[#92400E] whitespace-nowrap">
                        {Math.max(0,s.safetyStock - s.totalQty)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-white border border-[#D5DBE3] rounded-[3px] overflow-hidden">
          <div className="px-3.5 py-2.5 bg-[#F8FAFC] border-b border-[#D5DBE3] flex items-center justify-between">
            <h3 className="text-xs font-bold text-slate-900">유효기간 임박 LOT (잔여기간 30% 이하)</h3>
            <button
              type="button"
              onClick={() => navigate('inventory')}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1B365D] hover:underline whitespace-nowrap"
            >
              <span>LOT 조회</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-[#F4F6F9] border-b border-[#CBD5E1] text-[11px] text-slate-600">
                <tr>
                  <th className="text-left font-semibold px-3 py-2">LOT 번호</th>
                  <th className="text-left font-semibold px-3 py-2">품목명</th>
                  <th className="text-left font-semibold px-3 py-2">만료일</th>
                  <th className="text-right font-semibold px-3 py-2">잔여</th>
                  <th className="text-right font-semibold px-3 py-2">수량</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E9F0]">
                {data.expiringLots.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-3 py-6 text-center text-slate-500">
                      유효기간 임박 LOT가 없습니다.
                    </td>
                  </tr>
                ) : (
                  data.expiringLots.map((lot) => (
                    <tr key={lot.id} className="hover:bg-[#F8FAFC]">
                      <td className="px-3 py-2 font-mono text-[11px] font-semibold text-[#1B365D] whitespace-nowrap">
                        {lot.lotNo}
                      </td>
                      <td className="px-3 py-2 font-medium text-slate-900 truncate max-w-[170px]">
                        {lot.itemName}
                      </td>
                      <td className="px-3 py-2 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                        {lot.expiryDate}
                      </td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums font-semibold text-[#92400E] whitespace-nowrap">
                        D-{Math.max(0, lot.daysLeft)}
                      </td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-900 whitespace-nowrap">
                        {lot.quantity} {lot.unit}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>);
  const pending = (<div className="bg-white border border-[#D5DBE3] rounded-[3px] overflow-hidden">
        <div className="px-3.5 py-2.5 bg-[#F8FAFC] border-b border-[#D5DBE3] flex items-center justify-between">
          <h3 className="text-xs font-bold text-slate-900">결재 대기 현황</h3>
          {data.pendingApprovalDocs.length > 5 && <button type="button" className="text-xs text-[#1B365D] underline" onClick={()=>setShowAllPending(v=>!v)}>{showAllPending?'접기':'더보기'}</button>}
          {canOpen('approvals') && (<button
            type="button"
            onClick={() => navigate('approvals')}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1B365D] hover:underline whitespace-nowrap"
          >
            <span>전자결재</span>
            <ArrowRight className="w-3 h-3" />
          </button>)}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-[#F4F6F9] border-b border-[#CBD5E1] text-[11px] text-slate-600">
              <tr>
                <th className="text-left font-semibold px-3 py-2">문서 유형</th>
                <th className="text-left font-semibold px-3 py-2">문서번호</th>
                <th className="text-left font-semibold px-3 py-2">사업팀</th>
                <th className="text-left font-semibold px-3 py-2">요청 내역</th>
                <th className="text-left font-semibold px-3 py-2">기안자</th>
                <th className="text-left font-semibold px-3 py-2">기안일</th>
                <th className="text-left font-semibold px-3 py-2">결재 상태</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E9F0]">
              {data.pendingApprovalDocs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-3 py-6 text-center text-slate-500">
                    결재 대기 중인 문서가 없습니다.
                  </td>
                </tr>
              ) : (
                (showAllPending ? data.pendingApprovalDocs : data.pendingApprovalDocs.slice(0,5)).map((doc) => (
                  <tr
                    key={`${doc.docType}-${doc.id}`}
                    onClick={() => { if (canOpen('approvals')) onOpenApproval(doc.docType, String(doc.id)); }}
                    className={canOpen("approvals") ? "hover:bg-[#EDF3FA]/60 cursor-pointer" : ""}
                  >
                    <td className="px-3 py-2 font-medium text-slate-800 whitespace-nowrap">
                      {doc.docType === 'PO' ? '발주 요청' : '출고 요청'}
                    </td>
                    <td className="px-3 py-2 font-mono font-semibold text-[#1B365D] whitespace-nowrap">
                      {doc.docNo}
                    </td>
                    <td className="px-3 py-2 text-slate-600 whitespace-nowrap">{doc.team}</td>
                    <td className="px-3 py-2 text-slate-900 font-medium">{doc.title}</td>
                    <td className="px-3 py-2 text-slate-700 whitespace-nowrap">{doc.requesterName}</td>
                    <td className="px-3 py-2 font-mono tabular-nums text-slate-500 whitespace-nowrap">
                      {doc.requestDate.replace("T", " ").slice(0, 16)}
                    </td>
                    <td className="px-3 py-2"><ApprovalStatusBadge status={doc.status} textOnly /></td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>);
  return (
    <div className="space-y-4">
      {/* Compact Command Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#D5DBE3]">
        <div>
          <h2 className="text-sm font-bold text-slate-900">물류·재고 운영 현황</h2>
          <p className="text-[11px] text-slate-500 mt-0.5">
            기준일 {data.referenceDate} ·{' '}
            {user.role === 'EXECUTIVE'
              ? '전사 재고 · 전사 결재 문서'
              : `전사 재고 · ${user.department} 결재 문서`}
          </p>
        </div>
        {policy.canCreateOrder && <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => navigate('purchaseOrders')}
            className="px-3 py-1.5 text-xs font-medium bg-white border border-[#CBD5E1] text-slate-700 rounded-[3px] hover:bg-[#F3F5F8] whitespace-nowrap"
          >
            발주 요청 작성
          </button>
          <button
            type="button"
            onClick={() => navigate('outbound')}
            className="px-3 py-1.5 text-xs font-medium bg-[#1B365D] text-white rounded-[3px] hover:bg-[#142947] whitespace-nowrap"
          >
            출고 요청 작성
          </button>
        </div>}
      </div>

      {user.role === 'EXECUTIVE' ? <>{kpis}{charts}{pending}{alerts}</> : <>{kpis}{pending}{alerts}{charts}</>}
    </div>
  );
};

function AdminDashboard({refreshTick,onNavigate}: {refreshTick:number; onNavigate:(menu:MenuKey)=>void}) {
  const [retry,setRetry] = useState(0);
  const [data,setData] = useState<{users:AdminUser[]; departments:AdminDepartment[]; audits:AdminAuditPage}|null>(null);
  const [error,setError] = useState(false);
  useEffect(()=>{
    let active=true;
    setData(null); setError(false);
    Promise.all([erpService.adminUsers(),erpService.adminDepartments(),erpService.adminAudits(new URLSearchParams({page:'0',size:'5'}))])
      .then(([u,d,a])=>{if(active)setData({users:u.data,departments:d.data,audits:a.data});})
      .catch(()=>{if(active)setError(true);});
    return ()=>{active=false;};
  },[refreshTick,retry]);
  if(error) return <div role="alert" className="p-4 bg-white border">시스템 현황을 조회하지 못했습니다. <button className="underline" onClick={()=>setRetry(n=>n+1)}>다시 시도</button></div>;
  if(!data) return <div className="p-4 bg-white border">조회 중...</div>;
  const active=data.users.filter(u=>u.isActive).length;
  const roles=[['ROLE_STAFF','일반사원'],['ROLE_MANAGER','부서관리자'],['ROLE_DIRECTOR','총괄'],['ROLE_SYS_ADMIN','시스템관리자']];
  const roleRows=roles.map(([key,label])=>({label,count:data.users.filter(u=>u.role===key).length}));
  const deptRows=[...data.departments.map(d=>({label:d.deptName,count:data.users.filter(u=>u.departmentId===d.departmentId).length})),{label:'부서 미소속',count:data.users.filter(u=>u.departmentId===null).length}];
  const panel='bg-white border border-[#D5DBE3] rounded-[3px] p-4';
  return <div className="space-y-4">
    <div className="flex justify-between items-center pb-3 border-b border-[#D5DBE3]"><h2 className="text-sm font-bold">시스템 운영 현황</h2><button className="text-xs text-[#1B365D] underline" onClick={()=>onNavigate('system')}>시스템 관리</button></div>
    <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">{[['전체 계정',data.users.length],['활성 계정',active],['비활성 계정',data.users.length-active],['운영 부서',data.departments.filter(d=>d.isActive).length]].map(([label,value])=><div key={label} className={panel}><div className="text-xs text-slate-500">{label}</div><div className="mt-2 text-xl font-bold tabular-nums">{value}</div></div>)}</div>
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">{[{title:'권한별 계정 현황',rows:roleRows},{title:'부서별 계정 현황',rows:deptRows}].map(({title,rows})=><section key={title} className={panel}><h3 className="text-sm font-bold mb-4">{title}</h3>{rows.map(({label,count})=><div key={label} className="mb-3"><div className="flex justify-between text-xs mb-1"><span>{label}</span><span>{count}명</span></div><div className="h-2 bg-slate-100"><div className="h-2 bg-[#385477]" style={{width:`${count/Math.max(1,data.users.length)*100}%`}}/></div></div>)}</section>)}</div>
    <section className={panel}><div className="flex justify-between mb-3"><h3 className="text-sm font-bold">최근 감사 로그</h3><button className="text-xs underline" onClick={()=>onNavigate('system')}>시스템 관리</button></div><div className="overflow-x-auto"><table className="w-full text-xs text-left"><thead className="bg-slate-50"><tr>{['발생일시','수행자','작업','상세 내역'].map(h=><th key={h} className="p-2">{h}</th>)}</tr></thead><tbody>{data.audits.content.map(a=><tr key={a.logId} className="border-b border-slate-100"><td className="p-2 whitespace-nowrap">{a.createdAt?.replace('T',' ').slice(0,19)}</td><td className="p-2">{a.actorName??(a.actorId===null?'미인증':`#${a.actorId}`)}</td><td className="p-2">{a.actionType}</td><td className="p-2 break-words">{a.detail??'—'}</td></tr>)}{!data.audits.content.length&&<tr><td colSpan={4} className="p-4 text-center text-slate-500">감사 로그가 없습니다.</td></tr>}</tbody></table></div></section>
  </div>;
}
