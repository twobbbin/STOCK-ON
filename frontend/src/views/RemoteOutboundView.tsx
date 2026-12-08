import { ApprovalStatusBadge } from '../components/common/StatusBadge';
import React, {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react';

import {
  Eye,
  Plus,
  Search,
  RefreshCw,
  AlertCircle,
  Loader2,
} from 'lucide-react';

import { Pagination } from '../components/common/Pagination';

import {
  RemoteOutboundRequestDocument,
} from '../components/documents/RemoteOutboundRequestDocument';

import type {
  RemoteOutboundItemOption,
} from '../components/documents/RemoteOutboundRequestDocument';

import {
  outboundService,
} from '../services/outboundService';

import {
} from '../types/outbound';

import type {
  OutboundResponse,
  OutboundDetailResponse,
  OutboundStatus,
} from '../types/outbound';


// ======================================================
// 1. 실제 API 로그인 사용자 정보
// ======================================================

export interface RemoteOutboundUser {
  userId: number;
  departmentId: number | null;
  name: string;
  departmentName: string;

  role:
    | 'ROLE_STAFF'
    | 'ROLE_MANAGER'
    | 'ROLE_DIRECTOR'
    | 'ROLE_SYS_ADMIN';
}


// ======================================================
// 2. 컴포넌트 Props
// ======================================================

interface RemoteOutboundViewProps {
  user: RemoteOutboundUser;

  items: RemoteOutboundItemOption[];

  onNotify: (
    type: 'success' | 'error',
    text: string
  ) => void;

  onDataChanged: () => void | Promise<void>;
}

type ActiveDocument =
  | { mode: 'create' }
  | {
      mode: 'view';
      request: OutboundDetailResponse;
    }
  | null;

type StatusFilter = 'ALL' | OutboundStatus;


// ======================================================
// 3. 공통 스타일 및 상태 표시
// ======================================================


const secondaryButtonClass =
  'inline-flex items-center justify-center gap-1.5 ' +
  'px-3 py-1.5 text-xs font-medium bg-white ' +
  'border border-[#CBD5E1] rounded-[3px] ' +
  'text-slate-700 hover:bg-slate-50 ' +
  'disabled:opacity-50 disabled:cursor-not-allowed';

function formatDateTime(
  value: string | null | undefined
): string {
  if (!value) return '-';

  return value.replace('T', ' ').slice(0, 16);
}

function getErrorMessage(
  error: unknown,
  fallback: string
): string {
  return error instanceof Error
    ? error.message
    : fallback;
}

function OutboundStatusBadge({ status }: { status: OutboundStatus }) {
  return <ApprovalStatusBadge status={status} />;
}


// ======================================================
// 4. 실제 API 출고 목록 컴포넌트
// ======================================================

export const RemoteOutboundView:
  React.FC<RemoteOutboundViewProps> = ({
    user,
    items,
    onNotify,
    onDataChanged,
  }) => {

  const [requests, setRequests] =
    useState<OutboundResponse[]>([]);

  const [fromDate,setFromDate]=useState('');
  const [toDate,setToDate]=useState('');
  const [search, setSearch] =
    useState('');

  const [statusFilter, setStatusFilter] =
    useState<StatusFilter>('ALL');

  const [page, setPage] =
    useState(1);

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState<string | null>(null);

  const [openingId, setOpeningId] =
    useState<number | null>(null);

  const [activeDoc, setActiveDoc] =
    useState<ActiveDocument>(null);

  const [pageSize,setPageSize]=useState(10);


  // ====================================================
  // 5. 사용자 권한 확인
  // ====================================================

  const canAccess =
    user.role === 'ROLE_STAFF' ||
    user.role === 'ROLE_MANAGER' ||
    user.role === 'ROLE_DIRECTOR';

  const canCreate =
    (
      user.role === 'ROLE_STAFF' ||
      user.role === 'ROLE_MANAGER'
    ) &&
    user.departmentId !== null &&
    user.departmentId > 0;

  const canCancel = (
    request: OutboundDetailResponse
  ): boolean => {

    return (
      canCreate &&
      request.requesterId === user.userId &&
      request.departmentId === user.departmentId &&
      request.status === 'PENDING'
    );

  };


  // ====================================================
  // 6. 출고 목록 조회
  // ====================================================

  const loadData = useCallback(async () => {

    if (!canAccess) {
      setRequests([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {

      const response =
        await outboundService.getOutboundRequests();

      setRequests(response.data);

    } catch (error) {

      setRequests([]);

      setError(
        getErrorMessage(
          error,
          '출고 요청 목록을 조회하지 못했습니다.'
        )
      );

    } finally {

      setLoading(false);

    }

  }, [
    canAccess,
    user.userId,
    user.departmentId,
    user.role,
  ]);


  // 최초 진입 시 출고 목록 조회
  useEffect(() => {
    void loadData();
  }, [loadData]);


  // 검색 조건 변경 시 첫 페이지 이동
  useEffect(() => {
    setPage(1);
  }, [search, statusFilter, fromDate, toDate]);


  // ====================================================
  // 7. 검색 및 상태 필터
  // ====================================================

  const filteredRequests = useMemo(() => {

    const query = search.trim().toLowerCase();

    return requests.filter((request) => {
      const date = request.requestedAt.slice(0,10);
      if ((fromDate && date < fromDate) || (toDate && date > toDate)) return false;

      // 전사 조회 권한이 없는 경우 부서 확인
      if (
        user.role !== 'ROLE_DIRECTOR' &&
        request.departmentId !== user.departmentId
      ) {
        return false;
      }

      // 상태 필터
      if (
        statusFilter !== 'ALL' &&
        request.status !== statusFilter
      ) {
        return false;
      }

      // 검색어가 없으면 전체 조회
      if (!query) {
        return true;
      }

      return [
        request.requestNo,
        request.departmentName,
        request.requesterName,
        request.usagePurpose,
      ].some((value) =>
        (value ?? '')
          .toLowerCase()
          .includes(query)
      );

    });

  }, [
    requests,
    search,
    statusFilter,
    fromDate, toDate,
    user.role,
    user.departmentId,
  ]);


  // ====================================================
  // 8. 페이지네이션
  // ====================================================

  const totalPages = Math.max(
    1,
    Math.ceil(
      filteredRequests.length / pageSize
    )
  );

  const currentPage = Math.min(
    page,
    totalPages
  );

  const pagedRequests =
    filteredRequests.slice(
      (currentPage - 1) * pageSize,
      currentPage * pageSize
    );


  useEffect(() => {

    if (page > totalPages) {
      setPage(totalPages);
    }

  }, [page, totalPages]);


  // ====================================================
  // 9. 상태별 출고 요청 건수
  // ====================================================

  const summary = useMemo(() => {

    return {
      total: requests.length,

      pending: requests.filter(
        (request) =>
          request.status === 'PENDING'
      ).length,

      approved: requests.filter(
        (request) =>
          request.status === 'APPROVED'
      ).length,

      rejected: requests.filter(
        (request) =>
          request.status === 'REJECTED'
      ).length,

      cancelled: requests.filter(
        (request) =>
          request.status === 'CANCELLED'
      ).length,
    };

  }, [requests]);


  // ====================================================
  // 10. 출고 상세 요청서 조회
  // ====================================================

  const openDetail = async (
    outboundId: number
  ) => {

    if (
      openingId !== null ||
      loading
    ) {
      return;
    }

    setOpeningId(outboundId);

    try {

      const response =
        await outboundService.getOutboundDetail(
          outboundId
        );

      setActiveDoc({
        mode: 'view',
        request: response.data,
      });

    } catch (error) {

      onNotify(
        'error',
        getErrorMessage(
          error,
          '출고 요청서를 조회하지 못했습니다.'
        )
      );

    } finally {

      setOpeningId(null);

    }

  };


  // ====================================================
  // 11. 등록 및 취소 이후 화면 갱신
  // ====================================================

  const handleDocumentSuccess = async () => {

    setActiveDoc(null);

    await loadData();

    await onDataChanged();

  };


  // ====================================================
  // 12. 접근 권한 확인 화면
  // ====================================================

  if (!canAccess) {

    return (
      <div
        className="bg-white border border-[#D5DBE3]
                   rounded-[3px] p-8 text-center"
      >
        <AlertCircle
          className="w-8 h-8 mx-auto mb-3
                     text-slate-400"
        />

        <h2 className="text-sm font-bold">
          출고 기능 접근 권한이 없습니다.
        </h2>

        <p className="mt-2 text-xs text-slate-500">
          출고 업무 권한을 확인해 주세요.
        </p>
      </div>
    );

  }


  // ====================================================
  // 13. 신규 출고 요청서 화면
  // ====================================================

  if (
    activeDoc?.mode === 'create' &&
    canCreate
  ) {

    return (
      <RemoteOutboundRequestDocument
        mode="create"
        requesterName={user.name}
        canEmergency={user.role==='ROLE_STAFF'}
        departmentName={user.departmentName}
        items={items}
        onBack={() => setActiveDoc(null)}
        onNotify={onNotify}
        onSuccess={handleDocumentSuccess}
      />
    );

  }


  // ====================================================
  // 14. 기존 출고 요청서 상세 화면
  // ====================================================

  if (activeDoc?.mode === 'view') {

    return (
      <RemoteOutboundRequestDocument
        mode="view"
        request={activeDoc.request}
        canCancel={
          canCancel(activeDoc.request)
        }
        onBack={() => setActiveDoc(null)}
        onNotify={onNotify}
        onSuccess={handleDocumentSuccess}
      />
    );

  }


  // ====================================================
  // 15. 출고 목록 화면
  // ====================================================

  return (
    <div className="space-y-3.5">

      {/* 상단 제목 및 버튼 */}
      <div
        className="flex flex-col sm:flex-row
                   sm:items-center justify-between
                   gap-2 pb-3 border-b
                   border-[#D5DBE3]"
      >
        <div>
          <h2
            className="text-sm font-bold
                       text-slate-900"
          >
            출고 요청 및 자동 차감 관리
          </h2>

          <p
            className="text-[11px]
                       text-slate-500 mt-0.5"
          >
            결재 승인 시 FEFO/FIFO 기준으로
            LOT를 자동 할당하고 재고를 차감합니다.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">

          <button
            type="button"
            disabled={
              loading || openingId !== null
            }
            onClick={() => void loadData()}
            className={secondaryButtonClass}
          >
            <RefreshCw
              className={
                `w-3.5 h-3.5 ` +
                (loading ? 'animate-spin' : '')
              }
            />

            새로고침
          </button>

          {canCreate && (
            <button
              type="button"
              disabled={
                loading || openingId !== null
              }
              onClick={() =>
                setActiveDoc({
                  mode: 'create',
                })
              }
              className="inline-flex items-center
                         gap-1 px-3 py-1.5 text-xs
                         font-medium bg-[#1B365D]
                         text-white rounded-[3px]
                         hover:bg-[#142947]
                         disabled:opacity-50"
            >
              <Plus className="w-3.5 h-3.5" />

              신규 출고 요청서
            </button>
          )}

        </div>
      </div>


      {/* 상태별 요약 */}
      {!loading && !error && (
        <div
          className="grid grid-cols-2
                     md:grid-cols-5 gap-2"
        >
          {[
            {
              label: '전체 요청',
              value: summary.total,
              color: 'text-slate-900',
              status: 'ALL',
            },
            {
              label: '승인 대기',
              value: summary.pending,
              color: 'text-amber-700',
              status: 'PENDING',
            },
            {
              label: '승인 완료',
              value: summary.approved,
              color: 'text-emerald-700',
              status: 'APPROVED',
            },
            {
              label: '반려',
              value: summary.rejected,
              color: 'text-red-700',
              status: 'REJECTED',
            },
            {
              label: '취소',
              value: summary.cancelled,
              color: 'text-slate-500',
              status: 'CANCELLED',
            },
          ].map((entry) => (
            <button
              key={entry.status}
              type="button"
              onClick={() =>
                setStatusFilter(
                  entry.status as StatusFilter
                )
              }
              className={
                `bg-white border rounded-[3px] ` +
                `px-3 py-3 text-left ` +
                `hover:bg-slate-50 ` +
                (
                  statusFilter === entry.status
                    ? 'border-[#1B365D]'
                    : 'border-[#D5DBE3]'
                )
              }
            >
              <div
                className="text-[11px]
                           text-slate-500"
              >
                {entry.label}
              </div>

              <div
                className={
                  `mt-1 text-xl font-bold ` +
                  `tabular-nums ${entry.color}`
                }
              >
                {entry.value.toLocaleString()}
              </div>
            </button>
          ))}
        </div>
      )}


      {/* 조회 실패 안내 */}
      {error && (
        <div
          className="flex flex-wrap items-center
                     justify-between gap-3
                     bg-red-50 border border-red-200
                     rounded-[3px] px-4 py-3"
        >
          <div className="flex items-center gap-2">
            <AlertCircle
              className="w-4 h-4 text-red-700"
            />

            <span className="text-xs text-red-700">
              {error}
            </span>
          </div>

          <button
            type="button"
            onClick={() => void loadData()}
            className={secondaryButtonClass}
          >
            다시 시도
          </button>
        </div>
      )}


      {/* 검색 및 목록 */}
      <div
        className="bg-white border
                   border-[#D5DBE3]
                   rounded-[3px] overflow-hidden"
      >

        {/* 검색 필터 */}
        <div
          className="px-3 py-2.5 bg-[#FAFBFD]
                     border-b border-[#D5DBE3]
                     flex flex-col sm:flex-row
                     items-stretch sm:items-center
                     gap-2"
        >
          <div className="relative flex-1 max-w-md">

            <Search
              className="w-3.5 h-3.5
                         text-slate-400 absolute
                         left-2.5 top-1/2
                         -translate-y-1/2"
            />

            <input
              type="text"
              value={search}
              onChange={(event) =>
                setSearch(event.target.value)
              }
              placeholder={
                '출고번호, 부서, 출고 목적, 기안자 검색'
              }
              className="w-full pl-8 pr-2.5 py-1.5
                         text-xs border
                         border-[#CBD5E1]
                         rounded-[3px] bg-white
                         focus:outline-none
                         focus:border-[#1B365D]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1 text-xs"><label>시작일 <input type="date" className="border border-slate-300 p-1" value={fromDate} onChange={e=>setFromDate(e.target.value)}/></label><label>종료일 <input type="date" className="border border-slate-300 p-1" min={fromDate || undefined} value={toDate} onChange={e=>setToDate(e.target.value)}/></label></div>
          <select
            value={statusFilter}
            onChange={(event) =>
              setStatusFilter(
                event.target.value as StatusFilter
              )
            }
            className="px-2.5 py-1.5 text-xs
                       border border-[#CBD5E1]
                       rounded-[3px] bg-white
                       text-slate-700"
          >
            <option value="ALL">
              전체 상태
            </option>

            <option value="PENDING">
              승인 대기
            </option>

            <option value="APPROVED">
              승인 완료 (재고 차감)
            </option>

            <option value="REJECTED">
              반려
            </option>

            <option value="CANCELLED">
              취소
            </option>
          </select>
        </div>


        {/* 출고 요청 목록 테이블 */}
        <div className="overflow-x-auto">

          <table className="w-full text-xs">

            <thead
              className="bg-[#F4F6F9]
                         border-b border-[#CBD5E1]
                         text-[11px] text-slate-600"
            >
              <tr>
                <th className="text-left px-3 py-2">
                  출고번호
                </th>

                <th className="text-left px-3 py-2">
                  사업팀
                </th>

                <th className="text-left px-3 py-2">
                  출고 목적
                </th>

                <th className="text-center px-3 py-2">
                  품목 건수
                </th>

                <th className="text-left px-3 py-2">
                  기안자
                </th>

                <th className="text-left px-3 py-2">
                  요청일시
                </th>

                <th className="text-left px-3 py-2">
                  결재자
                </th>

                <th className="text-left px-3 py-2">
                  상태
                </th>

                <th className="text-right px-3 py-2">
                  문서
                </th>
              </tr>
            </thead>

            <tbody
              className="divide-y divide-[#E5E9F0]"
            >

              {/* 로딩 상태 */}
              {loading ? (
                <tr>
                  <td
                    colSpan={9}
                    className="px-3 py-10
                               text-center text-slate-500"
                  >
                    <Loader2
                      className="w-5 h-5 mx-auto
                                 mb-2 animate-spin"
                    />

                    출고 요청 목록을 불러오는 중입니다.
                  </td>
                </tr>

              ) : error ? (

                <tr>
                  <td
                    colSpan={9}
                    className="px-3 py-8
                               text-center text-slate-500"
                  >
                    출고 요청 목록을 조회할 수 없습니다.
                  </td>
                </tr>

              ) : pagedRequests.length === 0 ? (

                <tr>
                  <td
                    colSpan={9}
                    className="px-3 py-8
                               text-center text-slate-500"
                  >
                    조회된 출고 요청서가 없습니다.
                  </td>
                </tr>

              ) : (

                pagedRequests.map((request) => (

                  <tr
                    key={request.outboundId}
                    onClick={() =>
                      void openDetail(
                        request.outboundId
                      )
                    }
                    className="hover:bg-[#F8FAFC]
                               cursor-pointer"
                  >

                    <td
                      className="px-3 py-2 font-mono
                                 font-semibold
                                 text-[#1B365D]
                                 whitespace-nowrap"
                    >
                      {request.requestNo}
                    </td>

                    <td
                      className="px-3 py-2
                                 text-slate-600
                                 whitespace-nowrap"
                    >
                      {request.departmentName}
                    </td>

                    <td
                      className="px-3 py-2
                                 text-slate-700"
                    >
                      {request.usagePurpose}
                    </td>

                    <td
                      className="px-3 py-2 text-center
                                 tabular-nums"
                    >
                      {request.itemCount}건
                    </td>

                    <td
                      className="px-3 py-2
                                 whitespace-nowrap"
                    >
                      {request.requesterName}
                    </td>

                    <td
                      className="px-3 py-2 font-mono
                                 text-slate-600
                                 whitespace-nowrap"
                    >
                      {formatDateTime(
                        request.requestedAt
                      )}
                    </td>

                    <td
                      className="px-3 py-2
                                 whitespace-nowrap"
                    >
                      {request.approverName ?? '-'}
                    </td>

                    <td
                      className="px-3 py-2
                                 whitespace-nowrap"
                    >
                      <OutboundStatusBadge
                        status={request.status}
                      />
                    </td>

                    <td
                      className="px-3 py-2
                                 text-right
                                 whitespace-nowrap"
                    >
                      <button
                        type="button"
                        disabled={openingId !== null}
                        onClick={(event) => {
                          event.stopPropagation();

                          void openDetail(
                            request.outboundId
                          );
                        }}
                        className="inline-flex
                                   items-center gap-1
                                   px-2 py-1
                                   rounded-[2px]
                                   border
                                   border-[#CBD5E1]
                                   text-slate-700
                                   hover:bg-[#F3F5F8]
                                   text-[11px]
                                   font-medium
                                   disabled:opacity-50"
                      >

                        {openingId ===
                          request.outboundId ? (

                          <Loader2
                            className="w-3 h-3
                                       animate-spin"
                          />

                        ) : (

                          <Eye className="w-3 h-3" />

                        )}

                        <span>
                          {openingId ===
                            request.outboundId
                            ? '조회 중'
                            : '요청서'}
                        </span>
                      </button>
                    </td>

                  </tr>

                ))

              )}

            </tbody>
          </table>
        </div>


        {/* 페이지네이션 */}
        {!loading && !error && (
          <Pagination
            currentPage={currentPage}
            totalItems={filteredRequests.length}
            pageSize={pageSize}
            onPageChange={setPage} onPageSizeChange={setPageSize}
          />
        )}

      </div>
    </div>
  );

};