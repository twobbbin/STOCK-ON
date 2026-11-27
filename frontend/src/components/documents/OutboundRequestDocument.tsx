import React, { useState } from 'react';
import { ArrowLeft, Plus, Printer, Trash2 } from 'lucide-react';
import { REFERENCE_TODAY } from '../../data/mockDatabase';
import { erpService, getApprovalStatusLabel } from '../../services/erpService';
import {
  BusinessTeam,
  InventoryLot,
  Item,
  OutboundRequest,
  RolePermissionPolicy,
  User,
} from '../../types/erp';
import { ApprovalBox } from './ApprovalBox';

const TEAMS: BusinessTeam[] = ['생활용품사업팀', '화장품사업팀', '건강식품사업팀'];

interface OutboundRequestDocumentProps {
  mode: 'create' | 'view';
  user: User;
  policy: RolePermissionPolicy;
  request?: OutboundRequest;
  items: Item[];
  lots: InventoryLot[];
  onBack: () => void;
  onNotify: (type: 'success' | 'error', text: string) => void;
  onSuccess: () => void;
  approvalControls?: {
    canApprove: boolean;
    isDelegated: boolean;
    isFinalApproval: boolean;
    onDecision: (decision: 'APPROVE' | 'REJECT', comment: string) => Promise<void>;
  };
}

