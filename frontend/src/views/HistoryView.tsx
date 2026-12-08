import React, { useEffect, useMemo, useState } from 'react';
import { Download, Search } from 'lucide-react';
import { Pagination } from '../components/common/Pagination';
import { HistoryTypeBadge } from '../components/common/StatusBadge';
import { inboundService } from '../services/inboundService';
import {
  BusinessTeam,
  HistoryType,
  InventoryHistoryRecord,
  RolePermissionPolicy,
  User,
} from '../types/erp';

interface HistoryViewProps {
  user: User;
  policy: RolePermissionPolicy;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

const TEAMS: BusinessTeam[] = ['생활용품사업팀', '화장품사업팀', '건강식품사업팀'];

export const HistoryView: React.FC<HistoryViewProps> = ({ user, policy, onNotify }) => {
  const [records, setRecords] = useState<Omit<InventoryHistoryRecord,'actorRole'>[]>([]);
  const [typeFilter, setTypeFilter] = useState<'ALL' | HistoryType>('ALL');
  const [teamFilter, setTeamFilter] = useState<'ALL' | BusinessTeam>('ALL');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize,setPageSize]=useState(10);

  useEffect(() => {
    inboundService.movements().then(rows => setRecords(rows.map(r => ({id:String(r.movementId),type:r.movementType,refDocNo:r.refDocNo??'—',team:TEAMS[r.departmentId-1],sku:r.itemCode,itemName:r.itemName,lotNo:r.lotNumber,changeQty:r.changeQty,beforeQty:r.beforeQty,afterQty:r.afterQty,reason:r.reason??'—',actorName:r.actorName??'—',createdAt:r.occurredAt})))).catch(e=>onNotify('error',e.message));
  }, []);

