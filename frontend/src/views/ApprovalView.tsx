import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Search } from 'lucide-react';
import { Modal } from '../components/common/Modal';
import { Pagination } from '../components/common/Pagination';
import { ApprovalStatusBadge, StatusBadge } from '../components/common/StatusBadge';
import { OutboundRequestDocument } from '../components/documents/OutboundRequestDocument';
import { PurchaseOrderDocument } from '../components/documents/PurchaseOrderDocument';
import { erpService, getRoleLabel } from '../services/erpService';
import {
  ApprovalStatus,
  BusinessTeam,
  EmergencyDelegation,
  InventoryLot,
  Item,
  OutboundRequest,
  PurchaseOrder,
  RolePermissionPolicy,
  Supplier,
  User,
} from '../types/erp';

function localDelegationDate(): string {
  const now = new Date();
  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0'),
  ].join('-');
}

interface ApprovalViewProps {
  user: User;
  policy: RolePermissionPolicy;
  activeDelegations: EmergencyDelegation[];
  onNotify: (type: 'success' | 'error', text: string) => void;
  onDataChanged: () => void;
}

type UnifiedApprovalDoc =
  | {
      docType: 'PO';
      id: string;
      docNo: string;
      team: BusinessTeam;
      summary: string;
      requesterName: string;
      requestDate: string;
      status: ApprovalStatus;
      raw: PurchaseOrder;
    }
  | {
      docType: 'OUTBOUND';
      id: string;
      docNo: string;
      team: BusinessTeam;
      summary: string;
      requesterName: string;
      requestDate: string;
      status: ApprovalStatus;
      raw: OutboundRequest;
    };

