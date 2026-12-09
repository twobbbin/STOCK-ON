import { DocumentFinish } from './DocumentFinish';
import { ApprovalBox } from './ApprovalBox';
import { useDepartmentPhone } from './useDepartmentPhone';
import { documentApprovalStatus, outboundProgressStatus } from './documentStatus';
import { ApprovalStatusBadge } from '../common/StatusBadge';
import React, { useState } from 'react';
import {
  ArrowLeft,
  Plus,
  Printer,
  Trash2,
  XCircle,
} from 'lucide-react';

import { outboundService } from '../../services/outboundService';

import {
} from '../../types/outbound';

import type {
  OutboundCreateRequest,
  OutboundDetailResponse,
  OutboundStatus,
} from '../../types/outbound';


// ======================================================
// 1. 실제 API 출고 화면 전용 타입
// ======================================================

export interface RemoteOutboundItemOption {
  itemId: number;
  sku: string;
  itemName: string;
  unit: string;
  hasExpiration: boolean;
  availableQty: number;
}

interface OutboundFormLine {
  key: number;
  itemId: number;
  requestedQty: number;
}

interface CommonProps {
  onBack: () => void;
  onNotify: (
    type: 'success' | 'error',
    text: string
  ) => void;
  onSuccess: () => void | Promise<void>;
}

interface CreateProps extends CommonProps {
  mode: 'create';
  requesterName: string;
  departmentName: string;
  items: RemoteOutboundItemOption[];
  canEmergency?: boolean;
}

interface ViewProps extends CommonProps {
  mode: 'view';
  request: OutboundDetailResponse;
  canCancel: boolean;
}

type RemoteOutboundRequestDocumentProps =
  | CreateProps
  | ViewProps;


// ======================================================
// 2. 공통 스타일
// ======================================================

const labelClass =
  'border border-slate-400 bg-[#F4F6F9] px-3 py-2 ' +
  'text-xs font-semibold text-slate-700 text-left';

const cellClass =
  'border border-slate-400 px-3 py-2 text-xs text-slate-800';

const inputClass =
  'w-full border border-[#CBD5E1] rounded-[3px] ' +
  'px-2 py-1.5 text-xs bg-white focus:outline-none ' +
  'focus:border-[#1B365D] disabled:bg-slate-100';

const primaryButtonClass =
  'inline-flex items-center justify-center gap-1.5 ' +
  'px-3 py-1.5 text-xs font-medium bg-[#1B365D] ' +
  'text-white rounded-[3px] hover:bg-[#142947] ' +
  'disabled:opacity-50 disabled:cursor-not-allowed';

const secondaryButtonClass =
  'inline-flex items-center justify-center gap-1.5 ' +
  'px-3 py-1.5 text-xs font-medium border ' +
  'border-[#CBD5E1] rounded-[3px] bg-white ' +
  'text-slate-700 hover:bg-slate-50 ' +
  'disabled:opacity-50 disabled:cursor-not-allowed';


// ======================================================
// 3. 날짜 및 상태 표시
// ======================================================

function getToday(): string {
  const now = new Date();

  const year = now.getFullYear();

  const month = String(
    now.getMonth() + 1
  ).padStart(2, '0');

  const day = String(
    now.getDate()
  ).padStart(2, '0');

  return `${year}-${month}-${day}`;
}

function formatDateTime(
  value: string | null | undefined
): string {
  if (!value) return '-';

  return value
    .replace('T', ' ')
    .slice(0, 16);
}


function OutboundStatusBadge({ status }: { status: OutboundStatus }) {
  return <ApprovalStatusBadge status={status} textOnly />;
}


// ======================================================
// 4. 출고 요청서 컴포넌트
// ======================================================