  useEffect(() => {
    setPage(1);
  }, [typeFilter, teamFilter, search]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return records.filter((r) => {
      if (policy.teamScopedOnly && user.department !== '전사운영팀' && r.team !== user.department) {
        return false;
      }
      if (typeFilter !== 'ALL' && r.type !== typeFilter) return false;
      if (teamFilter !== 'ALL' && r.team !== teamFilter) return false;
      if (!q) return true;
      return (
        r.refDocNo.toLowerCase().includes(q) ||
        r.sku.toLowerCase().includes(q) ||
        r.itemName.toLowerCase().includes(q) ||
        r.lotNo.toLowerCase().includes(q) ||
        r.actorName.toLowerCase().includes(q) ||
        r.reason.toLowerCase().includes(q)
      );
    });
  }, [records, typeFilter, teamFilter, search, policy.teamScopedOnly, user.department]);

  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  const handleExportCsv = () => {
    const headers = [
      '처리 유형',
      '근거문서',
      '사업팀',
      'SKU',
      '품목명',
      'LOT번호',
      '변동수량',
      '변경전',
      '변경후',
      '사유',
      '처리자',
      '일시',
    ];
    const rows = filtered.map((r) => [
      r.type === 'INBOUND' ? '입고' : r.type === 'OUTBOUND' ? '출고' : '재고 조정',
      r.refDocNo,
      r.team,
      r.sku,
      r.itemName,
      r.lotNo,
      r.changeQty,
      r.beforeQty,
      r.afterQty,
      `"${r.reason.replace(/"/g, '""')}"`,
      r.actorName,
      r.createdAt,
    ]);
    const csv = '\uFEFF' + [headers.join(','), ...rows.map((row) => row.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `STOCKON_재고변동이력_${new Date().toISOString().slice(0,10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify('success', '입출고 및 재고 변경 이력 CSV가 다운로드되었습니다.');
  };

  return (
    <div className="space-y-3.5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#D5DBE3]">
        <div>
          <h2 className="text-sm font-bold text-slate-900">입출고 및 재고 변경 이력</h2>
          <p className="text-[11px] text-slate-500 mt-0.5">
            입고, 출고 및 재고 조정 내역을 조회합니다.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-white border border-[#CBD5E1] text-slate-700 rounded-[3px] hover:bg-[#F3F5F8] whitespace-nowrap self-start sm:self-auto"
        >
          <Download className="w-3.5 h-3.5" />
          <span>CSV 내보내기</span>
        </button>
      </div>

      <div className="bg-white border border-[#D5DBE3] rounded-[3px] overflow-hidden">
        <div className="px-3 py-2.5 bg-[#FAFBFD] border-b border-[#D5DBE3] flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <div className="relative flex-1 max-w-md">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="문서번호, SKU, 품목명, LOT, 처리자, 변동사유 검색"
              className="w-full pl-8 pr-2.5 py-1.5 text-xs border border-[#CBD5E1] rounded-[3px] bg-white focus:outline-none focus:border-[#1B365D]"
            />
          </div>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as 'ALL' | HistoryType)}
            className="px-2.5 py-1.5 text-xs border border-[#CBD5E1] rounded-[3px] bg-white text-slate-700"
          >
            <option value="ALL">전체 유형</option>
            <option value="INBOUND">입고</option>
            <option value="OUTBOUND">출고</option>
            <option value="ADJUSTMENT">재고 조정</option>
          </select>
          <select
            value={teamFilter}
            onChange={(e) => setTeamFilter(e.target.value as 'ALL' | BusinessTeam)}
            className="px-2.5 py-1.5 text-xs border border-[#CBD5E1] rounded-[3px] bg-white text-slate-700"
          >
            <option value="ALL">전체 사업팀</option>
            {TEAMS.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-[#F4F6F9] border-b border-[#CBD5E1] text-[11px] text-slate-600">
              <tr>
                <th className="text-left font-semibold px-3 py-2">변동일시</th>
                <th className="text-left font-semibold px-3 py-2">처리 유형</th>
                <th className="text-left font-semibold px-3 py-2">근거문서</th>
                <th className="text-left font-semibold px-3 py-2">SKU</th>
                <th className="text-left font-semibold px-3 py-2">품목 / LOT</th>
                <th className="text-right font-semibold px-3 py-2">변동</th>
                <th className="text-right font-semibold px-3 py-2">변경 전 → 후</th>
                <th className="text-left font-semibold px-3 py-2">변동 사유</th>
                <th className="text-left font-semibold px-3 py-2">처리자</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E9F0]">
              {paged.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-3 py-8 text-center text-slate-500">
                    조건에 해당하는 이력이 없습니다.
                  </td>
                </tr>
              ) : (
                paged.map((rec) => (
                  <tr key={rec.id} className="hover:bg-[#F8FAFC]">
                    <td className="px-3 py-2 font-mono tabular-nums text-slate-500 whitespace-nowrap">
                      {rec.createdAt}
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap">
                      <HistoryTypeBadge type={rec.type} />
                    </td>
                    <td className="px-3 py-2 font-mono font-medium text-[#1B365D] whitespace-nowrap">
                      {rec.refDocNo}
                    </td>
                    <td className="px-3 py-2 font-mono text-slate-600 whitespace-nowrap">
                      {rec.sku}
                    </td>
                    <td className="px-3 py-2">
                      <div className="font-medium text-slate-900">{rec.itemName}</div>
                      <div className="text-[11px] font-mono text-slate-500">{rec.lotNo}</div>
                    </td>
                    <td
                      className={`px-3 py-2 text-right font-mono tabular-nums font-bold whitespace-nowrap ${
                        rec.changeQty > 0 ? 'text-[#1B365D]' : 'text-[#991B1B]'
                      }`}
                    >
                      {rec.changeQty > 0 ? `+${rec.changeQty}` : rec.changeQty}
                    </td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                      {rec.beforeQty} → <span className="font-semibold text-slate-900">{rec.afterQty}</span>
                    </td>
                    <td className="px-3 py-2 text-slate-700 max-w-xs">{rec.reason}</td>
                    <td className="px-3 py-2 text-slate-700 whitespace-nowrap">{rec.actorName}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <Pagination
          currentPage={page}
          totalItems={filtered.length}
          pageSize={pageSize}
          onPageChange={setPage} onPageSizeChange={setPageSize}
        />
      </div>
    </div>
  );
};
