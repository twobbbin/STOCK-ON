import { inventoryService } from '../../services/inventoryService';
import React, { useState, useEffect } from 'react';
import { ArrowLeft, Plus, Printer, Trash2 } from 'lucide-react';
import {
  BusinessTeam,
  Item,
  PurchaseOrder,
  RolePermissionPolicy,
  Supplier,
  User,
} from '../../types/erp';
import { abdService } from '../../services/abdService';
import { DocumentFinish, koreanAmount } from './DocumentFinish';
import { ApprovalBox } from './ApprovalBox';
import { useDepartmentPhone } from './useDepartmentPhone';
import { documentApprovalStatus, purchaseProgressStatus } from './documentStatus';

const TEAMS: BusinessTeam[] = ['생활용품사업팀', '화장품사업팀', '건강식품사업팀'];

interface PurchaseOrderDocumentProps {
  mode: 'create' | 'view';
  user: User;
  policy: RolePermissionPolicy;
  order?: PurchaseOrder;
  items: Item[];
  suppliers: Supplier[];
  onBack: () => void;
  onNotify: (type: 'success' | 'error', text: string) => void;
  onSuccess: () => void;
  approvalControls?: {
    canApprove: boolean;
    isDelegated: boolean;
    onDecision: (decision: 'APPROVE' | 'REJECT', comment: string) => Promise<void>;
  };
}

