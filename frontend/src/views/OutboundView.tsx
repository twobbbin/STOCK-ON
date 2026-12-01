import React, { useEffect, useMemo, useState } from 'react';
import { Eye, Plus, Search } from 'lucide-react';

import { Pagination } from '../components/common/Pagination';
import { ApprovalStatusBadge } from '../components/common/StatusBadge';
import { OutboundRequestDocument } from '../components/documents/OutboundRequestDocument';

import { erpService } from '../services/erpService';
import { API_CONFIG } from '../services/apiClient';

import { RemoteOutboundView } from './RemoteOutboundView';

import type {
  RemoteOutboundUser,
} from './RemoteOutboundView';

import type {
  RemoteOutboundItemOption,
} from '../components/documents/RemoteOutboundRequestDocument';

import {
  ApprovalStatus,
  InventoryLot,
  Item,
  OutboundRequest,
  RolePermissionPolicy,
  User,
} from '../types/erp';


// ======================================================
// 1. 출고 화면 Props
// ======================================================

interface OutboundViewProps {
  user: User;
  policy: RolePermissionPolicy;

  onNotify: (
    type: 'success' | 'error',
    text: string
  ) => void;

  onDataChanged: () => void;

  // 실제 API 인증 연동 시 전달
  remoteUser?: RemoteOutboundUser;

  // 실제 품목 및 재고 API 연동 시 전달
  remoteItems?: RemoteOutboundItemOption[];
}


// ======================================================
// 2. 기존 Mock 출고 관리 화면
// ======================================================

