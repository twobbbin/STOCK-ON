import React, { useEffect, useMemo, useState } from 'react';
import { QrCode, Search } from 'lucide-react';
import { BarcodeQrModal } from '../components/common/BarcodeQrModal';
import { Modal } from '../components/common/Modal';
import { Pagination } from '../components/common/Pagination';
import { ApprovalStatusBadge } from '../components/common/StatusBadge';
import { erpService } from '../services/erpService';
import {
  InboundRecord,
  Item,
  PurchaseOrder,
  RolePermissionPolicy,
  User,
} from '../types/erp';

interface InboundViewProps {
  user: User;
  policy: RolePermissionPolicy;
  onNotify: (type: 'success' | 'error', text: string) => void;
  onDataChanged: () => void;
}

interface InboundLineForm {
  prItemId: number | string;
  itemId: string;
  sku: string;
  itemName: string;
  unit: string;
  orderedQty: number;
  receiveQty: number;
  lotNumber: string;
  manufactureDate: string;
  expirationDate: string;
  manageExpiry: boolean;
}

export const InboundView: React.FC<InboundViewProps> = ({
  user,
  policy,
  onNotify,
  onDataChanged,
}) => {
  const [orders, setOrders] = useState<PurchaseOrder[]>([]);
  const [records, setRecords] = useState<InboundRecord[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [search, setSearch] = useState('');
  const [note, setNote] = useState('');
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const [selectedPo, setSelectedPo] = useState<PurchaseOrder | null>(null);
  const [lineForms, setLineForms] = useState<InboundLineForm[]>([]);
  const [qrRecord, setQrRecord] = useState<InboundRecord | null>(null);

  const loadData = async () => {
    const [poRes, inbRes, itemRes] = await Promise.all([
      erpService.getPurchaseOrders(),
      erpService.getInboundRecords(),
      erpService.getItems(),
    ]);
    setOrders(poRes.data);
    setRecords(inbRes.data);
    setItems(itemRes.data);
  };

  useEffect(() => {
    loadData();
  }, []);

  // 백엔드 정책: 승인(APPROVED) 상태 발주 전량 입고 대상
  const readyOrders = useMemo(() => {
    return orders.filter((po) => {
      if (po.status !== 'APPROVED') return false;
      if (policy.teamScopedOnly && user.department !== '전사운영팀' && po.team !== user.department) {
        return false;
      }
      return true;
    });
  }, [orders, policy.teamScopedOnly, user.department]);

  const filteredRecords = useMemo(() => {
    const q = search.trim().toLowerCase();
    return records.filter((r) => {
      if (policy.teamScopedOnly && user.department !== '전사운영팀' && r.team !== user.department) {
        return false;
      }
      if (!q) return true;
      return (
        r.inboundNo.toLowerCase().includes(q) ||
        r.poNo.toLowerCase().includes(q) ||
        r.lotNo.toLowerCase().includes(q) ||
        r.itemName.toLowerCase().includes(q) ||
        r.sku.toLowerCase().includes(q)
      );
    });
  }, [records, search, policy.teamScopedOnly, user.department]);

  const pagedRecords = filteredRecords.slice((page - 1) * pageSize, page * pageSize);

  const openInboundModal = (po: PurchaseOrder) => {
    const forms: InboundLineForm[] = po.lines.map((l, index) => {
      const item = items.find((i) => i.id === l.itemId);
      const cleanSku = l.sku.replace('-', '');
      const rawPrItemId = (l as unknown as { prItemId?: number | string; id?: number | string })
        .prItemId ?? (l as unknown as { id?: number | string }).id ?? index + 1;

      return {
        prItemId: rawPrItemId,
        itemId: l.itemId,
        sku: l.sku,
        itemName: l.itemName,
        unit: l.unit,
        orderedQty: l.orderedQty,
        receiveQty: l.orderedQty, // 전량 입고 기본값
        lotNumber: `LOT-${cleanSku}-2612${String.fromCharCode(65 + (index % 5))}`,
        manufactureDate: '2026-11-20',
        expirationDate: item?.manageExpiry ? '2028-11-19' : '',
        manageExpiry: Boolean(item?.manageExpiry),
      };
    });

    setNote('');
    setLineForms(forms);
    setSelectedPo(po);
  };

  const handleSubmitInbound = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPo) return;

    // 품목별 총 입고 수량이 발주 수량과 일치하는지 검증 (전량 입고)
    const totalsByItem = new Map<string, number>();
    const orderedByItem = new Map<string, number>();

    for (const f of lineForms) {
      if (!f.lotNumber.trim()) {
        onNotify('error', `${f.itemName}의 LOT 번호를 입력해 주세요.`);
        return;
      }
      if (!Number.isFinite(f.receiveQty) || f.receiveQty <= 0) {
        onNotify('error', `${f.itemName}의 입고 수량은 1 이상이어야 합니다.`);
        return;
      }
      if (f.manageExpiry && !f.expirationDate) {
        onNotify('error', `${f.itemName}은(는) 유통기한 입력이 필요합니다.`);
        return;
      }
      totalsByItem.set(f.itemId, (totalsByItem.get(f.itemId) || 0) + f.receiveQty);
      orderedByItem.set(f.itemId, f.orderedQty);
    }

    for (const [itemId, orderedQty] of orderedByItem.entries()) {
      const receivedQty = totalsByItem.get(itemId) || 0;
      if (receivedQty !== orderedQty) {
        const target = lineForms.find((f) => f.itemId === itemId);
        onNotify(
          'error',
          `${target?.itemName || '품목'}은 전량 입고만 가능합니다. (발주: ${orderedQty}, 입력 합계: ${receivedQty})`
        );
        return;
      }
    }

    try {
      const res = await erpService.processInbound(
        {
          purchaseId: selectedPo.id,
          receiverId: user.id,
          note: note.trim() || null,
          items: lineForms.map((f) => ({
            prItemId: f.prItemId,
            itemId: f.itemId,
            lotNumber: f.lotNumber.trim(),
            manufactureDate: f.manufactureDate || null,
            expirationDate: f.manageExpiry && f.expirationDate ? f.expirationDate : null,
            receivedQty: f.receiveQty,
          })),
        },
        user
      );
      onNotify('success', res.message || '전량 입고 및 LOT 등록이 완료되었습니다.');
      setSelectedPo(null);
      await loadData();
      onDataChanged();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : '입고 처리에 실패했습니다.');
    }
  };

  return (
    <div className="space-y-4">
      <div className="pb-3 border-b border-[#D5DBE3]">
        <h2 className="text-sm font-bold text-slate-900">입고 및 LOT 등록 관리</h2>
        <p className="text-[11px] text-slate-500 mt-0.5">
          최종 승인된 발주서를 기준으로 전량 입고 처리 및 LOT·유효기간을 등록합니다.
        </p>
      </div>

      {/* Approved POs Ready for Inbound */}
      <div className="bg-white border border-[#D5DBE3] rounded-[3px] overflow-hidden">
        <div className="px-3.5 py-2.5 bg-[#FAFBFD] border-b border-[#D5DBE3]">
          <h3 className="text-xs font-bold text-slate-900">
            입고 대기 승인 발주서 ({readyOrders.length}건)
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-[#F4F6F9] border-b border-[#CBD5E1] text-[11px] text-slate-600">
              <tr>
                <th className="text-left font-semibold px-3 py-2">발주번호</th>
                <th className="text-left font-semibold px-3 py-2">사업팀</th>
                <th className="text-left font-semibold px-3 py-2">거래처</th>
                <th className="text-left font-semibold px-3 py-2">발주 품목 / 발주수량</th>
                <th className="text-left font-semibold px-3 py-2">입고예정일</th>
                <th className="text-left font-semibold px-3 py-2">상태</th>
                <th className="text-right font-semibold px-3 py-2">처리</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E9F0]">
              {readyOrders.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-3 py-6 text-center text-slate-500">
                    현재 입고 대기 중인 승인 발주서가 없습니다.
                  </td>
                </tr>
              ) : (
                readyOrders.map((po) => (
                  <tr key={po.id} className="hover:bg-[#F8FAFC]">
                    <td className="px-3 py-2 font-mono font-semibold text-[#1B365D] whitespace-nowrap">
                      {po.poNo}
                    </td>
                    <td className="px-3 py-2 text-slate-600 whitespace-nowrap">{po.team}</td>
                    <td className="px-3 py-2 font-medium text-slate-900 whitespace-nowrap">
                      {po.supplierName}
                    </td>
                    <td className="px-3 py-2 text-slate-700">
                      {po.lines
                        .map((l) => `${l.itemName} (${l.orderedQty}${l.unit} 전량)`)
                        .join(', ')}
                    </td>
                    <td className="px-3 py-2 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                      {po.expectedDate}
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap">
                      <ApprovalStatusBadge status={po.status} />
                    </td>
                    <td className="px-3 py-2 text-right whitespace-nowrap">
                      {policy.canProcessInbound ? (
                        <button
                          type="button"
                          onClick={() => openInboundModal(po)}
                          className="px-2.5 py-1 rounded-[2px] bg-[#1B365D] text-white hover:bg-[#142947] text-[11px] font-medium"
                        >
                          전량 입고 등록
                        </button>
                      ) : (
                        <span className="text-slate-400">권한 없음</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Inbound History Table */}
      <div className="bg-white border border-[#D5DBE3] rounded-[3px] overflow-hidden">
        <div className="px-3.5 py-2.5 bg-[#FAFBFD] border-b border-[#D5DBE3] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h3 className="text-xs font-bold text-slate-900">입고 및 LOT 등록 완료 내역</h3>
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="입고번호, 발주번호, LOT, 품목 검색"
              className="w-full pl-8 pr-2.5 py-1 text-xs border border-[#CBD5E1] rounded-[3px] bg-white focus:outline-none focus:border-[#1B365D]"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-[#F4F6F9] border-b border-[#CBD5E1] text-[11px] text-slate-600">
              <tr>
                <th className="text-left font-semibold px-3 py-2">입고번호</th>
                <th className="text-left font-semibold px-3 py-2">발주번호</th>
                <th className="text-left font-semibold px-3 py-2">SKU</th>
                <th className="text-left font-semibold px-3 py-2">품목명</th>
                <th className="text-left font-semibold px-3 py-2">LOT 번호</th>
                <th className="text-right font-semibold px-3 py-2">입고수량</th>
                <th className="text-left font-semibold px-3 py-2">적치구역</th>
                <th className="text-left font-semibold px-3 py-2">유효기간</th>
                <th className="text-left font-semibold px-3 py-2">담당자 · 일시</th>
                <th className="text-right font-semibold px-3 py-2">라벨</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E9F0]">
              {pagedRecords.map((rec) => (
                <tr key={rec.id} className="hover:bg-[#F8FAFC]">
                  <td className="px-3 py-2 font-mono font-semibold text-slate-900 whitespace-nowrap">
                    {rec.inboundNo}
                  </td>
                  <td className="px-3 py-2 font-mono text-[#1B365D] whitespace-nowrap">
                    {rec.poNo}
                  </td>
                  <td className="px-3 py-2 font-mono text-slate-600 whitespace-nowrap">{rec.sku}</td>
                  <td className="px-3 py-2 font-medium text-slate-900">{rec.itemName}</td>
                  <td className="px-3 py-2 font-mono font-medium text-slate-800 whitespace-nowrap">
                    {rec.lotNo}
                  </td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums font-semibold text-[#1B365D] whitespace-nowrap">
                    +{rec.receivedQty} {rec.unit}
                  </td>
                  <td className="px-3 py-2 font-mono text-slate-700 whitespace-nowrap">
                    {rec.warehouseZone}
                  </td>
                  <td className="px-3 py-2 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                    {rec.expiryDate || '-'}
                  </td>
                  <td className="px-3 py-2 text-slate-600 whitespace-nowrap">
                    {rec.receiverName} · <span className="font-mono">{rec.receivedAt}</span>
                  </td>
                  <td className="px-3 py-2 text-right">
                    <button
                      type="button"
                      onClick={() => setQrRecord(rec)}
                      className="p-1 rounded-[2px] border border-[#CBD5E1] text-slate-600 hover:bg-[#F3F5F8]"
                      title="LOT 바코드/QR 보기"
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
          totalItems={filteredRecords.length}
          pageSize={pageSize}
          onPageChange={setPage}
        />
      </div>

      {/* Inbound Processing Modal */}
      {selectedPo && (
        <Modal
          isOpen={Boolean(selectedPo)}
          onClose={() => setSelectedPo(null)}
          title={`전량 입고 및 LOT 등록 — ${selectedPo.poNo}`}
          subtitle={`${selectedPo.supplierName} (${selectedPo.team})`}
          maxWidthClass="max-w-3xl"
          footer={
            <>
              <button
                type="button"
                onClick={() => setSelectedPo(null)}
                className="px-3 py-1.5 text-xs font-medium border border-[#CBD5E1] rounded-[3px] bg-white text-slate-700 hover:bg-[#F3F5F8]"
              >
                취소
              </button>
              <button
                type="submit"
                form="inbound-form"
                className="px-3.5 py-1.5 text-xs font-medium rounded-[3px] bg-[#1B365D] text-white hover:bg-[#142947]"
              >
                전량 입고 확정 및 재고 반영
              </button>
            </>
          }
        >
          <form id="inbound-form" onSubmit={handleSubmitInbound} className="space-y-3 text-xs">
            {lineForms.map((line, idx) => (
              <div
                key={`${line.itemId}-${idx}`}
                className="p-3.5 border border-[#D5DBE3] rounded-[3px] bg-[#FAFBFD] space-y-2.5"
              >
                <div className="flex items-center justify-between border-b border-[#E5E9F0] pb-2">
                  <div>
                    <span className="font-mono text-[#1B365D] font-semibold mr-2">{line.sku}</span>
                    <span className="font-semibold text-slate-900">{line.itemName}</span>
                  </div>
                  <span className="font-mono text-slate-600 tabular-nums">
                    발주 수량: {line.orderedQty} {line.unit} (전량 입고)
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">입고수량</label>
                    <input
                      type="number"
                      min={1}
                      required
                      value={line.receiveQty}
                      onChange={(e) => {
                        const next = [...lineForms];
                        next[idx] = { ...next[idx], receiveQty: Number(e.target.value) };
                        setLineForms(next);
                      }}
                      className="w-full px-2.5 py-1.5 border border-[#CBD5E1] rounded-[3px] bg-white font-mono"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block font-medium text-slate-700 mb-1">LOT 번호</label>
                    <input
                      type="text"
                      required
                      value={line.lotNumber}
                      onChange={(e) => {
                        const next = [...lineForms];
                        next[idx] = { ...next[idx], lotNumber: e.target.value };
                        setLineForms(next);
                      }}
                      className="w-full px-2.5 py-1.5 border border-[#CBD5E1] rounded-[3px] bg-white font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">제조일자</label>
                    <input
                      type="date"
                      value={line.manufactureDate}
                      onChange={(e) => {
                        const next = [...lineForms];
                        next[idx] = { ...next[idx], manufactureDate: e.target.value };
                        setLineForms(next);
                      }}
                      className="w-full px-2.5 py-1.5 border border-[#CBD5E1] rounded-[3px] bg-white font-mono"
                    />
                  </div>
                </div>

                {line.manageExpiry && (
                  <div className="sm:w-1/3">
                    <label className="block font-medium text-slate-700 mb-1">유효기간 만료일</label>
                    <input
                      type="date"
                      required
                      value={line.expirationDate}
                      onChange={(e) => {
                        const next = [...lineForms];
                        next[idx] = { ...next[idx], expirationDate: e.target.value };
                        setLineForms(next);
                      }}
                      className="w-full px-2.5 py-1.5 border border-[#CBD5E1] rounded-[3px] bg-white font-mono"
                    />
                  </div>
                )}
              </div>
            ))}

            <div>
              <label className="block font-medium text-slate-700 mb-1">입고 비고 (선택)</label>
              <input
                type="text"
                maxLength={500}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="입고 메모가 있으면 입력하세요"
                className="w-full px-2.5 py-1.5 border border-[#CBD5E1] rounded-[3px] bg-white"
              />
            </div>
          </form>
        </Modal>
      )}

      {qrRecord && (
        <BarcodeQrModal
          isOpen={Boolean(qrRecord)}
          onClose={() => setQrRecord(null)}
          title="입고 LOT 바코드 및 QR 라벨"
          codeValue={qrRecord.lotNo}
          sku={qrRecord.sku}
          itemName={qrRecord.itemName}
          lotNo={qrRecord.lotNo}
          extraMeta={`입고 ${qrRecord.receivedQty}${qrRecord.unit}`}
        />
      )}
    </div>
  );
};