export const PurchaseOrderDocument: React.FC<PurchaseOrderDocumentProps> = ({
  mode,
  user,
  policy,
  order,
  items,
  suppliers,
  onBack,
  onNotify,
  onSuccess,
  approvalControls,
}) => {
  const defaultTeam: BusinessTeam =
    user.department === '전사운영팀' ? '생활용품사업팀' : (user.department as BusinessTeam);

  const [formTeam, setFormTeam] = useState<BusinessTeam>(defaultTeam);
  const [formSupplierId, setFormSupplierId] = useState<string>('');
  const today = new Date();
  const localToday = [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, '0'),
    String(today.getDate()).padStart(2, '0'),
  ].join('-');

  const [approvalRequestMode,setApprovalRequestMode]=useState<'NORMAL'|'EMERGENCY_PROXY'>('NORMAL');
  const [emergencyReason,setEmergencyReason]=useState('');
  const [qtyStep, setQtyStep] = useState(1);
  const [formNote, setFormNote] = useState('');
  const [formLines, setFormLines] = useState<Array<{ itemId: string; orderedQty: number }>>([{ itemId: '', orderedQty: 1 }]);
  const [submitting, setSubmitting] = useState(false);
  const [decisionComment, setDecisionComment] = useState('');

  const [mappedIds,setMappedIds]=useState<string[]>([]);
  const [loadedSupplier,setLoadedSupplier]=useState('');
  const [mappingError,setMappingError]=useState('');
  useEffect(()=>{
    if(mode!=='create'||!formSupplierId)return;
    let live=true;
    abdService.getSupplierItems(formSupplierId).then(r=>{if(live){setMappedIds(r.data.filter(i=>i.isActive).map(i=>String(i.itemId)));setLoadedSupplier(formSupplierId);}}).catch(e=>{if(live)setMappingError(e.message);});
    return ()=>{live=false;};
  },[mode,formSupplierId]);
  const eligibleItems=loadedSupplier===formSupplierId&&formSupplierId?items.filter(i=>mappedIds.includes(i.id)&&i.team===formTeam&&i.status==='ACTIVE'):[];
  const changeSupplier=(v:string)=>{setLoadedSupplier('');setMappedIds([]);setMappingError('');setFormSupplierId(v);setFormLines([{itemId:'',orderedQty:1}]);};
  const handleTeamChange = (newTeam: BusinessTeam) => {
    setFormTeam(newTeam);
    changeSupplier('');
  };

  const addLine = () => {
    const candidate = eligibleItems.find((i) => i.team === formTeam && !formLines.some(l=>l.itemId===i.id));
    if (!candidate) return;
    setFormLines([...formLines, { itemId: '', orderedQty: 1 }]);
  };

  const removeLine = (idx: number) => {
    setFormLines(formLines.filter((_, i) => i !== idx));
  };

  const calculatedTotal = formLines.reduce((sum, line) => {
    const item = items.find((i) => i.id === line.itemId);
    return sum + (item ? item.unitPrice * line.orderedQty : 0);
  }, 0);

  const handleSubmitCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if(submitting) return;
    if(!formSupplierId || !formLines.length || new Set(formLines.map(l=>l.itemId)).size!==formLines.length || formLines.some(l=>!eligibleItems.some(i=>i.id===l.itemId)||!Number.isInteger(l.orderedQty)||l.orderedQty<=0||l.orderedQty>2147483647)){onNotify('error','거래처, 소속 부서 품목 및 수량을 확인하세요.');return;}
    if(approvalRequestMode==='EMERGENCY_PROXY' && !emergencyReason.trim()){ onNotify('error','부재 사유를 입력하세요.');return;}
    setSubmitting(true);
    try {
      const res = await abdService.createPurchaseOrder(
        {
          team: formTeam,
          supplierId: formSupplierId,
          note: formNote,
          approvalRequestMode, emergencyReason: approvalRequestMode==='EMERGENCY_PROXY'?emergencyReason.trim():null,
          lines: formLines,
        },
        user
      );
      onNotify('success', res.message || '발주 요청서가 상신되었습니다.');
      onSuccess();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : '발주 요청에 실패했습니다.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelOrder = async () => {
    if (!order) return;
    if(approvalRequestMode==='EMERGENCY_PROXY' && !emergencyReason.trim()){ onNotify('error','부재 사유를 입력하세요.');return;}
    setSubmitting(true);
    try {
      const res = await abdService.cancelPurchaseOrder(order.id, user);
      onNotify('success', res.message || '발주가 취소되었습니다.');
      onSuccess();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : '발주 취소에 실패했습니다.');
    } finally {
      setSubmitting(false);
    }
  };

  const isCreate = mode === 'create';
  const createDepartmentPhone = useDepartmentPhone(isCreate, formTeam);
  const departmentPhone = isCreate
    ? createDepartmentPhone
    : order?.departmentPhone || '미등록';
  const [stock, setStock] = useState<Record<string,number>|null>(null);
  useEffect(()=>{if(!isCreate)return;let live=true;inventoryService.getLots().then(r=>{const totals:Record<string,number>={};for(const l of r.data)totals[l.itemId]=(totals[l.itemId]??0)+l.quantity;if(live)setStock(totals);}).catch(()=>{if(live)setStock(null);});return ()=>{live=false;};},[isCreate]);
  const activeSupplier = isCreate
    ? suppliers.find((s) => s.id === formSupplierId)
    : suppliers.find((s) => s.id === order?.supplierId);

  const approved = !isCreate && (order?.status === 'APPROVED' || order?.status === 'COMPLETED');
  const amount = isCreate ? calculatedTotal : order?.totalAmount ?? 0;
  return (
    <div className="space-y-3">
      {/* Top Action Command Bar */}
      <div className="bg-white border border-[#D5DBE3] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 no-print sticky top-12 z-20">
        <button
          type="button"
          onClick={()=>{if(!isCreate || window.confirm('작성 중인 문서를 나가시겠습니까? 입력 내용은 저장되지 않습니다.')) onBack();}}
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
              <span>인쇄 미리보기</span>
            </button>
          )}

          {!isCreate &&
            order &&
            order.status === 'PENDING' &&
            order.requesterId === user.id && (
              <button
                type="button"
                disabled={submitting}
                onClick={handleCancelOrder}
                className="px-3 py-1.5 text-xs font-medium border border-[#FECACA] bg-[#FEF2F2] text-[#991B1B] hover:bg-red-100"
              >
                상신 취소
              </button>
            )}

          {isCreate && (
            <button
              type="submit"
              form="po-document-form"
              disabled={submitting}
              className="px-4 py-1.5 text-xs font-semibold bg-[#1B365D] text-white hover:bg-[#142947] disabled:opacity-60"
            >
              {submitting ? '상신 중...' : '결재 상신'}
            </button>
          )}
        </div>
      </div>

      {/* A4 Paper Sheet */}
      <div className="flex justify-center py-2">
        <div className="w-full max-w-[794px] sm:min-h-[1020px] bg-white border border-slate-400 p-6 sm:p-10 text-slate-900 stockon-paper print:border-0 print:min-h-0 print:p-0">
          <form id="po-document-form" onSubmit={handleSubmitCreate}>
            {/* Document Header: Centered Title + Top-Right Approval Box */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start pb-6">
              <div className="hidden md:block md:col-span-4 text-[11px] text-slate-500 pt-1">
                <div>주식회사 스톡온 유통</div>
                <div className="font-mono mt-0.5">STOCK:ON 시스템</div>
              </div>

              <div className="md:col-span-4 text-center pt-2">
                <h2 className="text-2xl font-bold tracking-[0.35em] pl-[0.35em] text-slate-900 underline underline-offset-8 decoration-slate-700">
                  {approved ? '발주서' : '발주요청서'}
                </h2>
                <div className="text-[11px] text-slate-500 mt-2">{approved ? 'PURCHASE ORDER' : 'PURCHASE REQUEST'}</div>
              </div>

              <div className="md:col-span-4 flex justify-end">
                <ApprovalBox
                  requesterName={isCreate ? user.name : order?.requesterName || ''}
                  requestDate={isCreate ? localToday : order?.requestDate || ''}
                  status={order?.status}
                  approvalHistory={order?.approvalHistory}
                  isDraft={isCreate}
                  emergency={(isCreate ? approvalRequestMode : order?.approvalRequestMode) === "EMERGENCY_PROXY"}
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
                    {isCreate ? '상신 시 자동 채번' : order?.poNo}
                  </td>
                  <th className="w-24 sm:w-28 bg-[#F4F6F9] border border-slate-400 px-3 py-2 text-left font-semibold text-slate-800">
                    기안일
                  </th>
                  <td className="border border-slate-400 px-3 py-2 font-mono tabular-nums text-slate-900">
                    {isCreate ? localToday : order?.requestDate}
                  </td>
                </tr>

                <tr><th className="border border-slate-400 bg-[#F4F6F9] p-2 text-left">결재 방식</th><td colSpan={3} className="border border-slate-400 p-2">{(isCreate ? approvalRequestMode : order?.approvalRequestMode)==='EMERGENCY_PROXY'?'비상대결':'일반 결재'}</td></tr>
                <tr>
                  <th className="bg-[#F4F6F9] border border-slate-400 px-3 py-2 text-left font-semibold text-slate-800">
                    결재 상태
                  </th>
                  <td colSpan={3} className="border border-slate-400 px-3 py-2 font-medium text-slate-900">
                    {documentApprovalStatus(order?.status, isCreate)}
                  </td>
                </tr>
                <tr>
                  <th className="bg-[#F4F6F9] border border-slate-400 px-3 py-2 text-left font-semibold text-slate-800">
                    발주 진행 상태
                  </th>
                  <td colSpan={3} className="border border-slate-400 px-3 py-2 font-medium text-slate-900">
                    {purchaseProgressStatus(order?.status, isCreate)}
                  </td>
                </tr>
                {(isCreate || order?.status === "PENDING") && <tr><th className="bg-[#F4F6F9] border border-slate-400 px-3 py-2 text-left">결재 예정 대상</th><td colSpan={3} className="border border-slate-400 px-3 py-2">{(isCreate ? approvalRequestMode : order?.approvalRequestMode) === 'EMERGENCY_PROXY' || (isCreate ? user.role === 'DEPT_MANAGER' : order?.requesterRole === 'ROLE_MANAGER') ? '총괄 책임자' : (isCreate || order?.requesterRole === 'ROLE_STAFF') ? '소속 부서 관리자' : '—'}</td></tr>}
              </tbody>
            </table>

            <div className="grid grid-cols-2 gap-3 mb-6 text-xs">
              <section className="border border-slate-400"><h3 className="bg-[#F4F6F9] p-2 font-bold border-b">발주처</h3><div className="p-3 space-y-2"><p>상호　주식회사 스톡온 유통</p><p>부서　{isCreate?formTeam:order?.team}</p><p>담당자　{isCreate?user.name:order?.requesterName}</p><p>연락처　{departmentPhone}</p></div></section>
              <section className="border border-slate-400"><h3 className="bg-[#F4F6F9] p-2 font-bold border-b">공급처</h3><div className="p-3 space-y-2"><div>상호　{isCreate?<select required value={formSupplierId} disabled={submitting} onChange={e=>changeSupplier(e.target.value)} className="border p-1 max-w-full"><option value="">거래처 선택</option>{suppliers.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select>:order?.supplierName}</div>{isCreate&&formSupplierId&&<p className="text-xs text-slate-600">{mappingError|| (loadedSupplier!==formSupplierId?'취급 품목 조회 중':eligibleItems.length?'':'발주 가능한 취급 품목이 없습니다.')}</p>}<p>담당자　{activeSupplier?.contactName||'—'}</p><p>연락처　{activeSupplier?.contactPhone||'—'}</p></div></section>
            </div>
            <div className="border border-slate-400 bg-[#F4F6F9] p-3 mb-6 text-right"><div className="flex justify-between items-center"><strong>총 발주금액</strong><strong className="text-xl text-[#1B365D]">{amount.toLocaleString()}원</strong></div><div className="text-xs mt-1">{koreanAmount(amount)}</div><div className="text-xs text-slate-600 mt-1">(부가세 포함)</div></div>
            {/* Section 2: Specification Table */}
            <div className="mb-6">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-bold text-slate-900">발주 품목 명세</span>
                {isCreate && (
                  <button
                    type="button"
                    onClick={addLine}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium border border-slate-400 bg-[#F4F6F9] text-slate-800 hover:bg-slate-200"
                  >
                    <Plus className="w-3 h-3" />
                    <span>품목 추가</span>
                  </button>
                )}
              </div>

{isCreate && <label className="flex items-center gap-2 text-xs mb-2">수량 증감 단위 <select className="border border-slate-300 bg-white p-1" value={qtyStep} onChange={e=>setQtyStep(Number(e.target.value))}><option value={1}>1</option><option value={10}>10</option><option value={100}>100</option></select></label>}
              <table className="w-full border-collapse border border-slate-500 text-xs">
                <thead>
                  <tr className="bg-[#F4F6F9] text-slate-800">
                    <th className="w-10 border border-slate-400 px-2 py-2 text-center font-semibold">
                      No.
                    </th>
                    <th className="w-24 border border-slate-400 px-2.5 py-2 text-left font-semibold">
                      품목코드
                    </th>
                    <th className="border border-slate-400 px-2.5 py-2 text-left font-semibold">
                      품목명 {isCreate && <span className="text-red-600">*</span>}
                    </th>
                    <th className="w-16 border border-slate-400 px-2 py-2 text-center font-semibold">
                      단위
                    </th>
                    <th className="w-24 border border-slate-400 px-2.5 py-2 text-right font-semibold">
                      단가
                    </th>
                    <th className="w-24 border border-slate-400 px-2.5 py-2 text-right font-semibold">
                      발주 수량 {isCreate && <span className="text-red-600">*</span>}
                    </th>
                    {!isCreate && (
                      <th className="w-20 border border-slate-400 px-2.5 py-2 text-right font-semibold">
                        입고수량
                      </th>
                    )}
                    <th className="w-28 border border-slate-400 px-2.5 py-2 text-right font-semibold">
                      금액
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
                        const subtotal = selectedItem ? selectedItem.unitPrice * line.orderedQty : 0;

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
                                disabled={!eligibleItems.length || submitting}
                                onChange={(e) => {
                                  const next = [...formLines];
                                  next[idx].itemId = e.target.value;
                                  setFormLines(next);
                                }}
                                className="w-full px-1.5 py-1 border border-slate-300 bg-white text-xs focus:outline-none focus:border-[#1B365D]"
                              >
                                <option value="">품목 선택</option>
                                {eligibleItems.filter(it=>it.team===formTeam && (it.id===line.itemId || !formLines.some(l=>l.itemId===it.id))).map((it) => (
                                  <option key={it.id} value={it.id}>
                                    [{it.sku}] {it.name}
                                  </option>
                                ))}
                              </select>
                              {selectedItem && <div className="mt-1 text-[10px] text-slate-500 no-print">현재고 {stock===null?'조회 불가':(stock[selectedItem.id]??0).toLocaleString()} / 안전재고 {selectedItem.safetyStock.toLocaleString()}</div>}
                            </td>
                            <td className="border border-slate-400 px-2 py-1.5 text-center text-slate-700">
                              {selectedItem?.unit || '-'}
                            </td>
                            <td className="border border-slate-400 px-2.5 py-1.5 text-right font-mono tabular-nums text-slate-700">
                              {(selectedItem?.unitPrice || 0).toLocaleString()}
                            </td>
                            <td className="border border-slate-400 px-2 py-1">
                              <div className="flex items-center gap-1"><button type="button" aria-label="수량 감소" onClick={()=>setFormLines(prev=>prev.map((l,i)=>i===idx?{...l,orderedQty:Math.max(1,l.orderedQty-qtyStep)}:l))}>−</button><input
                                type="number"
                                min={1}
                                required
                                step="any"
                                value={line.orderedQty || ''}
                                onChange={(e) => {
                                  const next = [...formLines];
                                  next[idx] = {...next[idx], orderedQty: Number(e.target.value)};
                                  setFormLines(next);
                                }}
                                className="w-full px-1.5 py-1 border border-slate-300 bg-white font-mono text-right text-xs focus:outline-none focus:border-[#1B365D]"
                              />
                              <button type="button" aria-label="수량 증가" onClick={()=>setFormLines(prev=>prev.map((l,i)=>i===idx?{...l,orderedQty:Math.min(2147483647,l.orderedQty+qtyStep)}:l))}>+</button></div>
                            </td>
                            <td className="border border-slate-400 px-2.5 py-1.5 text-right font-mono tabular-nums font-semibold text-slate-900">
                              {subtotal.toLocaleString()}원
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
                    : order?.lines.map((l, idx) => (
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
                          <td className="border border-slate-400 px-2.5 py-2 text-right font-mono tabular-nums text-slate-700">
                            {l.unitPrice.toLocaleString()}
                          </td>
                          <td className="border border-slate-400 px-2.5 py-2 text-right font-mono tabular-nums font-medium text-slate-900">
                            {l.orderedQty}
                          </td>
                          <td className="border border-slate-400 px-2.5 py-2 text-right font-mono tabular-nums text-[#1B365D]">
                            {l.receivedQty}
                          </td>
                          <td className="border border-slate-400 px-2.5 py-2 text-right font-mono tabular-nums font-semibold text-slate-900">
                            {(l.unitPrice * l.orderedQty).toLocaleString()}원
                          </td>
                        </tr>
                      ))}
                  {!isCreate && Array.from({length:Math.max(0,5-(order?.lines.length??0))},(_,i)=><tr key={'blank'+i} className="hidden print:table-row"><td colSpan={8} className="border border-slate-400 h-7"/></tr>)}
                </tbody>

                <tfoot>
                  <tr className="bg-[#F4F6F9] font-bold">
                    <td
                      colSpan={isCreate ? 5 : 5}
                      className="border border-slate-400 px-3 py-2 text-center text-slate-800"
                    >
                      합 계
                    </td>
                    <td className="border border-slate-400 px-2.5 py-2 text-right font-mono tabular-nums text-slate-900">
                      {isCreate
                        ? formLines.reduce((s, l) => s + (l.itemId ? l.orderedQty : 0), 0).toLocaleString()
                        : order?.lines.reduce((s, l) => s + l.orderedQty, 0).toLocaleString()}
                    </td>
                    {!isCreate && (
                      <td className="border border-slate-400 px-2.5 py-2 text-right font-mono tabular-nums text-[#1B365D]">
                        {order?.lines.reduce((s, l) => s + l.receivedQty, 0).toLocaleString()}
                      </td>
                    )}
                    <td className="border border-slate-400 px-2.5 py-2 text-right font-mono tabular-nums text-[#1B365D]">
                      {(isCreate ? calculatedTotal : order?.totalAmount || 0).toLocaleString()}원
                    </td>
                    {isCreate && <td className="border border-slate-400" />}
                  </tr>
                </tfoot>
              </table>
            </div>

            {/* Section 3: Remarks Table */}
            <table className="w-full border-collapse border border-slate-500 text-xs mb-6">
              <tbody>
                <tr>
                  <th className="w-24 sm:w-28 bg-[#F4F6F9] border border-slate-400 px-3 py-2.5 text-left font-semibold text-slate-800 align-top">
                    발주 사유 및 비고
                  </th>
                  <td className="border border-slate-400 px-3 py-2 text-slate-800">
                    {isCreate && (user.role==='GENERAL_STAFF') && <div className="space-y-2 mb-2"><fieldset className="flex flex-wrap gap-3"><legend className="font-semibold mb-1">결재 요청 방식 *</legend>{(['NORMAL','EMERGENCY_PROXY'] as const).map(mode => <label key={mode} className="inline-flex items-center gap-1"><input type="radio" name="approval-mode" checked={approvalRequestMode===mode} onChange={()=>setApprovalRequestMode(mode)}/>{mode==='NORMAL'?'일반 결재':'비상대결'}</label>)}</fieldset>{approvalRequestMode==='EMERGENCY_PROXY' && <textarea className="w-full border p-2" maxLength={500} value={emergencyReason} onChange={e=>setEmergencyReason(e.target.value)} required aria-label="부서 관리자 부재 사유 (필수)" placeholder="부서 관리자 부재 사유 (필수)"/>}</div>}
                    {isCreate ? (
                      <textarea
                        rows={3}
                        required
                        value={formNote}
                        onChange={(e) => setFormNote(e.target.value)}
                        placeholder="안전재고 보충 사유 또는 입고 유의사항을 입력하세요."
                        className="w-full px-2 py-1.5 border border-slate-300 bg-white text-xs focus:outline-none focus:border-[#1B365D]"
                      />
                    ) : (
                      <div className="min-h-[48px] whitespace-pre-wrap leading-relaxed">
                        {order?.note || '-'}{order?.approvalRequestMode==='EMERGENCY_PROXY' && <div className="mt-2 border-t border-slate-200 pt-2 text-xs"><div>결재 방식: <span className="text-slate-600 font-medium">비상대결</span></div><div className="mt-1 text-slate-600">대결 사유: {order.emergencyReason}</div></div>}
                      </div>
                    )}
                  </td>
                </tr>
              </tbody>
            </table>

            {/* Section 4: Approval History Log (View Mode) */}
            {!isCreate && order && (
              <div>
                <div className="text-xs font-bold text-slate-900 mb-1.5">결재 처리 이력</div>
                <table className="w-full border-collapse border border-slate-500 text-xs">
                  <thead>
                    <tr className="bg-[#F4F6F9] text-slate-800">
                      <th className="w-28 border border-slate-400 px-2.5 py-1.5 text-left font-semibold">
                        처리 내용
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
                    {order.approvalHistory.map((h, i) => (
                      <tr key={i}>
                        <td className="border border-slate-400 px-2.5 py-1.5 font-medium text-slate-800">
                          {({SUBMITTED:"기안",APPROVED:"승인",REJECTED:"반려",DELEGATED_APPROVED:"비상대결 승인",CANCELLED:"취소"})[h.action]}
                          {h.isDelegated && h.delegatorName && (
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
                          {h.timestamp?.replace("T", " ").slice(0,16) || "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <DocumentFinish approved={approved} kind="발주" date={order?.approvalHistory.find(h=>h.action==='APPROVED'||h.action==='DELEGATED_APPROVED')?.timestamp}/>
            {/* Approval Decision Section (When opened from ApprovalView) */}
            {approvalControls && approvalControls.canApprove && (
              <div className="mt-6 pt-5 border-t-2 border-slate-700 no-print">
                <div className="text-xs font-bold text-slate-900 mb-2">결재 처리 의견 입력</div>
                <textarea
                  rows={2}
                  maxLength={500}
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
                    {approvalControls.isDelegated ? '비상대결 승인' : '승인'}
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