export const OutboundRequestDocument: React.FC<OutboundRequestDocumentProps> = ({
  mode,
  user,
  policy,
  request,
  items,
  lots,
  onBack,
  onNotify,
  onSuccess,
  approvalControls,
}) => {
  const defaultTeam: BusinessTeam =
    user.department === '전사운영팀' ? '생활용품사업팀' : (user.department as BusinessTeam);

  const getAvailableQtyForItem = (itemId: string) =>
    lots.filter((l) => l.itemId === itemId).reduce((sum, l) => sum + l.quantity, 0);

  const getLotsForItem = (itemId: string) =>
    lots
      .filter((l) => l.itemId === itemId)
      .sort((a, b) => (a.expiryDate || '9999-12-31').localeCompare(b.expiryDate || '9999-12-31'));

  const [formTeam, setFormTeam] = useState<BusinessTeam>(defaultTeam);
  const [formDestination, setFormDestination] = useState('');
  const [formPurpose, setFormPurpose] = useState('B2B 정기 납품');
  const [formDesiredDate, setFormDesiredDate] = useState('2026-11-26');
  const [formNote, setFormNote] = useState('');
  const [formLines, setFormLines] = useState<
    Array<{ itemId: string; requestedQty: number; preferredLotId?: string }>
  >(() => {
    const candidateItem =
      items.find((i) => i.team === defaultTeam && getAvailableQtyForItem(i.id) > 0) || items[0];
    return candidateItem
      ? [
          {
            itemId: candidateItem.id,
            requestedQty: 10,
            preferredLotId: getLotsForItem(candidateItem.id)[0]?.id,
          },
        ]
      : [];
  });
  const [submitting, setSubmitting] = useState(false);
  const [decisionComment, setDecisionComment] = useState('');

  const addLine = () => {
    const it = items.find((i) => i.team === formTeam) || items[0];
    if (!it) return;
    setFormLines([
      ...formLines,
      {
        itemId: it.id,
        requestedQty: 5,
        preferredLotId: getLotsForItem(it.id)[0]?.id,
      },
    ]);
  };

  const removeLine = (idx: number) => {
    setFormLines(formLines.filter((_, i) => i !== idx));
  };

  const handleSubmitCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await erpService.createOutboundRequest(
        {
          team: formTeam,
          destination: formDestination,
          purpose: formPurpose,
          desiredDate: formDesiredDate,
          note: formNote,
          lines: formLines,
        },
        user
      );
      onNotify('success', res.message || '출고 요청서가 상신되었습니다.');
      onSuccess();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : '출고 요청 작성에 실패했습니다.');
    } finally {
      setSubmitting(false);
    }
  };

  const isCreate = mode === 'create';

  return (
    <div className="space-y-3">
      {/* Top Action Command Bar */}
      <div className="bg-white border border-[#D5DBE3] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 no-print">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium border border-[#CBD5E1] bg-white text-slate-700 hover:bg-[#F3F5F8]"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>목록으로</span>
        </button>

        <div className="flex items-center gap-2">
          {!isCreate && (
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#CBD5E1] bg-white text-slate-700 hover:bg-[#F3F5F8]"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>인쇄</span>
            </button>
          )}

          {isCreate && (
            <button
              type="submit"
              form="outbound-document-form"
              disabled={submitting}
              className="px-4 py-1.5 text-xs font-semibold bg-[#1B365D] text-white hover:bg-[#142947] disabled:opacity-60"
            >
              {submitting ? '상신 중...' : '출고 결재 상신'}
            </button>
          )}
        </div>
      </div>

      {/* A4 Paper Sheet */}
      <div className="flex justify-center py-2">
        <div className="w-full max-w-[794px] sm:min-h-[1020px] bg-white border border-slate-400 p-6 sm:p-10 text-slate-900">
          <form id="outbound-document-form" onSubmit={handleSubmitCreate}>
            {/* Document Header: Centered Title + Top-Right Approval Box */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start pb-6">
              <div className="hidden md:block md:col-span-3 text-[11px] text-slate-500 pt-1">
                <div>주식회사 스톡온 유통</div>
                <div className="font-mono mt-0.5">STOCK:ON ERP</div>
              </div>

              <div className="md:col-span-4 text-center pt-2">
                <h2 className="text-2xl font-bold tracking-[0.22em] text-slate-900 underline underline-offset-8 decoration-slate-700 whitespace-nowrap">
                  출고 요청서
                </h2>
                <div className="text-[11px] text-slate-500 mt-2">OUTBOUND REQUEST</div>
              </div>

              <div className="md:col-span-5 flex justify-end">
                <ApprovalBox
                  requesterName={isCreate ? user.name : request?.requesterName || ''}
                  requestDate={isCreate ? REFERENCE_TODAY : request?.requestDate || ''}
                  status={request?.status}
                  approvalHistory={request?.approvalHistory}
                  isDraft={isCreate}
                />
              </div>
            </div>

            {/* Section 1: Basic Document Metadata Table */}
            <table className="w-full border-collapse border border-slate-500 text-xs mb-6">
              <tbody>
                <tr>
                  <th className="w-24 sm:w-28 bg-[#F4F6F9] border border-slate-400 px-3 py-2 text-left font-semibold text-slate-800">
                    문서번호
                  </th>
                  <td className="border border-slate-400 px-3 py-2 font-mono text-slate-900">
                    {isCreate ? '상신 시 자동 채번' : request?.outboundNo}
                  </td>
                  <th className="w-24 sm:w-28 bg-[#F4F6F9] border border-slate-400 px-3 py-2 text-left font-semibold text-slate-800">
                    작성일
                  </th>
                  <td className="border border-slate-400 px-3 py-2 font-mono tabular-nums text-slate-900">
                    {isCreate ? REFERENCE_TODAY : request?.requestDate}
                  </td>
                </tr>

                <tr>
                  <th className="bg-[#F4F6F9] border border-slate-400 px-3 py-2 text-left font-semibold text-slate-800">
                    기안부서
                  </th>
                  <td className="border border-slate-400 px-3 py-1.5 text-slate-900">
                    {isCreate ? (
                      <select
                        value={formTeam}
                        disabled={policy.teamScopedOnly && user.department !== '전사운영팀'}
                        onChange={(e) => setFormTeam(e.target.value as BusinessTeam)}
                        className="w-full px-2 py-1 border border-slate-300 bg-white text-xs focus:outline-none focus:border-[#1B365D] disabled:bg-slate-100"
                      >
                        {TEAMS.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                    ) : (
                      request?.team
                    )}
                  </td>
                  <th className="bg-[#F4F6F9] border border-slate-400 px-3 py-2 text-left font-semibold text-slate-800">
                    기안자
                  </th>
                  <td className="border border-slate-400 px-3 py-2 text-slate-900">
                    {isCreate ? `${user.name} (${user.position})` : request?.requesterName}
                  </td>
                </tr>

                <tr>
                  <th className="bg-[#F4F6F9] border border-slate-400 px-3 py-2 text-left font-semibold text-slate-800">
                    출고처
                  </th>
                  <td className="border border-slate-400 px-3 py-1.5 text-slate-900">
                    {isCreate ? (
                      <input
                        type="text"
                        required
                        value={formDestination}
                        onChange={(e) => setFormDestination(e.target.value)}
                        placeholder="예: 하나로마트 양재 물류센터"
                        className="w-full px-2 py-1 border border-slate-300 bg-white text-xs focus:outline-none focus:border-[#1B365D]"
                      />
                    ) : (
                      request?.destination
                    )}
                  </td>
                  <th className="bg-[#F4F6F9] border border-slate-400 px-3 py-2 text-left font-semibold text-slate-800">
                    출고 희망일
                  </th>
                  <td className="border border-slate-400 px-3 py-1.5 font-mono tabular-nums text-slate-900">
                    {isCreate ? (
                      <input
                        type="date"
                        required
                        value={formDesiredDate}
                        onChange={(e) => setFormDesiredDate(e.target.value)}
                        className="w-full px-2 py-1 border border-slate-300 bg-white text-xs font-mono focus:outline-none focus:border-[#1B365D]"
                      />
                    ) : (
                      request?.desiredDate
                    )}
                  </td>
                </tr>

                <tr>
                  <th className="bg-[#F4F6F9] border border-slate-400 px-3 py-2 text-left font-semibold text-slate-800">
                    출고 목적
                  </th>
                  <td className="border border-slate-400 px-3 py-1.5 text-slate-900">
                    {isCreate ? (
                      <select
                        value={formPurpose}
                        onChange={(e) => setFormPurpose(e.target.value)}
                        className="w-full px-2 py-1 border border-slate-300 bg-white text-xs focus:outline-none focus:border-[#1B365D]"
                      >
                        <option value="B2B 정기 납품">B2B 정기 납품</option>
                        <option value="이커머스 풀필먼트 이관">이커머스 풀필먼트 이관</option>
                        <option value="유효기간 임박분 우선 출고(FEFO)">유효기간 임박분 우선 출고(FEFO)</option>
                        <option value="샘플·프로모션 출고">샘플·프로모션 출고</option>
                      </select>
                    ) : (
                      request?.purpose
                    )}
                  </td>
                  <th className="bg-[#F4F6F9] border border-slate-400 px-3 py-2 text-left font-semibold text-slate-800">
                    결재상태
                  </th>
                  <td className="border border-slate-400 px-3 py-2 font-medium text-slate-900">
                    {isCreate
                      ? '작성중 (미상신)'
                      : request
                      ? getApprovalStatusLabel(request.status)
                      : '-'}
                  </td>
                </tr>
              </tbody>
            </table>

            {/* Section 2: Specification Table */}
            <div className="mb-6">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-bold text-slate-900">출고 요청 품목 명세</span>
                {isCreate && (
                  <button
                    type="button"
                    onClick={addLine}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium border border-slate-400 bg-[#F4F6F9] text-slate-800 hover:bg-slate-200"
                  >
                    <Plus className="w-3 h-3" />
                    <span>품목 행 추가</span>
                  </button>
                )}
              </div>

              <table className="w-full border-collapse border border-slate-500 text-xs">
                <thead>
                  <tr className="bg-[#F4F6F9] text-slate-800">
                    <th className="w-10 border border-slate-400 px-2 py-2 text-center font-semibold">
                      No.
                    </th>
                    <th className="w-24 border border-slate-400 px-2.5 py-2 text-left font-semibold">
                      SKU
                    </th>
                    <th className="border border-slate-400 px-2.5 py-2 text-left font-semibold">
                      품목명
                    </th>
                    <th className="w-16 border border-slate-400 px-2 py-2 text-center font-semibold">
                      단위
                    </th>
                    <th className="w-20 border border-slate-400 px-2.5 py-2 text-right font-semibold">
                      요청수량
                    </th>
                    <th className="w-48 border border-slate-400 px-2.5 py-2 text-left font-semibold">
                      {isCreate ? '지정 LOT (FEFO)' : '지정 / 실차감 LOT'}
                    </th>
                    {isCreate && (
                      <th className="w-10 border border-slate-400 px-1 py-2 text-center font-semibold">
                        삭제
                      </th>
                    )}
                  </tr>
                </thead>

                <tbody>
                  {isCreate
                    ? formLines.map((line, idx) => {
                        const selectedItem = items.find((i) => i.id === line.itemId);
                        const availQty = getAvailableQtyForItem(line.itemId);
                        const itemLots = getLotsForItem(line.itemId);

                        return (
                          <tr key={idx}>
                            <td className="border border-slate-400 px-2 py-1.5 text-center font-mono tabular-nums text-slate-600">
                              {idx + 1}
                            </td>
                            <td className="border border-slate-400 px-2.5 py-1.5 font-mono text-[#1B365D]">
                              {selectedItem?.sku || '-'}
                            </td>
                            <td className="border border-slate-400 px-2 py-1">
                              <select
                                value={line.itemId}
                                onChange={(e) => {
                                  const next = [...formLines];
                                  next[idx].itemId = e.target.value;
                                  next[idx].preferredLotId = getLotsForItem(e.target.value)[0]?.id;
                                  setFormLines(next);
                                }}
                                className="w-full px-1.5 py-1 border border-slate-300 bg-white text-xs focus:outline-none focus:border-[#1B365D]"
                              >
                                {items.map((it) => (
                                  <option key={it.id} value={it.id}>
                                    [{it.sku}] {it.name} (가용 {getAvailableQtyForItem(it.id)}
                                    {it.unit})
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="border border-slate-400 px-2 py-1.5 text-center text-slate-700">
                              {selectedItem?.unit || '-'}
                            </td>
                            <td className="border border-slate-400 px-2 py-1">
                              <input
                                type="number"
                                min={1}
                                max={Math.max(1, availQty)}
                                required
                                value={line.requestedQty}
                                onChange={(e) => {
                                  const next = [...formLines];
                                  next[idx].requestedQty = Number(e.target.value);
                                  setFormLines(next);
                                }}
                                className="w-full px-1.5 py-1 border border-slate-300 bg-white font-mono text-right text-xs focus:outline-none focus:border-[#1B365D]"
                              />
                            </td>
                            <td className="border border-slate-400 px-2 py-1">
                              <select
                                value={line.preferredLotId || ''}
                                onChange={(e) => {
                                  const next = [...formLines];
                                  next[idx].preferredLotId = e.target.value || undefined;
                                  setFormLines(next);
                                }}
                                className="w-full px-1.5 py-1 border border-slate-300 bg-white font-mono text-[11px] focus:outline-none focus:border-[#1B365D]"
                              >
                                <option value="">FEFO 선입선출 자동배정</option>
                                {itemLots.map((l) => (
                                  <option key={l.id} value={l.id}>
                                    {l.lotNo} (잔여 {l.quantity}
                                    {l.unit}
                                    {l.expiryDate ? ` · ~${l.expiryDate}` : ''})
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="border border-slate-400 px-1 py-1.5 text-center">
                              <button
                                type="button"
                                disabled={formLines.length <= 1}
                                onClick={() => removeLine(idx)}
                                className="p-1 text-slate-500 hover:text-[#991B1B] disabled:opacity-30"
                                aria-label="행 삭제"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    : request?.lines.map((l, idx) => (
                        <tr key={l.itemId}>
                          <td className="border border-slate-400 px-2 py-2 text-center font-mono tabular-nums text-slate-600">
                            {idx + 1}
                          </td>
                          <td className="border border-slate-400 px-2.5 py-2 font-mono text-[#1B365D]">
                            {l.sku}
                          </td>
                          <td className="border border-slate-400 px-2.5 py-2 font-medium text-slate-900">
                            {l.itemName}
                          </td>
                          <td className="border border-slate-400 px-2 py-2 text-center text-slate-700">
                            {l.unit}
                          </td>
                          <td className="border border-slate-400 px-2.5 py-2 text-right font-mono tabular-nums font-semibold text-slate-900">
                            {l.requestedQty}
                          </td>
                          <td className="border border-slate-400 px-2.5 py-2 font-mono text-[11px] text-slate-700">
                            {l.deductedLots
                              ? l.deductedLots.map((d) => `${d.lotNo}(-${d.qty})`).join(', ')
                              : l.preferredLotNo || 'FEFO 자동배정'}
                          </td>
                        </tr>
                      ))}
                </tbody>

                <tfoot>
                  <tr className="bg-[#F4F6F9] font-bold">
                    <td
                      colSpan={4}
                      className="border border-slate-400 px-3 py-2 text-center text-slate-800"
                    >
                      총 요청 수량 합계
                    </td>
                    <td className="border border-slate-400 px-2.5 py-2 text-right font-mono tabular-nums text-[#1B365D]">
                      {isCreate
                        ? formLines.reduce((s, l) => s + l.requestedQty, 0).toLocaleString()
                        : request?.lines.reduce((s, l) => s + l.requestedQty, 0).toLocaleString()}
                    </td>
                    <td colSpan={isCreate ? 2 : 1} className="border border-slate-400 px-2.5 py-2 text-[11px] font-normal text-slate-600">
                      최종 승인 즉시 해당 LOT 재고 자동 차감
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>

            {/* Section 3: Remarks Table */}
            <table className="w-full border-collapse border border-slate-500 text-xs mb-6">
              <tbody>
                <tr>
                  <th className="w-24 sm:w-28 bg-[#F4F6F9] border border-slate-400 px-3 py-2.5 text-left font-semibold text-slate-800 align-top">
                    특이사항
                  </th>
                  <td className="border border-slate-400 px-3 py-2 text-slate-800">
                    {isCreate ? (
                      <textarea
                        rows={3}
                        value={formNote}
                        onChange={(e) => setFormNote(e.target.value)}
                        placeholder="납품 차량 정보 또는 출고 주의사항을 입력하세요."
                        className="w-full px-2 py-1.5 border border-slate-300 bg-white text-xs focus:outline-none focus:border-[#1B365D]"
                      />
                    ) : (
                      <div className="min-h-[48px] whitespace-pre-wrap leading-relaxed">
                        {request?.note || '-'}
                      </div>
                    )}
                  </td>
                </tr>
              </tbody>
            </table>

            {/* Section 4: Approval History Log (View Mode) */}
            {!isCreate && request && (
              <div>
                <div className="text-xs font-bold text-slate-900 mb-1.5">결재 처리 이력</div>
                <table className="w-full border-collapse border border-slate-500 text-xs">
                  <thead>
                    <tr className="bg-[#F4F6F9] text-slate-800">
                      <th className="w-28 border border-slate-400 px-2.5 py-1.5 text-left font-semibold">
                        결재 단계
                      </th>
                      <th className="w-24 border border-slate-400 px-2.5 py-1.5 text-left font-semibold">
                        처리자
                      </th>
                      <th className="border border-slate-400 px-2.5 py-1.5 text-left font-semibold">
                        결재 의견
                      </th>
                      <th className="w-36 border border-slate-400 px-2.5 py-1.5 text-center font-semibold">
                        처리일시
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {request.approvalHistory.map((h, i) => (
                      <tr key={i}>
                        <td className="border border-slate-400 px-2.5 py-1.5 font-medium text-slate-800">
                          {h.stepName}
                          {h.isDelegated && (
                            <span className="ml-1 text-[#1B365D] font-semibold">
                              [{h.delegatorName} 대결]
                            </span>
                          )}
                        </td>
                        <td className="border border-slate-400 px-2.5 py-1.5 text-slate-900">
                          {h.approverName}
                        </td>
                        <td className="border border-slate-400 px-2.5 py-1.5 text-slate-700">
                          {h.comment}
                        </td>
                        <td className="border border-slate-400 px-2.5 py-1.5 text-center font-mono text-[11px] tabular-nums text-slate-600">
                          {h.timestamp}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Approval Decision Section (When opened from ApprovalView) */}
            {approvalControls && approvalControls.canApprove && (
              <div className="mt-6 pt-5 border-t-2 border-slate-700 no-print">
                <div className="text-xs font-bold text-slate-900 mb-2">결재 처리 의견 입력</div>
                <textarea
                  rows={2}
                  value={decisionComment}
                  onChange={(e) => setDecisionComment(e.target.value)}
                  placeholder="승인 또는 반려 사유를 입력하세요."
                  className="w-full px-2.5 py-2 border border-slate-400 bg-white text-xs focus:outline-none focus:border-[#1B365D]"
                />
                <div className="mt-3 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => approvalControls.onDecision('REJECT', decisionComment)}
                    className="px-4 py-1.5 text-xs font-semibold bg-[#B91C1C] text-white hover:bg-[#991B1B]"
                  >
                    반려
                  </button>
                  <button
                    type="button"
                    onClick={() => approvalControls.onDecision('APPROVE', decisionComment)}
                    className="px-4 py-1.5 text-xs font-semibold bg-[#1B365D] text-white hover:bg-[#142947]"
                  >
                    {approvalControls.isDelegated
                      ? '비상대결 승인'
                      : approvalControls.isFinalApproval
                      ? '승인 (즉시 재고 차감)'
                      : '승인'}
                  </button>
                </div>
              </div>
            )}
          </form>
        </div>
      </div>
    </div>
  );
};
