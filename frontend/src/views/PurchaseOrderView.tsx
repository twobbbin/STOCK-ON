import React, { useEffect, useMemo, useState } from 'react';
import { Eye, Plus, Search } from 'lucide-react';
import { Pagination } from '../components/common/Pagination';
import { ApprovalStatusBadge } from '../components/common/StatusBadge';
import { PurchaseOrderDocument } from '../components/documents/PurchaseOrderDocument';
import { abdService } from '../services/abdService';
import {
  ApprovalStatus,
  Item,
  PurchaseOrder,
  RolePermissionPolicy,
  Supplier,
  User,
} from '../types/erp';

interface PurchaseOrderViewProps {
  user: User;
  policy: RolePermissionPolicy;
  onNotify: (type: 'success' | 'error', text: string) => void;
  onDataChanged: () => void;
}

export const PurchaseOrderView: React.FC<PurchaseOrderViewProps> = ({
  user,
  policy,
  onNotify,
  onDataChanged,
}) => {
  const [orders, setOrders] = useState<PurchaseOrder[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [fromDate,setFromDate]=useState('');
  const [toDate,setToDate]=useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | ApprovalStatus>('ALL');
  const [page, setPage] = useState(1);
  const [pageSize,setPageSize]=useState(10);

  const [activeDoc, setActiveDoc] = useState<
    { mode: 'create' } | { mode: 'view'; order: PurchaseOrder } | null
  >(null);

  const loadData = async () => {
    const [poRes, itemRes, supRes] = await Promise.all([
      abdService.getPurchaseOrders(),
      abdService.getItems(),
      abdService.getSuppliers(),
    ]);
    setOrders(poRes.data);
    setItems(itemRes.data.filter((i) => i.status === 'ACTIVE'));
    setSuppliers(supRes.data.filter((s) => s.status === 'ACTIVE'));
  };

  useEffect(() => {
    loadData().catch(e => onNotify('error', e.message));
  }, []);

  useEffect(() => {
    setPage(1);
  }, [search, statusFilter, fromDate, toDate]);

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((po) => {
      const date = po.requestDate.slice(0,10);
      if ((fromDate && date < fromDate) || (toDate && date > toDate)) return false;
      if (policy.teamScopedOnly && user.department !== '전사운영팀' && po.team !== user.department) {
        return false;
      }
      if (statusFilter !== 'ALL' && po.status !== statusFilter) return false;
      if (!q) return true;
      return (
        po.poNo.toLowerCase().includes(q) ||
        po.supplierName.toLowerCase().includes(q) ||
        po.requesterName.toLowerCase().includes(q) ||
        (po.lines ?? []).some((l) => l.itemName.toLowerCase().includes(q) || l.sku.toLowerCase().includes(q))
      );
    });
  }, [orders, search, statusFilter, fromDate, toDate, policy.teamScopedOnly, user.department]);

  const pagedOrders = filteredOrders.slice((page - 1) * pageSize, page * pageSize);

  if (activeDoc) {
    return (
      <PurchaseOrderDocument
        mode={activeDoc.mode}
        user={user}
        policy={policy}
        order={activeDoc.mode === 'view' ? activeDoc.order : undefined}
        items={items}
        suppliers={suppliers}
        onBack={() => setActiveDoc(null)}
        onNotify={onNotify}
        onSuccess={async () => {
          setActiveDoc(null);
          await loadData().catch(e => onNotify('error', e.message));
          onDataChanged();
        }}
      />
    );
  }

  return (
    <div className="space-y-3.5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#D5DBE3]">
        <div>
          <h2 className="text-sm font-bold text-slate-900">발주 요청 및 진행 관리</h2>
          <p className="text-[11px] text-slate-500 mt-0.5">
            승인된 발주서는 입고 관리에서 입고 처리할 수 있습니다.
          </p>
        </div>

        {policy.canCreateOrder && (
          <button
            type="button"
            onClick={() => setActiveDoc({ mode: 'create' })}
            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-[#1B365D] text-white rounded-[3px] hover:bg-[#142947] whitespace-nowrap self-start sm:self-auto"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>신규 발주 요청서</span>
          </button>
        )}
      </div>

      {/* Unified Filter + Grid */}
      <div className="bg-white border border-[#D5DBE3] rounded-[3px] overflow-hidden">
        <div className="px-3 py-2.5 bg-[#FAFBFD] border-b border-[#D5DBE3] flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <div className="relative flex-1 max-w-md">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="발주번호, 거래처명, 품목명, 기안자 검색"
              className="w-full pl-8 pr-2.5 py-1.5 text-xs border border-[#CBD5E1] rounded-[3px] bg-white focus:outline-none focus:border-[#1B365D]"
            />
          </div>
          <div className="flex flex-wrap items-center gap-1 text-xs"><label>시작일 <input type="date" className="border border-slate-300 p-1" value={fromDate} onChange={e=>setFromDate(e.target.value)}/></label><label>종료일 <input type="date" className="border border-slate-300 p-1" min={fromDate || undefined} value={toDate} onChange={e=>setToDate(e.target.value)}/></label></div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'ALL' | ApprovalStatus)}
            className="px-2.5 py-1.5 text-xs border border-[#CBD5E1] rounded-[3px] bg-white text-slate-700 focus:outline-none focus:border-[#1B365D]"
          >
            <option value="ALL">전체 상태</option>
            <option value="PENDING">결재 대기</option>
            <option value="APPROVED">입고 대기</option>
            <option value="CANCELLED">취소</option>
            <option value="COMPLETED">입고 완료</option>
            <option value="REJECTED">반려</option>
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-[#F4F6F9] border-b border-[#CBD5E1] text-[11px] text-slate-600">
              <tr>
                <th className="text-left font-semibold px-3 py-2">발주번호</th>
                <th className="text-left font-semibold px-3 py-2">사업팀</th>
                <th className="text-left font-semibold px-3 py-2">거래처</th>
                <th className="text-left font-semibold px-3 py-2">발주 품목</th>
                <th className="text-right font-semibold px-3 py-2">합계 금액</th>
                <th className="text-left font-semibold px-3 py-2">기안자 · 요청일</th>
                <th className="text-left font-semibold px-3 py-2">진행상태</th>
                <th className="text-right font-semibold px-3 py-2">문서</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E9F0]">
              {pagedOrders.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-3 py-8 text-center text-slate-500">
                    조회된 발주 요청서가 없습니다.
                  </td>
                </tr>
              ) : (
                pagedOrders.map((po) => (
                  <tr
                    key={po.id}
                    onClick={() => abdService.getPurchaseOrder(po.id).then(r => setActiveDoc({mode:'view',order:r.data})).catch(e=>onNotify('error',e.message))}
                    className="hover:bg-[#F8FAFC] cursor-pointer"
                  >
                    <td className="px-3 py-2 font-mono font-semibold text-[#1B365D] whitespace-nowrap">
                      {po.poNo}
                    </td>
                    <td className="px-3 py-2 text-slate-600 whitespace-nowrap">{po.team}</td>
                    <td className="px-3 py-2 font-medium text-slate-900 whitespace-nowrap">
                      {po.supplierName}
                    </td>
                    <td className="px-3 py-2 text-slate-700">
                      {po.lines[0]?.itemName}
                      {po.lines.length > 1 && (
                        <span className="text-slate-500"> 외 {po.lines.length - 1}건</span>
                      )}
                    </td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                      {po.totalAmount.toLocaleString()}원
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap text-slate-600">
                      {po.requesterName} · <span className="font-mono">{po.requestDate}</span>
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap">
                      <ApprovalStatusBadge status={po.status} purchase />
                    </td>
                    <td className="px-3 py-2 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          abdService.getPurchaseOrder(po.id).then(r => setActiveDoc({mode:'view',order:r.data})).catch(e=>onNotify('error',e.message));
                        }}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-[2px] border border-[#CBD5E1] text-slate-700 hover:bg-[#F3F5F8] text-[11px] font-medium"
                      >
                        <Eye className="w-3 h-3" />
                        <span>발주서</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <Pagination
          currentPage={page}
          totalItems={filteredOrders.length}
          pageSize={pageSize}
          onPageChange={setPage} onPageSizeChange={setPageSize}
        />
      </div>
    </div>
  );
};