const MockOutboundView: React.FC<OutboundViewProps> = ({
  user,
  policy,
  onNotify,
  onDataChanged,
}) => {

  const [requests, setRequests] =
    useState<OutboundRequest[]>([]);

  const [items, setItems] =
    useState<Item[]>([]);

  const [lots, setLots] =
    useState<InventoryLot[]>([]);

  const [search, setSearch] =
    useState('');

  const [statusFilter, setStatusFilter] =
    useState<'ALL' | ApprovalStatus>('ALL');

  const [page, setPage] =
    useState(1);

  const pageSize = 10;

  const [activeDoc, setActiveDoc] = useState<
    | { mode: 'create' }
    | { mode: 'view'; request: OutboundRequest }
    | null
  >(null);


  // ====================================================
  // 3. 기존 Mock 데이터 조회
  // ====================================================

  const loadData = async () => {

    const [outRes, itemRes, lotRes] =
      await Promise.all([
        erpService.getOutboundRequests(),
        erpService.getItems(),
        erpService.getInventoryLots(),
      ]);

    setRequests(outRes.data);

    setItems(
      itemRes.data.filter(
        (i) => i.status === 'ACTIVE'
      )
    );

    setLots(
      lotRes.data.filter(
        (l) => l.quantity > 0
      )
    );

  };


  useEffect(() => {
    loadData();
  }, []);


  useEffect(() => {
    setPage(1);
  }, [search, statusFilter]);


  // ====================================================
  // 4. 검색 및 상태 필터
  // ====================================================

  const filteredRequests = useMemo(() => {

    const q = search.trim().toLowerCase();

    return requests.filter((out) => {

      if (
        policy.teamScopedOnly &&
        user.department !== '전사운영팀' &&
        out.team !== user.department
      ) {
        return false;
      }

      if (
        statusFilter !== 'ALL' &&
        out.status !== statusFilter
      ) {
        return false;
      }

      if (!q) return true;

      return (
        out.outboundNo.toLowerCase().includes(q) ||

        out.destination.toLowerCase().includes(q) ||

        out.requesterName.toLowerCase().includes(q) ||

        out.lines.some(
          (l) =>
            l.itemName.toLowerCase().includes(q) ||
            l.sku.toLowerCase().includes(q)
        )
      );

    });

  }, [
    requests,
    search,
    statusFilter,
    policy.teamScopedOnly,
    user.department,
  ]);


  // ====================================================
  // 5. 페이지네이션
  // ====================================================

  const pagedRequests = filteredRequests.slice(
    (page - 1) * pageSize,
    page * pageSize
  );


  // ====================================================
  // 6. 기존 Mock 출고 요청서 화면
  // ====================================================

  if (activeDoc) {

    return (
      <OutboundRequestDocument
        mode={activeDoc.mode}
        user={user}
        policy={policy}

        request={
          activeDoc.mode === 'view'
            ? activeDoc.request
            : undefined
        }

        items={items}
        lots={lots}

        onBack={() => setActiveDoc(null)}

        onNotify={onNotify}

        onSuccess={async () => {
          setActiveDoc(null);

          await loadData();

          onDataChanged();
        }}
      />
    );

  }


  // ====================================================
  // 7. 기존 Mock 출고 목록 화면
  // ====================================================

  return (
    <div className="space-y-3.5">

      {/* 상단 제목 및 신규 요청서 버튼 */}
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
            전자결재 최종 승인 즉시 지정 LOT 또는
            선입선출(FEFO) 기준으로 가용 재고가
            자동 차감됩니다.
          </p>
        </div>

        <button
          type="button"

          onClick={() =>
            setActiveDoc({ mode: 'create' })
          }

          className="inline-flex items-center
                     gap-1 px-3 py-1.5 text-xs
                     font-medium bg-[#1B365D]
                     text-white rounded-[3px]
                     hover:bg-[#142947]
                     whitespace-nowrap
                     self-start sm:self-auto"
        >
          <Plus className="w-3.5 h-3.5" />

          <span>신규 출고 요청서</span>
        </button>
      </div>


      {/* 검색 및 출고 목록 */}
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

              onChange={(e) =>
                setSearch(e.target.value)
              }

              placeholder="출고번호, 출고처, 품목명, 기안자 검색"

              className="w-full pl-8 pr-2.5
                         py-1.5 text-xs border
                         border-[#CBD5E1]
                         rounded-[3px] bg-white
                         focus:outline-none
                         focus:border-[#1B365D]"
            />
          </div>

          <select
            value={statusFilter}

            onChange={(e) =>
              setStatusFilter(
                e.target.value as
                  'ALL' | ApprovalStatus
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

            <option value="PENDING_MANAGER">
              1차 결재대기
            </option>

            <option value="PENDING_EXECUTIVE">
              최종 결재대기
            </option>

            <option value="COMPLETED">
              출고완료 (재고차감)
            </option>

            <option value="REJECTED">
              반려
            </option>
          </select>
        </div>


        {/* 출고 목록 테이블 */}
        <div className="overflow-x-auto">

          <table className="w-full text-xs">

            <thead
              className="bg-[#F4F6F9]
                         border-b border-[#CBD5E1]
                         text-[11px] text-slate-600"
            >
              <tr>
                <th className="text-left font-semibold px-3 py-2">
                  출고번호
                </th>

                <th className="text-left font-semibold px-3 py-2">
                  사업팀
                </th>

                <th className="text-left font-semibold px-3 py-2">
                  출고처
                </th>

                <th className="text-left font-semibold px-3 py-2">
                  출고 목적
                </th>

                <th className="text-left font-semibold px-3 py-2">
                  출고 품목
                </th>

                <th className="text-left font-semibold px-3 py-2">
                  기안자 · 요청일
                </th>

                <th className="text-left font-semibold px-3 py-2">
                  출고희망일
                </th>

                <th className="text-left font-semibold px-3 py-2">
                  상태
                </th>

                <th className="text-right font-semibold px-3 py-2">
                  문서
                </th>
              </tr>
            </thead>


            <tbody className="divide-y divide-[#E5E9F0]">

              {pagedRequests.length === 0 ? (

                <tr>
                  <td
                    colSpan={9}

                    className="px-3 py-8
                               text-center
                               text-slate-500"
                  >
                    조회된 출고 요청서가 없습니다.
                  </td>
                </tr>

              ) : (

                pagedRequests.map((out) => (

                  <tr
                    key={out.id}

                    onClick={() =>
                      setActiveDoc({
                        mode: 'view',
                        request: out,
                      })
                    }

                    className="hover:bg-[#F8FAFC]
                               cursor-pointer"
                  >

                    <td
                      className="px-3 py-2
                                 font-mono
                                 font-semibold
                                 text-[#1B365D]
                                 whitespace-nowrap"
                    >
                      {out.outboundNo}
                    </td>

                    <td
                      className="px-3 py-2
                                 text-slate-600
                                 whitespace-nowrap"
                    >
                      {out.team}
                    </td>

                    <td
                      className="px-3 py-2
                                 font-medium
                                 text-slate-900
                                 whitespace-nowrap"
                    >
                      {out.destination}
                    </td>

                    <td
                      className="px-3 py-2
                                 text-slate-500
                                 whitespace-nowrap"
                    >
                      {out.purpose}
                    </td>

                    <td
                      className="px-3 py-2
                                 text-slate-700"
                    >
                      {out.lines[0]?.itemName}
                      {' '}
                      ({out.lines[0]?.requestedQty}
                      {out.lines[0]?.unit})

                      {out.lines.length > 1 && (
                        <span className="text-slate-500">
                          {' '}외 {out.lines.length - 1}건
                        </span>
                      )}
                    </td>

                    <td
                      className="px-3 py-2
                                 whitespace-nowrap
                                 text-slate-600"
                    >
                      {out.requesterName}
                      {' '}·{' '}

                      <span className="font-mono">
                        {out.requestDate}
                      </span>
                    </td>

                    <td
                      className="px-3 py-2
                                 font-mono
                                 tabular-nums
                                 text-slate-600
                                 whitespace-nowrap"
                    >
                      {out.desiredDate}
                    </td>

                    <td
                      className="px-3 py-2
                                 whitespace-nowrap"
                    >
                      <ApprovalStatusBadge
                        status={out.status}
                      />
                    </td>

                    <td
                      className="px-3 py-2
                                 text-right
                                 whitespace-nowrap"
                    >
                      <button
                        type="button"

                        onClick={(e) => {
                          e.stopPropagation();

                          setActiveDoc({
                            mode: 'view',
                            request: out,
                          });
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
                                   font-medium"
                      >
                        <Eye className="w-3 h-3" />

                        <span>요청서</span>
                      </button>
                    </td>

                  </tr>

                ))

              )}

            </tbody>

          </table>

        </div>


        {/* 페이지네이션 */}
        <Pagination
          currentPage={page}
          totalItems={filteredRequests.length}
          pageSize={pageSize}
          onPageChange={setPage}
        />

      </div>

    </div>
  );

};


// ======================================================
// 8. STOCK:ON 출고 화면 실행 모드 분기
// ======================================================

export const OutboundView: React.FC<OutboundViewProps> = (
  props
) => {

  // ----------------------------------------------------
  // 8-1. 기존 Mock 모드
  // ----------------------------------------------------

  if (!API_CONFIG.USE_REMOTE_API) {

    return <MockOutboundView {...props} />;

  }


  // ----------------------------------------------------
  // 8-2. 실제 API 인증 및 재고 데이터 연동 확인
  // ----------------------------------------------------

  if (
    !props.remoteUser ||
    !Array.isArray(props.remoteItems)
  ) {

    return (
      <div
        className="bg-white border
                   border-[#D5DBE3]
                   rounded-[3px] p-8"
      >

        <h2 className="text-sm font-bold text-slate-900">
          실제 출고 API 연동 준비 중
        </h2>

        <p className="mt-2 text-xs text-slate-600">
          실제 인증 및 품목·재고 데이터 연동이
          완료되지 않았습니다.
        </p>

        <div
          className="mt-4 border border-amber-200
                     bg-amber-50 rounded-[3px]
                     px-4 py-3"
        >

          <p className="text-xs font-semibold text-amber-800">
            연동 상태
          </p>

          <ul
            className="mt-2 space-y-1.5
                       text-xs text-amber-800"
          >

            <li>
              사용자 인증 정보:
              {' '}
              {props.remoteUser
                ? '전달됨'
                : '연동 필요'}
            </li>

            <li>
              품목 및 재고 정보:
              {' '}
              {Array.isArray(props.remoteItems)
                ? '전달됨'
                : '연동 필요'}
            </li>

          </ul>

        </div>

        <p className="mt-4 text-[11px] text-slate-500">
          실제 API 모드에서는 Mock 데이터를
          사용하지 않습니다.
        </p>

      </div>
    );

  }


  // ----------------------------------------------------
  // 8-3. 실제 API 출고 화면
  // ----------------------------------------------------

  return (
    <RemoteOutboundView

      key={
        `${props.remoteUser.userId}:` +
        `${props.remoteUser.departmentId}:` +
        `${props.remoteUser.role}`
      }

      user={props.remoteUser}

      items={props.remoteItems}

      onNotify={props.onNotify}

      onDataChanged={props.onDataChanged}
    />
  );

};