export const ApprovalView: React.FC<ApprovalViewProps> = ({
  user,
  policy,
  activeDelegations,
  onNotify,
  onDataChanged,
}) => {
  const [tab, setTab] = useState<'pending' | 'history' | 'delegation'>('pending');
  const [purchaseOrders, setPurchaseOrders] = useState<PurchaseOrder[]>([]);
  const [outboundRequests, setOutboundRequests] = useState<OutboundRequest[]>([]);
  const [delegations, setDelegations] = useState<EmergencyDelegation[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [lots, setLots] = useState<InventoryLot[]>([]);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'PO' | 'OUTBOUND'>('ALL');
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const [selectedDoc, setSelectedDoc] = useState<UnifiedApprovalDoc | null>(null);

  const [delegationModalOpen, setDelegationModalOpen] = useState(false);
  const [delForm, setDelForm] = useState({
    delegatorId: '',
    delegateId: '',
    startDate: localDelegationDate(),
    endDate: localDelegationDate(),
    reason: '',
    active: true,
  });

  const loadAll = async () => {
    const [poRes, outRes, delRes, sysRes, itemRes, supRes, lotRes] = await Promise.all([
      erpService.getPurchaseOrders(),
      erpService.getOutboundRequests(),
      erpService.getDelegations(),
      erpService.getSystemData(),
      erpService.getItems(),
      erpService.getSuppliers(),
      erpService.getInventoryLots(),
    ]);
    setPurchaseOrders(poRes.data);
    setOutboundRequests(outRes.data);
    setDelegations(delRes.data);
    setUsers(sysRes.data.users.filter((u) => u.status === 'ACTIVE'));
    setItems(itemRes.data.filter((i) => i.status === 'ACTIVE'));
    setSuppliers(supRes.data.filter((s) => s.status === 'ACTIVE'));
    setLots(lotRes.data.filter((l) => l.quantity > 0));
  };

  useEffect(() => {
    loadAll();
  }, []);

  useEffect(() => {
    setPage(1);
  }, [tab, search, typeFilter]);

  const hasExecDelegation = activeDelegations.some((d) => d.delegatorRole === 'EXECUTIVE');

  const canApproveDoc = (doc: UnifiedApprovalDoc): boolean => {
    if (doc.status !== 'PENDING_MANAGER' && doc.status !== 'PENDING_EXECUTIVE') return false;
    if (user.role === 'EXECUTIVE' || user.role === 'SYSTEM_ADMIN') return true;
    if (hasExecDelegation && doc.status === 'PENDING_EXECUTIVE') return true;
    if (
      user.role === 'DEPT_MANAGER' &&
      doc.status === 'PENDING_MANAGER' &&
      doc.team === user.department
    ) {
      return true;
    }
    return false;
  };

  const canSeePendingDoc = (doc: UnifiedApprovalDoc): boolean => {
    if (doc.status !== 'PENDING_MANAGER' &&
        doc.status !== 'PENDING_EXECUTIVE') return false;

    if (user.role === 'EXECUTIVE' ||
        user.role === 'SYSTEM_ADMIN') return true;

    if (hasExecDelegation &&
        doc.status === 'PENDING_EXECUTIVE') return true;

    return doc.team === user.department;
  };

  const unifiedDocs = useMemo<UnifiedApprovalDoc[]>(() => {
    const pos: UnifiedApprovalDoc[] = purchaseOrders.map((po) => ({
      docType: 'PO',
      id: po.id,
      docNo: po.poNo,
      team: po.team,
      summary: `[발주] ${po.supplierName} · ${po.lines[0]?.itemName || ''}${
        po.lines.length > 1 ? ` 외 ${po.lines.length - 1}건` : ''
      } (${po.totalAmount.toLocaleString()}원)`,
      requesterName: po.requesterName,
      requestDate: po.requestDate,
      status: po.status,
      raw: po,
    }));

    const outs: UnifiedApprovalDoc[] = outboundRequests.map((out) => ({
      docType: 'OUTBOUND',
      id: out.id,
      docNo: out.outboundNo,
      team: out.team,
      summary: `[출고] ${out.destination} · ${out.lines[0]?.itemName || ''}${
        out.lines.length > 1 ? ` 외 ${out.lines.length - 1}건` : ''
      }`,
      requesterName: out.requesterName,
      requestDate: out.requestDate,
      status: out.status,
      raw: out,
    }));

    return [...pos, ...outs].sort((a, b) => b.requestDate.localeCompare(a.requestDate));
  }, [purchaseOrders, outboundRequests]);

  const filteredDocs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return unifiedDocs.filter((doc) => {
      if (
        policy.teamScopedOnly &&
        !hasExecDelegation &&
        user.department !== '전사운영팀' &&
        doc.team !== user.department
      ) {
        return false;
      }

      const isPending = doc.status === 'PENDING_MANAGER' || doc.status === 'PENDING_EXECUTIVE';
      if (tab === 'pending' && !canSeePendingDoc(doc)) return false;
      if (tab === 'history' && isPending) return false;

      if (typeFilter !== 'ALL' && doc.docType !== typeFilter) return false;
      if (!q) return true;

      return (
        doc.docNo.toLowerCase().includes(q) ||
        doc.summary.toLowerCase().includes(q) ||
        doc.requesterName.toLowerCase().includes(q)
      );
    });
  }, [unifiedDocs, tab, typeFilter, search, policy.teamScopedOnly, hasExecDelegation, user.department, user.role]);

  const pagedDocs = filteredDocs.slice((page - 1) * pageSize, page * pageSize);
  const pendingCount = unifiedDocs.filter(
    canSeePendingDoc
  ).length;

  const handleDecision = async (decision: 'APPROVE' | 'REJECT', comment: string) => {
    if (!selectedDoc) return;
    try {
      const res = await erpService.processApproval(
        {
          docType: selectedDoc.docType,
          docId: selectedDoc.id,
          decision,
          comment,
        },
        user
      );
      onNotify('success', res.message || '결재 처리가 완료되었습니다.');
      setSelectedDoc(null);
      await loadAll();
      onDataChanged();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : '결재 처리 중 오류가 발생했습니다.');
    }
  };

  const openDelegationModal = () => {
    const execUser = user.role === 'EXECUTIVE'
      ? user
      : users.find((u) => u.role === 'EXECUTIVE') || user;
    const candidateDelegate =
      users.find((u) => u.id !== execUser.id && u.role === 'DEPT_MANAGER');
    setDelForm({
      delegatorId: execUser.id,
      delegateId: candidateDelegate?.id || '',
      startDate: localDelegationDate(),
      endDate: localDelegationDate(),
      reason: '',
      active: true,
    });
    setDelegationModalOpen(true);
  };

  const handleCreateDelegation = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await erpService.saveDelegation(delForm, user);
      onNotify('success', res.message || '비상대결이 등록되었습니다.');
      setDelegationModalOpen(false);
      await loadAll();
      onDataChanged();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : '비상대결 등록에 실패했습니다.');
    }
  };

  const handleToggleDelegation = async (id: string) => {
    try {
      const res = await erpService.toggleDelegation(id, user);
      onNotify('success', res.message || '상태가 변경되었습니다.');
      await loadAll();
      onDataChanged();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : '상태 변경에 실패했습니다.');
    }
  };

  const canManageDelegation =
    user.role === 'EXECUTIVE' || user.role === 'SYSTEM_ADMIN';

  if (selectedDoc) {
    const isDelegated = hasExecDelegation && selectedDoc.status === 'PENDING_EXECUTIVE';
    const canApprove = canApproveDoc(selectedDoc);

    if (selectedDoc.docType === 'PO') {
      return (
        <PurchaseOrderDocument
          mode="view"
          user={user}
          policy={policy}
          order={selectedDoc.raw}
          items={items}
          suppliers={suppliers}
          onBack={() => setSelectedDoc(null)}
          onNotify={onNotify}
          onSuccess={async () => {
            setSelectedDoc(null);
            await loadAll();
            onDataChanged();
          }}
          approvalControls={{
            canApprove,
            isDelegated,
            onDecision: handleDecision,
          }}
        />
      );
    }

    return (
      <OutboundRequestDocument
        mode="view"
        user={user}
        policy={policy}
        request={selectedDoc.raw}
        items={items}
        lots={lots}
        onBack={() => setSelectedDoc(null)}
        onNotify={onNotify}
        onSuccess={async () => {
          setSelectedDoc(null);
          await loadAll();
          onDataChanged();
        }}
        approvalControls={{
          canApprove,
          isDelegated,
          isFinalApproval:
            selectedDoc.status === 'PENDING_EXECUTIVE' ||
            user.role === 'EXECUTIVE' ||
            user.role === 'SYSTEM_ADMIN',
          onDecision: handleDecision,
        }}
      />
    );
  }

  return (
    <div className="space-y-3.5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 border-b border-[#D5DBE3]">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setTab('pending')}
            className={`px-3 py-2 text-xs font-medium border-b-2 -mb-px whitespace-nowrap ${
              tab === 'pending'
                ? 'border-[#1B365D] text-[#1B365D] font-semibold'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            결재 대기함 ({pendingCount})
          </button>
          <button
            type="button"
            onClick={() => setTab('history')}
            className={`px-3 py-2 text-xs font-medium border-b-2 -mb-px whitespace-nowrap ${
              tab === 'history'
                ? 'border-[#1B365D] text-[#1B365D] font-semibold'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            결재 완료·반려 내역
          </button>
          <button
            type="button"
            onClick={() => setTab('delegation')}
            className={`px-3 py-2 text-xs font-medium border-b-2 -mb-px whitespace-nowrap ${
              tab === 'delegation'
                ? 'border-[#1B365D] text-[#1B365D] font-semibold'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            비상대결 관리
          </button>
        </div>

        {tab === 'delegation' && canManageDelegation && (
          <div className="pb-1.5">
            <button
              type="button"
              onClick={openDelegationModal}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-[#1B365D] text-white rounded-[3px] hover:bg-[#142947] whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>비상대결 위임 등록</span>
            </button>
          </div>
        )}
      </div>

      {hasExecDelegation && (
        <div className="bg-[#EDF3FA] border border-[#B8CBE3] rounded-[3px] px-3.5 py-2 text-xs text-[#1B365D]">
          현재 <strong>{activeDelegations[0].delegatorName}</strong> 총괄 책임자의 비상대결 권한이 활성화되어 있습니다. 최종 결재 대기 문서에 대한 대결 승인이 가능합니다.
        </div>
      )}

      {tab === 'delegation' ? (
        <div className="bg-white border border-[#D5DBE3] rounded-[3px] overflow-hidden">
          <div className="px-3.5 py-2.5 bg-[#FAFBFD] border-b border-[#D5DBE3]">
            <h3 className="text-xs font-bold text-slate-900">비상대결 위임 현황</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-[#F4F6F9] border-b border-[#CBD5E1] text-[11px] text-slate-600">
                <tr>
                  <th className="text-left font-semibold px-3 py-2">위임자</th>
                  <th className="text-left font-semibold px-3 py-2">대결자</th>
                  <th className="text-left font-semibold px-3 py-2">대결 기간</th>
                  <th className="text-left font-semibold px-3 py-2">위임 사유</th>
                  <th className="text-left font-semibold px-3 py-2">상태</th>
                  {canManageDelegation && <th className="text-right font-semibold px-3 py-2">관리</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E9F0]">
                {delegations.map((del) => (
                  <tr key={del.id} className="hover:bg-[#F8FAFC]">
                    <td className="px-3 py-2 font-medium text-slate-900 whitespace-nowrap">
                      {del.delegatorName} ({getRoleLabel(del.delegatorRole)})
                    </td>
                    <td className="px-3 py-2 text-slate-800 whitespace-nowrap">
                      {del.delegateName} · {del.delegateDepartment}
                    </td>
                    <td className="px-3 py-2 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                      {del.startDate} ~ {del.endDate}
                    </td>
                    <td className="px-3 py-2 text-slate-700">{del.reason}</td>
                    <td className="px-3 py-2 whitespace-nowrap">
                      <StatusBadge
                        label={
                          !del.active ? '비활성' :
                          del.endDate < localDelegationDate() ? '기간 만료' :
                          del.startDate > localDelegationDate() ? '대결 예정' :
                          '대결 활성'
                        }
                        variant={
                          del.active &&
                          del.startDate <= localDelegationDate() &&
                          del.endDate >= localDelegationDate()
                            ? 'blue' : 'neutral'
                        }
                      />
                    </td>
                    {(user.role === 'SYSTEM_ADMIN' ||
                      (user.role === 'EXECUTIVE' &&
                        String(del.delegatorId) === String(user.id))) ? (
                      <td className="px-3 py-2 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleToggleDelegation(del.id)}
                          className="px-2.5 py-1 rounded-[2px] border border-[#CBD5E1] text-[11px] font-medium text-slate-700 hover:bg-[#F3F5F8]"
                        >
                          {del.active ? '대결 중지' : '대결 활성화'}
                        </button>
                      </td>
                    ) : canManageDelegation ? (
                      <td className="px-3 py-2 text-right text-slate-400">
                        관리 권한 없음
                      </td>
                    ) : null}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="bg-white border border-[#D5DBE3] rounded-[3px] overflow-hidden">
          <div className="px-3 py-2.5 bg-[#FAFBFD] border-b border-[#D5DBE3] flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <div className="relative flex-1 max-w-md">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="문서번호, 품목명, 거래처/출고처, 기안자 검색"
                className="w-full pl-8 pr-2.5 py-1.5 text-xs border border-[#CBD5E1] rounded-[3px] bg-white focus:outline-none focus:border-[#1B365D]"
              />
            </div>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as 'ALL' | 'PO' | 'OUTBOUND')}
              className="px-2.5 py-1.5 text-xs border border-[#CBD5E1] rounded-[3px] bg-white text-slate-700"
            >
              <option value="ALL">전체 문서 (발주·출고)</option>
              <option value="PO">발주 요청서</option>
              <option value="OUTBOUND">출고 요청서</option>
            </select>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-[#F4F6F9] border-b border-[#CBD5E1] text-[11px] text-slate-600">
                <tr>
                  <th className="text-left font-semibold px-3 py-2">유형</th>
                  <th className="text-left font-semibold px-3 py-2">문서번호</th>
                  <th className="text-left font-semibold px-3 py-2">사업팀</th>
                  <th className="text-left font-semibold px-3 py-2">요청 내역</th>
                  <th className="text-left font-semibold px-3 py-2">기안자</th>
                  <th className="text-left font-semibold px-3 py-2">상신일</th>
                  <th className="text-left font-semibold px-3 py-2">결재상태</th>
                  <th className="text-right font-semibold px-3 py-2">처리</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E9F0]">
                {pagedDocs.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-3 py-8 text-center text-slate-500">
                      해당하는 결재 문서가 없습니다.
                    </td>
                  </tr>
                ) : (
                  pagedDocs.map((doc) => (
                    <tr
                      key={`${doc.docType}-${doc.id}`}
                      onClick={() => setSelectedDoc(doc)}
                      className="hover:bg-[#F8FAFC] cursor-pointer"
                    >
                      <td className="px-3 py-2 whitespace-nowrap">
                        <StatusBadge
                          label={doc.docType === 'PO' ? '발주' : '출고'}
                          variant={doc.docType === 'PO' ? 'blue' : 'navy'}
                        />
                      </td>
                      <td className="px-3 py-2 font-mono font-semibold text-[#1B365D] whitespace-nowrap">
                        {doc.docNo}
                      </td>
                      <td className="px-3 py-2 text-slate-600 whitespace-nowrap">{doc.team}</td>
                      <td className="px-3 py-2 text-slate-900 font-medium">{doc.summary}</td>
                      <td className="px-3 py-2 text-slate-700 whitespace-nowrap">
                        {doc.requesterName}
                      </td>
                      <td className="px-3 py-2 font-mono tabular-nums text-slate-500 whitespace-nowrap">
                        {doc.requestDate}
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap">
                        <ApprovalStatusBadge status={doc.status} />
                      </td>
                      <td className="px-3 py-2 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedDoc(doc);
                          }}
                          className={`px-2.5 py-1 rounded-[2px] text-[11px] font-medium ${
                            canApproveDoc(doc)
                              ? 'bg-[#1B365D] text-white hover:bg-[#142947]'
                              : 'border border-[#CBD5E1] text-slate-700 hover:bg-[#F3F5F8]'
                          }`}
                        >
                          {canApproveDoc(doc) ? '결재 검토' : '문서 보기'}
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
            totalItems={filteredDocs.length}
            pageSize={pageSize}
            onPageChange={setPage}
          />
        </div>
      )}

      {/* Delegation Modal */}
      <Modal
        isOpen={delegationModalOpen}
        onClose={() => setDelegationModalOpen(false)}
        title="비상대결 위임 등록"
        subtitle="결재권자 부재 시 대결자가 최종 승인 권한을 대행할 수 있습니다."
        maxWidthClass="max-w-lg"
        footer={
          <>
            <button
              type="button"
              onClick={() => setDelegationModalOpen(false)}
              className="px-3 py-1.5 text-xs font-medium border border-[#CBD5E1] rounded-[3px] bg-white text-slate-700 hover:bg-[#F3F5F8]"
            >
              취소
            </button>
            <button
              type="submit"
              form="delegation-form"
              className="px-3.5 py-1.5 text-xs font-medium rounded-[3px] bg-[#1B365D] text-white hover:bg-[#142947]"
            >
              위임 등록
            </button>
          </>
        }
      >
        <form id="delegation-form" onSubmit={handleCreateDelegation} className="space-y-3 text-xs">
          <div>
            <label className="block font-medium text-slate-700 mb-1">위임자 (원 결재권자)</label>
            <select
              value={delForm.delegatorId}
              onChange={(e) => setDelForm({ ...delForm, delegatorId: e.target.value })}
              className="w-full px-2.5 py-1.5 border border-[#CBD5E1] rounded-[3px] bg-white"
            >
              {users
                .filter((u) =>
                  u.role === 'EXECUTIVE' &&
                  (user.role === 'SYSTEM_ADMIN' ||
                   String(u.id) === String(user.id))
                )
                .map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} ({u.department} · {getRoleLabel(u.role)})
                  </option>
                ))}
            </select>
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">대결자 (권한 수임자)</label>
            <select
              value={delForm.delegateId}
              onChange={(e) => setDelForm({ ...delForm, delegateId: e.target.value })}
              className="w-full px-2.5 py-1.5 border border-[#CBD5E1] rounded-[3px] bg-white"
            >
              {users.filter((u) =>
                u.role === 'DEPT_MANAGER' &&
                String(u.id) !== String(delForm.delegatorId)
              ).map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} ({u.department} · {getRoleLabel(u.role)})
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-slate-700 mb-1">시작일</label>
              <input
                type="date"
                required
                value={delForm.startDate}
                onChange={(e) => setDelForm({ ...delForm, startDate: e.target.value })}
                className="w-full px-2.5 py-1.5 border border-[#CBD5E1] rounded-[3px] font-mono"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">종료일</label>
              <input
                type="date"
                required
                value={delForm.endDate}
                onChange={(e) => setDelForm({ ...delForm, endDate: e.target.value })}
                className="w-full px-2.5 py-1.5 border border-[#CBD5E1] rounded-[3px] font-mono"
              />
            </div>
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">비상대결 사유</label>
            <input
              type="text"
              required
              value={delForm.reason}
              onChange={(e) => setDelForm({ ...delForm, reason: e.target.value })}
              placeholder="예: 해외 출장으로 인한 긴급 결재 대행"
              className="w-full px-2.5 py-1.5 border border-[#CBD5E1] rounded-[3px]"
            />
          </div>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={delForm.active}
              onChange={(e) => setDelForm({ ...delForm, active: e.target.checked })}
              className="rounded-[2px] border-[#CBD5E1]"
            />
            <span className="font-medium text-slate-700">등록 즉시 비상대결 활성화</span>
          </label>
        </form>
      </Modal>
    </div>
  );
};
