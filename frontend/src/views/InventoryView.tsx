import { inventoryService } from '../services/inventoryService';
import React, { useEffect, useMemo, useState } from 'react';
import { QrCode, Search } from 'lucide-react';
import {
  BarcodeGraphic,
  BarcodeQrModal,
  QrMatrixGraphic,
} from '../components/common/BarcodeQrModal';
import { Modal } from '../components/common/Modal';
import { Pagination } from '../components/common/Pagination';
import { LotStatusBadge, StatusBadge } from '../components/common/StatusBadge';
import {
  BusinessTeam,
  InventoryLot,
  Item,
  ItemStockSummary,
  RolePermissionPolicy,
  User,
} from '../types/erp';

interface InventoryViewProps {
  user: User;
  policy: RolePermissionPolicy;
  onNotify: (type: 'success' | 'error', text: string) => void;
  onDataChanged: () => void;
}

const TEAMS: BusinessTeam[] = ['생활용품사업팀', '화장품사업팀', '건강식품사업팀'];

export const InventoryView: React.FC<InventoryViewProps> = ({
  user,
  policy,
  onNotify,
  onDataChanged,
}) => {
  const [tab, setTab] = useState<'byItem' | 'byLot' | 'scanner' | 'stocktake'>('byItem');
  const [items, setItems] = useState<Item[]>([]);
  const [lots, setLots] = useState<InventoryLot[]>([]);
  const [search, setSearch] = useState('');
  const [teamFilter, setTeamFilter] = useState<'ALL' | BusinessTeam>('ALL');
  const [alertOnly, setAlertOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize,setPageSize]=useState(10);

  const [qrPayload, setQrPayload] = useState<{
    title: string;
    codeValue: string;
    sku: string;
    itemName: string;
    lotNo?: string;
    extraMeta?: string;
  } | null>(null);

  const [scanInput, setScanInput] = useState('');

  const [adjustLot, setAdjustLot] = useState<InventoryLot | null>(null);
  const [actualQty, setActualQty] = useState<number>(0);
  const [adjustReason, setAdjustReason] = useState('');

  const loadData = async () => {
    const [itemRes, lotRes] = await Promise.all([
      inventoryService.getItems(),
      inventoryService.getLots(),
    ]);
    setItems(itemRes.data);
    setLots(lotRes.data);
  };

  useEffect(() => {
    loadData().catch(e=>onNotify('error',e.message));
  }, []);

  useEffect(() => {
    setPage(1);
  }, [tab, search, teamFilter, alertOnly]);

  const itemSummaries = useMemo<ItemStockSummary[]>(() => {
    const q = search.trim().toLowerCase();
    return items
      .filter((item) => {
        if (teamFilter !== 'ALL' && item.team !== teamFilter) return false;
        return true;
      })
      .map((item) => {
        const itemLots = lots.filter((l) => l.itemId === item.id && l.quantity > 0);
        const totalQty = itemLots.reduce((sum, l) => sum + l.quantity, 0);
        const expiries = itemLots
          .map((l) => l.expiryDate)
          .filter((d): d is string => Boolean(d))
          .sort();
        return {
          item,
          totalQty,
          lotCount: itemLots.length,
          totalValue: totalQty * item.unitPrice,
          isBelowSafety: totalQty < item.safetyStock,
          nearestExpiry: expiries[0] || null,
        };
      })
      .filter((s) => {
        if (alertOnly && !s.isBelowSafety) return false;
        if (!q) return true;
        return (
          s.item.sku.toLowerCase().includes(q) ||
          s.item.name.toLowerCase().includes(q) ||
          s.item.barcode.includes(q)
        );
      });
  }, [items, lots, search, teamFilter, alertOnly, policy.teamScopedOnly, user.department]);

  const filteredLots = useMemo(() => {
    const q = search.trim().toLowerCase();
    return lots.filter((l) => {
      if (teamFilter !== 'ALL' && l.team !== teamFilter) return false;
      if (alertOnly && l.status !== 'EXPIRING_SOON' && l.status !== 'EXPIRED') return false;
      if (!q) return true;
      return (
        l.lotNo.toLowerCase().includes(q) ||
        l.sku.toLowerCase().includes(q) ||
        l.itemName.toLowerCase().includes(q) ||
        l.warehouseZone.toLowerCase().includes(q)
      );
    });
  }, [lots, search, teamFilter, alertOnly, policy.teamScopedOnly, user.department]);

  const pagedSummaries = itemSummaries.slice((page - 1) * pageSize, page * pageSize);
  const pagedLots = filteredLots.slice((page - 1) * pageSize, page * pageSize);

  const scanResult = useMemo(() => {
    const q = scanInput.trim().toLowerCase();
    if (!q) return null;
    const matchedLot = lots.find((l) => l.lotNo.toLowerCase() === q);
    if (matchedLot) {
      const item = items.find((i) => i.id === matchedLot.itemId);
      return { type: 'LOT' as const, lot: matchedLot, item };
    }
    const matchedItem = items.find(
      (i) => i.barcode.toLowerCase() === q || i.sku.toLowerCase() === q
    );
    if (matchedItem) {
      const itemLots = lots.filter((l) => l.itemId === matchedItem.id && l.quantity > 0);
      return { type: 'ITEM' as const, item: matchedItem, lots: itemLots };
    }
    return null;
  }, [scanInput, lots, items]);

  const openAdjustModal = (lot: InventoryLot) => {
    setAdjustLot(lot);
    setActualQty(lot.quantity);
    setAdjustReason('');
  };

  const handleConfirmAdjustment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustLot) return;
    try {
      const res = await inventoryService.adjust(adjustLot, actualQty, adjustReason);
      onNotify('success', res.message || '재고 조정이 완료되었습니다.');
      setAdjustLot(null);
      await loadData();
      onDataChanged();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : '재고 보정에 실패했습니다.');
    }
  };

  return (
    <div className="space-y-3.5">
      {/* Underline Tabs */}
      <div className="flex items-center gap-1 border-b border-[#D5DBE3] overflow-x-auto">
        <button
          type="button"
          onClick={() => setTab('byItem')}
          className={`px-3 py-2 text-xs font-medium border-b-2 -mb-px whitespace-nowrap ${
            tab === 'byItem'
              ? 'border-[#1B365D] text-[#1B365D] font-semibold'
              : 'border-transparent text-slate-600 hover:text-slate-900'
          }`}
        >
          품목별 재고
        </button>
        <button
          type="button"
          onClick={() => setTab('byLot')}
          className={`px-3 py-2 text-xs font-medium border-b-2 -mb-px whitespace-nowrap ${
            tab === 'byLot'
              ? 'border-[#1B365D] text-[#1B365D] font-semibold'
              : 'border-transparent text-slate-600 hover:text-slate-900'
          }`}
        >
          LOT별 재고
        </button>
        <button
          type="button"
          onClick={() => setTab('scanner')}
          className={`px-3 py-2 text-xs font-medium border-b-2 -mb-px whitespace-nowrap ${
            tab === 'scanner'
              ? 'border-[#1B365D] text-[#1B365D] font-semibold'
              : 'border-transparent text-slate-600 hover:text-slate-900'
          }`}
        >
          QR·바코드 조회
        </button>
        <button
          type="button"
          onClick={() => setTab('stocktake')}
          className={`px-3 py-2 text-xs font-medium border-b-2 -mb-px whitespace-nowrap ${
            tab === 'stocktake'
              ? 'border-[#1B365D] text-[#1B365D] font-semibold'
              : 'border-transparent text-slate-600 hover:text-slate-900'
          }`}
        >
          재고 실사·수량 보정
        </button>
      </div>

      {/* TAB 1: By Item */}
      {tab === 'byItem' && (
        <div className="bg-white border border-[#D5DBE3] rounded-[3px] overflow-hidden">
          <div className="px-3 py-2.5 bg-[#FAFBFD] border-b border-[#D5DBE3] flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <div className="relative flex-1 max-w-md">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="SKU, 품목명, 바코드 검색"
                className="w-full pl-8 pr-2.5 py-1.5 text-xs border border-[#CBD5E1] rounded-[3px] bg-white focus:outline-none focus:border-[#1B365D]"
              />
            </div>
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
            <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 px-1.5 whitespace-nowrap">
              <input
                type="checkbox"
                checked={alertOnly}
                onChange={(e) => setAlertOnly(e.target.checked)}
                className="rounded-[2px] border-[#CBD5E1]"
              />
              <span>안전재고 부족만</span>
            </label>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-[#F4F6F9] border-b border-[#CBD5E1] text-[11px] text-slate-600">
                <tr>
                  <th className="text-left font-semibold px-3 py-2">SKU</th>
                  <th className="text-left font-semibold px-3 py-2">품목명</th>
                  <th className="text-left font-semibold px-3 py-2">사업팀</th>
                  <th className="text-right font-semibold px-3 py-2">보유 LOT</th>
                  <th className="text-right font-semibold px-3 py-2">현재고</th>
                  <th className="text-right font-semibold px-3 py-2">안전재고</th>
                  <th className="text-right font-semibold px-3 py-2">재고 평가액</th>
                  <th className="text-left font-semibold px-3 py-2">최단 만료일</th>
                  <th className="text-left font-semibold px-3 py-2">상태</th>
                  <th className="text-right font-semibold px-3 py-2">라벨</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E9F0]">
                {pagedSummaries.map((s) => (
                  <tr key={s.item.id} className="hover:bg-[#F8FAFC]">
                    <td className="px-3 py-2 font-mono font-semibold text-[#1B365D] whitespace-nowrap">
                      {s.item.sku}
                    </td>
                    <td className="px-3 py-2 font-medium text-slate-900 whitespace-nowrap">
                      {s.item.name}
                    </td>
                    <td className="px-3 py-2 text-slate-600 whitespace-nowrap">{s.item.team}</td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-600">
                      {s.lotCount}건
                    </td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums font-bold text-slate-900">
                      {s.totalQty} {s.item.unit}
                    </td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-600">
                      {s.item.safetyStock} {s.item.unit}
                      {policy.canAdjustInventory && s.item.team===user.department && <button type="button" className="ml-2 underline" onClick={async()=>{const value=window.prompt('새 안전재고 수량',String(s.item.safetyStock));if(value===null)return;const n=Number(value);if(!value.trim()||!Number.isSafeInteger(n)||n<0||n>2147483647){onNotify('error','0 이상의 정수를 입력하세요.');return;}try{const r=await inventoryService.safetyStock(s.item.id,n);onNotify('success',r.message);await loadData();onDataChanged();}catch(e){onNotify('error',e instanceof Error?e.message:'변경 실패');}}}>변경</button>}
                    </td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-800">
                      {s.totalValue.toLocaleString()}원
                    </td>
                    <td className="px-3 py-2 font-mono tabular-nums text-slate-600">
                      {s.nearestExpiry || '-'}
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap">
                      <StatusBadge
                        label={s.isBelowSafety ? '안전재고 부족' : '적정재고'}
                        variant={s.isBelowSafety ? 'red' : 'green'}
                      />
                    </td>
                    <td className="px-3 py-2 text-right">
                      <button
                        type="button"
                        onClick={() =>
                          setQrPayload({
                            title: '품목 QR 및 바코드 라벨',
                            codeValue: s.item.barcode,
                            sku: s.item.sku,
                            itemName: s.item.name,
                            extraMeta: `현재고 ${s.totalQty}${s.item.unit}`,
                          })
                        }
                        className="p-1 rounded-[2px] border border-[#CBD5E1] text-slate-600 hover:bg-[#F3F5F8]"
                      >
                        <QrCode className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination
            currentPage={page}
            totalItems={itemSummaries.length}
            pageSize={pageSize}
            onPageChange={setPage} onPageSizeChange={setPageSize}
          />
        </div>
      )}

      {/* TAB 2 & TAB 4: By LOT or Stocktake */}
      {(tab === 'byLot' || tab === 'stocktake') && (
        <div className="bg-white border border-[#D5DBE3] rounded-[3px] overflow-hidden">
          <div className="px-3 py-2.5 bg-[#FAFBFD] border-b border-[#D5DBE3] flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <div className="relative flex-1 max-w-md">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="LOT 번호, SKU, 품목명, 적치구역 검색"
                className="w-full pl-8 pr-2.5 py-1.5 text-xs border border-[#CBD5E1] rounded-[3px] bg-white focus:outline-none focus:border-[#1B365D]"
              />
            </div>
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
            <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 px-1.5 whitespace-nowrap">
              <input
                type="checkbox"
                checked={alertOnly}
                onChange={(e) => setAlertOnly(e.target.checked)}
                className="rounded-[2px] border-[#CBD5E1]"
              />
              <span>유효기간 임박만</span>
            </label>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-[#F4F6F9] border-b border-[#CBD5E1] text-[11px] text-slate-600">
                <tr>
                  <th className="text-left font-semibold px-3 py-2">LOT 번호</th>
                  <th className="text-left font-semibold px-3 py-2">SKU</th>
                  <th className="text-left font-semibold px-3 py-2">품목명</th>
                  <th className="text-left font-semibold px-3 py-2">적치구역</th>
                  <th className="text-right font-semibold px-3 py-2">전산 수량</th>
                  <th className="text-left font-semibold px-3 py-2">제조일</th>
                  <th className="text-left font-semibold px-3 py-2">유효기간 (잔여)</th>
                  <th className="text-left font-semibold px-3 py-2">LOT 상태</th>
                  <th className="text-right font-semibold px-3 py-2">
                    {tab === 'stocktake' ? '재고 조정' : '라벨'}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E9F0]">
                {pagedLots.map((lot) => {
                  const today = new Intl.DateTimeFormat('sv-SE', {timeZone:'Asia/Seoul', year:'numeric', month:'2-digit', day:'2-digit'}).format(new Date());
                  const delta = lot.expiryDate ? (Date.parse(lot.expiryDate)-Date.parse(today))/86400000 : NaN;
                  const days = Number.isFinite(delta) ? Math.round(delta) : null;
                  return (
                    <tr key={lot.id} className="hover:bg-[#F8FAFC]">
                      <td className="px-3 py-2 font-mono font-semibold text-[#1B365D] whitespace-nowrap">
                        {lot.lotNo}
                      </td>
                      <td className="px-3 py-2 font-mono text-slate-600 whitespace-nowrap">
                        {lot.sku}
                      </td>
                      <td className="px-3 py-2 font-medium text-slate-900">{lot.itemName}</td>
                      <td className="px-3 py-2 font-mono text-slate-700 whitespace-nowrap">
                        {lot.warehouseZone}
                      </td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums font-bold text-slate-900 whitespace-nowrap">
                        {lot.quantity} {lot.unit}
                      </td>
                      <td className="px-3 py-2 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                        {lot.manufacturedDate}
                      </td>
                      <td className="px-3 py-2 font-mono tabular-nums text-slate-700 whitespace-nowrap">
                        {lot.expiryDate ? (
                          <span>
                            {lot.expiryDate}{' '}
                            {days !== null && (
                              <span
                                className={
                                  lot.status === 'EXPIRING_SOON' ? 'text-[#92400E] font-semibold' : 'text-slate-400'
                                }
                              >
                                ({days >= 0 ? `D-${days}` : '만료'})
                              </span>
                            )}
                          </span>
                        ) : (
                          '-'
                        )}
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap">
                        <LotStatusBadge status={lot.status} />
                      </td>
                      <td className="px-3 py-2 text-right whitespace-nowrap">
                        {tab === 'stocktake' ? (
                          policy.canAdjustInventory && lot.team === user.department ? (
                            <button
                              type="button"
                              onClick={() => openAdjustModal(lot)}
                              className="px-2.5 py-1 rounded-[2px] bg-[#1B365D] text-white hover:bg-[#142947] text-[11px] font-medium"
                            >
                              재고 조정
                            </button>
                          ) : (
                            <span className="text-slate-400">권한 없음</span>
                          )
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              setQrPayload({
                                title: 'LOT QR 및 바코드 라벨',
                                codeValue: lot.lotNo,
                                sku: lot.sku,
                                itemName: lot.itemName,
                                lotNo: lot.lotNo,
                                extraMeta: `적치 ${lot.warehouseZone} · 재고 ${lot.quantity}${lot.unit}`,
                              })
                            }
                            className="p-1 rounded-[2px] border border-[#CBD5E1] text-slate-600 hover:bg-[#F3F5F8]"
                          >
                            <QrCode className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <Pagination
            currentPage={page}
            totalItems={filteredLots.length}
            pageSize={pageSize}
            onPageChange={setPage} onPageSizeChange={setPageSize}
          />
        </div>
      )}

      {/* TAB 3: QR / Barcode Scanner Simulator */}
      {tab === 'scanner' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="bg-white border border-[#D5DBE3] rounded-[3px] p-4 space-y-3.5">
            <div className="pb-2.5 border-b border-[#E5E9F0]">
              <h3 className="text-xs font-bold text-slate-900">바코드 · QR 스캔 조회</h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                LOT 번호, SKU, EAN-13 바코드 입력 또는 아래 샘플 코드를 선택하십시오.
              </p>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">스캔 코드</label>
              <input
                type="text"
                value={scanInput}
                onChange={(e) => setScanInput(e.target.value)}
                placeholder="LOT 번호 또는 품목 코드"
                className="w-full px-2.5 py-1.5 text-xs border border-[#CBD5E1] rounded-[3px] font-mono focus:outline-none focus:border-[#1B365D]"
              />
            </div>

            <div>
              <div className="text-[11px] font-medium text-slate-500 mb-1.5">등록된 코드 선택</div>
              <div className="flex flex-wrap gap-1.5">
                {[...new Set([...lots.slice(0,2).map(l=>l.lotNo),...items.slice(0,2).map(i=>i.sku)])].map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setScanInput(code)}
                    className={`px-2 py-1 text-[11px] font-mono rounded-[2px] border ${
                      scanInput === code
                        ? 'bg-[#1B365D] text-white border-[#1B365D]'
                        : 'bg-[#F8FAFC] text-slate-700 border-[#CBD5E1] hover:bg-[#F3F5F8]'
                    }`}
                  >
                    {code}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="lg:col-span-2 bg-white border border-[#D5DBE3] rounded-[3px] p-4">
            {!scanResult ? (
              <div className="py-10 text-center text-xs text-slate-500">
                일치하는 품목 또는 LOT가 없습니다. ({scanInput || '미입력'})
              </div>
            ) : scanResult.type === 'LOT' ? (
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-4 border-b border-[#E5E9F0] pb-3">
                  <div>
                    <div className="text-[11px] font-mono text-[#1B365D] font-semibold">
                      LOT · {scanResult.lot.lotNo}
                    </div>
                    <h4 className="text-sm font-bold text-slate-900 mt-0.5">
                      {scanResult.lot.itemName}
                    </h4>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {scanResult.lot.sku} · {scanResult.lot.team} · 적치구역{' '}
                      <span className="font-mono font-semibold text-slate-800">
                        {scanResult.lot.warehouseZone}
                      </span>
                    </div>
                  </div>
                  <LotStatusBadge status={scanResult.lot.status} />
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 border border-[#D5DBE3] rounded-[3px] divide-y sm:divide-y-0 sm:divide-x divide-[#D5DBE3] text-xs">
                  <div className="p-2.5">
                    <div className="text-[11px] text-slate-500">현재 재고</div>
                    <div className="font-mono font-bold text-sm text-slate-900 mt-0.5 tabular-nums">
                      {scanResult.lot.quantity} {scanResult.lot.unit}
                    </div>
                  </div>
                  <div className="p-2.5">
                    <div className="text-[11px] text-slate-500">입고일</div>
                    <div className="font-mono font-medium text-slate-800 mt-0.5">
                      {scanResult.lot.inboundDate}
                    </div>
                  </div>
                  <div className="p-2.5">
                    <div className="text-[11px] text-slate-500">제조일</div>
                    <div className="font-mono font-medium text-slate-800 mt-0.5">
                      {scanResult.lot.manufacturedDate}
                    </div>
                  </div>
                  <div className="p-2.5">
                    <div className="text-[11px] text-slate-500">유효기간</div>
                    <div className="font-mono font-medium text-slate-800 mt-0.5">
                      {scanResult.lot.expiryDate || '-'}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                  <div className="text-center p-3 border border-[#D5DBE3] rounded-[3px]">
                    <QrMatrixGraphic value={scanResult.lot.lotNo} size={116} />
                  </div>
                  <div className="text-center p-3 border border-[#D5DBE3] rounded-[3px]">
                    <BarcodeGraphic value={scanResult.lot.lotNo} height={56} />
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="border-b border-[#E5E9F0] pb-3">
                  <div className="text-[11px] font-mono text-[#1B365D] font-semibold">
                    품목 마스터 · {scanResult.item.sku}
                  </div>
                  <h4 className="text-sm font-bold text-slate-900 mt-0.5">
                    {scanResult.item.name}
                  </h4>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    {scanResult.item.team} · 바코드 {scanResult.item.barcode} · 안전재고{' '}
                    {scanResult.item.safetyStock}
                    {scanResult.item.unit}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                  <div className="text-center p-3 border border-[#D5DBE3] rounded-[3px]">
                    <QrMatrixGraphic value={scanResult.item.barcode} size={112} />
                  </div>
                  <div className="text-center p-3 border border-[#D5DBE3] rounded-[3px]">
                    <BarcodeGraphic value={scanResult.item.barcode} height={54} />
                  </div>
                </div>

                <div className="border border-[#D5DBE3] rounded-[3px] overflow-hidden text-xs">
                  <div className="px-3 py-1.5 bg-[#F4F6F9] border-b border-[#CBD5E1] text-[11px] font-semibold text-slate-700">
                    보유 LOT 목록 ({scanResult.lots.length}건)
                  </div>
                  <div className="divide-y divide-[#E5E9F0]">
                    {scanResult.lots.map((l) => (
                      <div key={l.id} className="px-3 py-2 flex items-center justify-between">
                        <span className="font-mono text-[#1B365D]">{l.lotNo}</span>
                        <span className="font-mono text-slate-600">{l.warehouseZone}</span>
                        <span className="font-mono font-semibold text-slate-900 tabular-nums">
                          {l.quantity} {l.unit}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Stocktake Adjustment Modal */}
      {adjustLot && (
        <Modal
          isOpen={Boolean(adjustLot)}
          onClose={() => setAdjustLot(null)}
          title={`재고 실사 및 수량 보정 — ${adjustLot.lotNo}`}
          subtitle={`${adjustLot.itemName} (${adjustLot.sku}) · 적치구역 ${adjustLot.warehouseZone}`}
          maxWidthClass="max-w-lg"
          footer={
            <>
              <button
                type="button"
                onClick={() => setAdjustLot(null)}
                className="px-3 py-1.5 text-xs font-medium border border-[#CBD5E1] rounded-[3px] bg-white text-slate-700 hover:bg-[#F3F5F8]"
              >
                취소
              </button>
              <button
                type="submit"
                form="stocktake-form"
                className="px-3.5 py-1.5 text-xs font-medium rounded-[3px] bg-[#1B365D] text-white hover:bg-[#142947]"
              >
                보정 확정
              </button>
            </>
          }
        >
          <form id="stocktake-form" onSubmit={handleConfirmAdjustment} className="space-y-3.5 text-xs">
            <div className="grid grid-cols-3 border border-[#D5DBE3] rounded-[3px] divide-x divide-[#D5DBE3] bg-[#F8FAFC]">
              <div className="p-2.5">
                <div className="text-[11px] text-slate-500">전산 재고</div>
                <div className="mt-0.5 font-mono font-bold text-sm text-slate-900 tabular-nums">
                  {adjustLot.quantity} {adjustLot.unit}
                </div>
              </div>
              <div className="p-2.5">
                <div className="text-[11px] text-slate-500">실사 수량</div>
                <div className="mt-0.5 font-mono font-bold text-sm text-[#1B365D] tabular-nums">
                  {actualQty} {adjustLot.unit}
                </div>
              </div>
              <div className="p-2.5">
                <div className="text-[11px] text-slate-500">차이(보정량)</div>
                <div
                  className={`mt-0.5 font-mono font-bold text-sm tabular-nums ${
                    actualQty - adjustLot.quantity < 0
                      ? 'text-[#991B1B]'
                      : actualQty - adjustLot.quantity > 0
                      ? 'text-[#166534]'
                      : 'text-slate-500'
                  }`}
                >
                  {actualQty - adjustLot.quantity > 0
                    ? `+${actualQty - adjustLot.quantity}`
                    : actualQty - adjustLot.quantity}{' '}
                  {adjustLot.unit}
                </div>
              </div>
            </div>

            <div>
              <label className="block font-medium text-slate-700 mb-1">실제 실사 수량</label>
              <input
                type="number"
                min={0}
                required
                value={actualQty}
                onChange={(e) => setActualQty(Number(e.target.value))}
                className="w-full px-2.5 py-1.5 border border-[#CBD5E1] rounded-[3px] font-mono"
              />
            </div>

            <div>
              <label className="block font-medium text-slate-700 mb-1">수량 보정 사유 (필수)</label>
              <textarea
                rows={2}
                required
                value={adjustReason}
                onChange={(e) => setAdjustReason(e.target.value)}
                placeholder="예: 11월 정기 재고 실사 결과 파손분 3개 폐기 반영"
                className="w-full px-2.5 py-1.5 border border-[#CBD5E1] rounded-[3px]"
              />
            </div>
          </form>
        </Modal>
      )}

      {qrPayload && (
        <BarcodeQrModal
          isOpen={Boolean(qrPayload)}
          onClose={() => setQrPayload(null)}
          title={qrPayload.title}
          codeValue={qrPayload.codeValue}
          sku={qrPayload.sku}
          itemName={qrPayload.itemName}
          lotNo={qrPayload.lotNo}
          extraMeta={qrPayload.extraMeta}
        />
      )}
    </div>
  );
};