export const RemoteOutboundRequestDocument:
  React.FC<RemoteOutboundRequestDocumentProps> = (props) => {

  const isCreate = props.mode === 'create';

  const request =
    props.mode === 'view'
      ? props.request
      : undefined;

  const items =
    props.mode === 'create'
      ? props.items
      : [];

  const requesterName =
    props.mode === 'create'
      ? props.requesterName
      : props.request.requesterName;

  const departmentName =
    props.mode === 'create'
      ? props.departmentName
      : props.request.departmentName;

  const createDepartmentPhone = useDepartmentPhone(isCreate, departmentName);
  const departmentPhone = isCreate
    ? createDepartmentPhone
    : request?.departmentPhone || '미등록';

  const [approvalRequestMode,setApprovalRequestMode]=useState<'NORMAL'|'EMERGENCY_PROXY'>('NORMAL');
  const [emergencyReason,setEmergencyReason]=useState('');
  const [qtyStep, setQtyStep] = useState(1);
  const [usagePurpose, setUsagePurpose] =
    useState('');

  const [lines, setLines] =
    useState<OutboundFormLine[]>([
      {
        key: 1,
        itemId: 0,
        requestedQty: 1,
      },
    ]);

  const [nextKey, setNextKey] = useState(2);

  const [submitting, setSubmitting] =
    useState(false);

  const [cancelling, setCancelling] =
    useState(false);

  const busy = submitting || cancelling;

  const availableItems = items.filter(
    (item) =>
      Number.isSafeInteger(item.itemId) &&
      item.itemId > 0 &&
      item.availableQty > 0
  );

  const approved = !isCreate && request?.status === 'APPROVED';
  const totalQty = isCreate
    ? lines.reduce(
        (sum, line) =>
          sum + (line.itemId > 0 ? line.requestedQty || 0 : 0),
        0
      )
    : request?.items.reduce(
        (sum, item) =>
          sum + item.requestedQty,
        0
      ) ?? 0;


  // ====================================================
  // 5. 품목 선택 및 요청 수량 관리
  // ====================================================

  const updateLine = (
    key: number,
    changes: Partial<OutboundFormLine>
  ) => {
    setLines((previous) =>
      previous.map((line) =>
        line.key === key
          ? { ...line, ...changes }
          : line
      )
    );
  };

  const addLine = () => {
    if (lines.length >= availableItems.length) {
      props.onNotify(
        'error',
        '추가할 수 있는 품목이 없습니다.'
      );
      return;
    }

    setLines((previous) => [
      ...previous,
      {
        key: nextKey,
        itemId: 0,
        requestedQty: 1,
      },
    ]);

    setNextKey((previous) => previous + 1);
  };

  const removeLine = (key: number) => {
    if (lines.length <= 1) return;

    setLines((previous) =>
      previous.filter(
        (line) => line.key !== key
      )
    );
  };

  const getSelectableItems = (
    currentLine: OutboundFormLine
  ) => {
    const selectedIds = new Set(
      lines
        .filter(
          (line) =>
            line.key !== currentLine.key
        )
        .map((line) => line.itemId)
    );

    return availableItems.filter(
      (item) => !selectedIds.has(item.itemId)
    );
  };


  // ====================================================
  // 6. 출고 요청서 입력 검증
  // ====================================================

  const validateForm = (): void => {
    if (!usagePurpose.trim()) {
      throw new Error(
        '출고 목적을 입력해 주세요.'
      );
    }

    if (lines.length === 0) {
      throw new Error(
        '출고 품목을 한 개 이상 추가해 주세요.'
      );
    }

    const selectedIds = new Set<number>();

    for (const line of lines) {
      const item = availableItems.find(
        (candidate) =>
          candidate.itemId === line.itemId
      );

      if (!item) {
        throw new Error(
          '출고할 품목을 선택해 주세요.'
        );
      }

      if (selectedIds.has(line.itemId)) {
        throw new Error(
          '동일한 품목을 중복으로 선택할 수 없습니다.'
        );
      }

      selectedIds.add(line.itemId);

      if (
        !Number.isInteger(line.requestedQty) ||
        line.requestedQty <= 0 ||
        line.requestedQty > 2147483647
      ) {
        throw new Error(
          `${item.itemName}: 요청 수량을 확인해 주세요.`
        );
      }

      if (
        line.requestedQty > item.availableQty
      ) {
        throw new Error(
          `${item.itemName}: 가용 재고가 부족합니다. ` +
          `(가용 재고: ${item.availableQty})`
        );
      }
    }
  };


  // ====================================================
  // 7. 출고 요청 등록
  // ====================================================

  const handleSubmit = async () => {
    if (!isCreate || busy) return;

    try {
      validateForm();
    } catch (error) {
      props.onNotify(
        'error',
        error instanceof Error
          ? error.message
          : '입력 정보를 확인해 주세요.'
      );
      return;
    }

    if(approvalRequestMode==='EMERGENCY_PROXY' && !emergencyReason.trim()){ props.onNotify('error','부재 사유를 입력하세요.');return;}
    const payload: OutboundCreateRequest = {
      usagePurpose: usagePurpose.trim(),
          approvalRequestMode, emergencyReason: approvalRequestMode==='EMERGENCY_PROXY'?emergencyReason.trim():null,

      items: lines.map((line) => ({
        itemId: line.itemId,
        requestedQty: line.requestedQty,
      })),
    };

    setSubmitting(true);

    try {
      const response =
        await outboundService.createOutboundRequest(
          payload
        );

      props.onNotify(
        'success',
        `출고 요청서가 등록되었습니다. ` +
        `(${response.data.requestNo})`
      );

    } catch (error) {
      props.onNotify(
        'error',
        error instanceof Error
          ? error.message
          : '출고 요청 등록에 실패했습니다.'
      );

      setSubmitting(false);
      return;
    }

    try {
      await props.onSuccess();
    } catch {
      props.onNotify(
        'error',
        '출고 요청은 등록되었으나 화면 갱신에 실패했습니다.'
      );

      props.onBack();
    } finally {
      setSubmitting(false);
    }
  };


  // ====================================================
  // 8. 출고 요청 취소
  // ====================================================

  const handleCancel = async () => {
    if (
      props.mode !== 'view' ||
      !props.canCancel ||
      props.request.status !== 'PENDING' ||
      busy
    ) {
      return;
    }

    const confirmed = window.confirm(
      '출고 요청을 취소하시겠습니까?\n' +
      '취소한 요청서는 다시 승인할 수 없습니다.'
    );

    if (!confirmed) return;

    setCancelling(true);

    try {
      await outboundService.cancelOutboundRequest(
        props.request.outboundId
      );

      props.onNotify(
        'success',
        '출고 요청이 취소되었습니다.'
      );

    } catch (error) {
      props.onNotify(
        'error',
        error instanceof Error
          ? error.message
          : '출고 요청 취소에 실패했습니다.'
      );

      setCancelling(false);
      return;
    }

    try {
      await props.onSuccess();
    } catch {
      props.onNotify(
        'error',
        '출고 요청은 취소되었으나 화면 갱신에 실패했습니다.'
      );

      props.onBack();
    } finally {
      setCancelling(false);
    }
  };


  // ====================================================
  // 9. 화면 렌더링
  // ====================================================

  return (
    <div className="space-y-4">

      {/* 상단 버튼 영역 */}
      <div
        className="flex flex-wrap items-center
                   justify-between gap-2 print:hidden sticky top-12 z-20 bg-[#F3F5F8] py-2"
      >
        <button
          type="button"
          disabled={busy}
          onClick={()=>{if(!isCreate || window.confirm('작성 중인 문서를 나가시겠습니까? 입력 내용은 저장되지 않습니다.')) props.onBack();}}
          className={secondaryButtonClass}
        >
          <ArrowLeft className="w-4 h-4" />
          목록으로
        </button>

        <div className="flex flex-wrap gap-2">

          {!isCreate && (
            <button
              type="button"
              disabled={busy}
              onClick={() => window.print()}
              className={secondaryButtonClass}
            >
              <Printer className="w-4 h-4" />
              인쇄 미리보기
            </button>
          )}

          {props.mode === 'view' &&
            props.canCancel &&
            props.request.status === 'PENDING' && (
              <button
                type="button"
                disabled={busy}
                onClick={handleCancel}
                className="inline-flex items-center gap-1.5
                           px-3 py-1.5 text-xs font-medium
                           border border-red-300 text-red-700
                           rounded-[3px] hover:bg-red-50
                           disabled:opacity-50"
              >
                <XCircle className="w-4 h-4" />

                {cancelling
                  ? '취소 처리 중...'
                  : '출고 요청 취소'}
              </button>
            )}

          {isCreate && (
            <button
              type="button"
              disabled={
                busy || availableItems.length === 0
              }
              onClick={handleSubmit}
              className={primaryButtonClass}
            >
              {submitting
                ? '상신 처리 중...'
                : '출고 결재 상신'}
            </button>
          )}

        </div>
      </div>


      {/* A4 출고 요청서 */}
      <div className="overflow-x-auto">

        <div
          className="mx-auto w-full min-w-[640px]
                     max-w-[794px] min-h-[1020px] stockon-paper print:min-h-0
                     bg-white border border-[#D5DBE3]
                     p-8 shadow-sm
                     print:border-0 print:shadow-none
                     print:min-w-0 print:p-0"
        >

          <div className="grid grid-cols-3 gap-3 items-start pb-6">
            <div className="text-xs text-slate-500">주식회사 스톡온 유통<br/>STOCK:ON 시스템</div>
            <div className="text-center"><h1 className="text-2xl font-bold text-slate-900">{approved?'출고서':'출고요청서'}</h1><p className="text-[11px] text-slate-500 mt-2">{approved?'OUTBOUND ORDER':'OUTBOUND REQUEST'}</p></div>
            <div className="flex justify-end"><ApprovalBox requesterName={requesterName} requestDate={request?.requestedAt??getToday()} status={request?.status} isDraft={isCreate} emergency={(isCreate?approvalRequestMode:request?.approvalRequestMode)==='EMERGENCY_PROXY'} approvalHistory={request && (request.status==='APPROVED'||request.status==='REJECTED') && request.approverName ? [{step:1,stepName:'결재',approverId:'',approverName:request.approverName,approverRole:request.requesterRole==='ROLE_MANAGER'||request.approvalRequestMode==='EMERGENCY_PROXY'?'EXECUTIVE':'DEPT_MANAGER',action:request.status,comment:request.approvalComment??'',timestamp:request.approvalActedAt??request.approvedAt??''}]:[]}/></div>
          </div>
          {/* 문서 기본 정보 */}
          <table
            className="w-full border-collapse
                       table-fixed mb-6"
          >
            <tbody>
              <tr>
                <th className={`${labelClass} w-[18%]`}>
                  문서번호
                </th>

                <td className={`${cellClass} w-[32%]`}>
                  {request?.requestNo ??
                    '상신 시 자동 채번'}
                </td>

                <th className={`${labelClass} w-[18%]`}>
                  기안일
                </th>

                <td className={cellClass}>
                  {request
                    ? formatDateTime(
                        request.requestedAt
                      )
                    : getToday()}
                </td>
              </tr>

              <tr>
                <th className={labelClass}>
                  기안부서
                </th>

                <td className={cellClass}>
                  {departmentName}
                </td>

                <th className={labelClass}>
                  기안자
                </th>

                <td className={cellClass}>
                  {requesterName}
                </td>
              </tr>

              <tr>
                <th className={labelClass}>부서 연락처</th>
                <td colSpan={3} className={cellClass}>
                  {departmentPhone}
                </td>
              </tr>

              <tr>
                <th className={labelClass}>
                  출고 목적 {isCreate && <span className="text-red-600">*</span>}
                </th>

                <td
                  colSpan={3}
                  className={cellClass}
                >
                  {isCreate && (props.mode==='create' && props.canEmergency) && <div className="space-y-2 mb-2"><fieldset className="flex flex-wrap gap-3"><legend className="font-semibold mb-1">결재 요청 방식 *</legend>{(['NORMAL','EMERGENCY_PROXY'] as const).map(mode => <label key={mode} className="inline-flex items-center gap-1"><input type="radio" name="approval-mode" checked={approvalRequestMode===mode} onChange={()=>setApprovalRequestMode(mode)}/>{mode==='NORMAL'?'일반 결재':'비상대결'}</label>)}</fieldset>{approvalRequestMode==='EMERGENCY_PROXY' && <textarea className="w-full border p-2" maxLength={500} value={emergencyReason} onChange={e=>setEmergencyReason(e.target.value)} required aria-label="부서 관리자 부재 사유 (필수)" placeholder="부서 관리자 부재 사유 (필수)"/>}</div>}
                  {isCreate ? (
                    <input
                      type="text"
                      value={usagePurpose}
                      disabled={busy}
                      onChange={(event) =>
                        setUsagePurpose(
                          event.target.value
                        )
                      }
                      placeholder="출고 목적을 입력해 주세요."
                      className={inputClass}
                    />
                  ) : (
                    <>{request?.usagePurpose}{request?.approvalRequestMode==='EMERGENCY_PROXY' && <div className="mt-2 border-t border-slate-200 pt-2 text-xs"><div>결재 방식: <span className="text-slate-600 font-medium">비상대결</span></div><div className="mt-1 text-slate-600">대결 사유: {request.emergencyReason}</div></div>}</>
                  )}
                </td>
              </tr>

              <tr>
                <th className={labelClass}>
                  결재 상태
                </th>

                <td className={cellClass}>
                  {documentApprovalStatus(request?.status, isCreate)}
                </td>

                <th className={labelClass}>
                  실제 결재자
                </th>

                <td className={cellClass}>
                  {request?.approverName ?? '-'}
                </td>
              </tr>

              <tr>
                <th className={labelClass}>
                  출고 진행 상태
                </th>
                <td colSpan={3} className={cellClass}>
                  {outboundProgressStatus(request?.status, isCreate)}
                </td>
              </tr>

              {request?.cancelledAt && <tr>
                <th className={labelClass}>
                  처리일시
                </th>

                <td className={cellClass}>
                  {formatDateTime(
                    request?.approvalActedAt ?? request?.approvedAt
                  )}
                </td>

                <th className={labelClass}>
                  취소일시
                </th>

                <td className={cellClass}>
                  {formatDateTime(
                    request?.cancelledAt
                  )}
                </td>
              </tr>}
              <tr><th className={labelClass}>결재 예정 대상</th><td className={cellClass}>{(isCreate ? approvalRequestMode : request?.approvalRequestMode) === 'EMERGENCY_PROXY' || (isCreate ? props.mode === 'create' && props.canEmergency === false : request?.requesterRole === 'ROLE_MANAGER') ? '총괄 책임자' : (isCreate && props.mode === 'create' && props.canEmergency || request?.requesterRole === 'ROLE_STAFF') ? '소속 부서 관리자' : '—'}</td><th className={labelClass}>결재 방식</th><td className={cellClass}>{(isCreate ? approvalRequestMode : request?.approvalRequestMode) === 'EMERGENCY_PROXY' ? '비상대결' : '일반 결재'}</td></tr>
              {!isCreate && request?.approvalActedAt && <tr><th className={labelClass}>결재 의견</th><td colSpan={3} className={cellClass}>{request.approvalComment || '—'}</td></tr>}
            </tbody>
          </table>


          {/* 출고 품목 제목 */}
          <div
            className="flex items-center
                       justify-between mb-2"
          >
            <h2 className="text-sm font-bold">
              출고 요청 품목 명세
            </h2>

            {isCreate && (
              <button
                type="button"
                disabled={
                  busy ||
                  lines.length >= availableItems.length
                }
                onClick={addLine}
                className={
                  `${secondaryButtonClass} print:hidden`
                }
              >
                <Plus className="w-3.5 h-3.5" />
                품목 추가
              </button>
            )}
          </div>

          {isCreate &&
            availableItems.length === 0 && (
              <div
                className="mb-3 border border-amber-200
                           bg-amber-50 px-3 py-2
                           text-xs text-amber-800"
              >
                현재 출고 가능한 품목이 없습니다.
              </div>
            )}


{isCreate && <label className="flex items-center gap-2 text-xs mb-2">수량 증감 단위 <select className="border border-slate-300 bg-white p-1" value={qtyStep} onChange={e=>setQtyStep(Number(e.target.value))}><option value={1}>1</option><option value={10}>10</option><option value={100}>100</option></select></label>}
          {/* 출고 품목 명세 테이블 */}
          <table
            className="w-full border-collapse
                       text-xs"
          >
            <thead>
              <tr>
                <th className={labelClass}>
                  No.
                </th>

                <th className={labelClass}>
                  품목코드
                </th>

                <th className={labelClass}>
                  품목명 {isCreate && <span className="text-red-600">*</span>}
                </th>

                <th className={labelClass}>
                  단위
                </th>

                {isCreate && (
                  <th className={labelClass}>
                    가용 재고
                  </th>
                )}

                <th className={labelClass}>
                  요청 수량 {isCreate && <span className="text-red-600">*</span>}
                </th>

                <th className={labelClass}>
                  {isCreate ? '할당 방식' : '처리 상태'}
                </th>

                {isCreate && (
                  <th className={labelClass}>
                    삭제
                  </th>
                )}
              </tr>
            </thead>

            <tbody>

              {/* 신규 출고 요청 */}
              {isCreate &&
                lines.map((line, index) => {

                  const selectedItem =
                    availableItems.find(
                      (item) =>
                        item.itemId === line.itemId
                    );

                  return (
                    <tr key={line.key}>
                      <td className={cellClass}>
                        {index + 1}
                      </td>

                      <td className={cellClass}>
                        {selectedItem?.sku ?? '-'}
                      </td>

                      <td className={cellClass}>
                        <select
                          value={line.itemId}
                          disabled={busy}
                          className={inputClass}
                          onChange={(event) =>
                            updateLine(line.key, {
                              itemId: Number(
                                event.target.value
                              ),
                              requestedQty: 1,
                            })
                          }
                        >
                          <option value={0}>
                            품목 선택
                          </option>

                          {getSelectableItems(line)
                            .map((item) => (
                              <option
                                key={item.itemId}
                                value={item.itemId}
                              >
                                {item.itemName}
                              </option>
                            ))}
                        </select>
                      </td>

                      <td className={cellClass}>
                        {selectedItem?.unit ?? '-'}
                      </td>

                      <td className={cellClass}>
                        {selectedItem
                          ? selectedItem.availableQty
                              .toLocaleString()
                          : '-'}
                      </td>

                      <td className={cellClass}>
                        <div className="flex items-center gap-1"><button type="button" disabled={busy || !selectedItem} aria-label="수량 감소" onClick={()=>updateLine(line.key,{requestedQty:Math.max(1,line.requestedQty-qtyStep)})}>−</button><input
                          type="number"
                          min={1}
                          max={
                            selectedItem?.availableQty
                            ?? 1
                          }
                          step="any"
                          value={
                            line.requestedQty || ''
                          }
                          disabled={
                            busy || !selectedItem
                          }
                          className={
                            `${inputClass} min-w-[65px]`
                          }
                          onChange={(event) =>
                            updateLine(line.key, {
                              requestedQty: Number(
                                event.target.value
                              ),
                            })
                          }
                        />
                        <button type="button" disabled={busy || !selectedItem} aria-label="수량 증가" onClick={()=>updateLine(line.key,{requestedQty:Math.min(selectedItem?.availableQty ?? 1,line.requestedQty+qtyStep)})}>+</button></div>
                      </td>

                      <td className={cellClass}>
                        {selectedItem
                          ? selectedItem.hasExpiration
                            ? 'FEFO'
                            : 'FIFO'
                          : '-'}
                      </td>

                      <td className={cellClass}>
                        <button
                          type="button"
                          aria-label={
                            `${index + 1}번 품목 삭제`
                          }
                          disabled={
                            busy || lines.length <= 1
                          }
                          onClick={() =>
                            removeLine(line.key)
                          }
                          className="text-red-600
                                     hover:text-red-800
                                     disabled:text-slate-300"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}


              {/* 기존 출고 요청서 상세 조회 */}
              {!isCreate &&
                request?.items.map((item, index) => (
                  <tr key={item.orItemId}>

                    <td className={cellClass}>
                      {index + 1}
                    </td>

                    <td className={cellClass}>
                      {item.sku}
                    </td>

                    <td className={cellClass}>
                      {item.itemName}
                    </td>

                    <td className={cellClass}>
                      {item.unit}
                    </td>

                    <td className={cellClass}>
                      {item.requestedQty.toLocaleString()}
                    </td>

                    <td className={cellClass}>
                      {approved ? '출고 완료' : '미출고'}
                    </td>
                  </tr>
                ))}

              {!isCreate && Array.from({length:Math.max(0,5-(request?.items.length??0))},(_,i)=><tr key={'blank'+i} className="hidden print:table-row"><td colSpan={6} className="border border-slate-400 h-7"/></tr>)}
            </tbody>
          </table>

          {/* 요청 수량 합계 */}
          <div
            className="flex justify-end items-center
                       gap-6 bg-[#F4F6F9]
                       border-x border-b border-slate-400
                       px-4 py-3 text-xs"
          >
            <span className="font-semibold">
              총 요청 수량
            </span>

            <span
              className="font-bold text-[#1B365D]
                         tabular-nums"
            >
              {totalQty.toLocaleString()}
            </span>
          </div>


          {approved && <section className="mt-6"><h3 className="font-bold text-xs mb-2">LOT별 출고 내역</h3><table className="w-full border-collapse text-xs"><thead><tr>{['품목코드','LOT 번호','출고수량'].map(h=><th key={h} className={labelClass}>{h}</th>)}</tr></thead><tbody>{request?.items.flatMap(item=>item.lots.map(lot=><tr key={lot.detailId}><td className={cellClass}>{item.sku}</td><td className={cellClass}>{lot.lotNo}</td><td className={cellClass}>{lot.deductedQty.toLocaleString()}</td></tr>))}</tbody></table></section>}
          {!isCreate && request && <section className="mt-6"><h3 className="font-bold text-xs mb-2">결재 이력</h3><table className="w-full border-collapse text-xs"><thead><tr>{['처리 내용','처리자','처리일시','의견'].map(h=><th key={h} className={labelClass}>{h}</th>)}</tr></thead><tbody><tr><td className={cellClass}>기안</td><td className={cellClass}>{requesterName}</td><td className={cellClass}>{formatDateTime(request.requestedAt)}</td><td className={cellClass}>—</td></tr>{(request.status==='APPROVED'||request.status==='REJECTED')&&<tr><td className={cellClass}>{request.status==='APPROVED'?'승인':'반려'}</td><td className={cellClass}>{request.approverName??'—'}</td><td className={cellClass}>{formatDateTime(request.approvalActedAt??request.approvedAt)}</td><td className={cellClass}>{request.approvalComment??'—'}</td></tr>}</tbody></table></section>}
          {isCreate && <p className="no-print mt-4 text-xs text-slate-500">승인 시 가용재고를 재검증하고 즉시 차감합니다. 유효기간 경과 LOT는 제외됩니다.</p>}
          <DocumentFinish approved={approved} kind="출고" date={request?.approvedAt}/>

        </div>
      </div>
    </div>
  );
};