import React, { useEffect, useMemo, useState } from 'react';
import { Edit2, Plus, QrCode, Search } from 'lucide-react';
import { BarcodeQrModal } from '../components/common/BarcodeQrModal';
import { Modal } from '../components/common/Modal';
import { Pagination } from '../components/common/Pagination';
import { StatusBadge } from '../components/common/StatusBadge';
import { erpService } from '../services/erpService';
import {
  BusinessTeam,
  Item,
  RolePermissionPolicy,
  Supplier,
  User,
} from '../types/erp';

interface ItemManagementViewProps {
  user: User;
  policy: RolePermissionPolicy;
  onNotify: (type: 'success' | 'error', text: string) => void;
  onDataChanged: () => void;
}

const TEAMS: BusinessTeam[] = [
  '생활용품사업팀',
  '화장품사업팀',
  '건강식품사업팀',
];

export const ItemManagementView: React.FC<ItemManagementViewProps> = ({
  user,
  policy,
  onNotify,
  onDataChanged,
}) => {
  const [activeTab, setActiveTab] = useState<'items' | 'suppliers'>('items');
  const [items, setItems] = useState<Item[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [search, setSearch] = useState('');
  const [teamFilter, setTeamFilter] = useState<'ALL' | BusinessTeam>('ALL');
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Item | null>(null);
  const [supplierModalOpen, setSupplierModalOpen] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState<Supplier | null>(null);
  const [qrItem, setQrItem] = useState<Item | null>(null);

  const [itemForm, setItemForm] = useState({
    sku: '',
    name: '',
    team: '생활용품사업팀' as BusinessTeam,
    category: '',
    spec: '',
    unit: 'EA',
    unitPrice: 10000,
    safetyStock: 50,
    manageExpiry: true,
    supplierId: '',
    barcode: '',
    status: 'ACTIVE' as 'ACTIVE' | 'DISCONTINUED',
  });

  const [supplierForm, setSupplierForm] = useState({
    code: '',
    name: '',
    businessNo: '',
    contactName: '',
    contactPhone: '',
    email: '',
    address: '',
    leadTimeDays: 3,
    category: '생활용품사업팀' as BusinessTeam,
    status: 'ACTIVE' as 'ACTIVE' | 'INACTIVE',
  });

  const loadAll = async () => {
    try {
      const [iRes, sRes] = await Promise.all([
        erpService.getItems(),
        erpService.getSuppliers(),
      ]);

      setItems(iRes.data ?? []);
      setSuppliers(sRes.data ?? []);
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : '품목 및 거래처 정보를 불러오지 못했습니다.'
      );
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  useEffect(() => {
    setPage(1);
  }, [activeTab, search, teamFilter]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();

    return items.filter((item) => {
      if (
        policy.teamScopedOnly &&
        user.department !== '전사운영팀' &&
        item.team !== user.department
      ) {
        return false;
      }

      if (teamFilter !== 'ALL' && item.team !== teamFilter) {
        return false;
      }

      if (!q) return true;

      return (
        (item.sku ?? '').toLowerCase().includes(q) ||
        (item.name ?? '').toLowerCase().includes(q) ||
        (item.supplierName ?? '').toLowerCase().includes(q) ||
        (item.barcode ?? '').includes(q)
      );
    });
  }, [items, search, teamFilter, policy.teamScopedOnly, user.department]);

  const filteredSuppliers = useMemo(() => {
    const q = search.trim().toLowerCase();

    return suppliers.filter((s) => {
      if (teamFilter !== 'ALL' && s.category !== teamFilter) {
        return false;
      }

      if (!q) return true;

      return (
        (s.code ?? '').toLowerCase().includes(q) ||
        (s.name ?? '').toLowerCase().includes(q) ||
        (s.contactName ?? '').toLowerCase().includes(q) ||
        (s.businessNo ?? '').includes(q)
      );
    });
  }, [suppliers, search, teamFilter]);

  const pagedItems = filteredItems.slice(
    (page - 1) * pageSize,
    page * pageSize
  );

  const pagedSuppliers = filteredSuppliers.slice(
    (page - 1) * pageSize,
    page * pageSize
  );

  const openNewItemModal = () => {
    setEditingItem(null);

    const defaultTeam =
      user.department === '전사운영팀'
        ? '생활용품사업팀'
        : (user.department as BusinessTeam);

    const defaultSup =
      suppliers.find((s) => s.category === defaultTeam) || suppliers[0];

    setItemForm({
      sku: `SKU-${Math.floor(4000 + Math.random() * 5000)}`,
      name: '',
      team: defaultTeam,
      category: '',
      spec: '',
      unit: 'EA',
      unitPrice: 10000,
      safetyStock: 50,
      manageExpiry: true,
      supplierId: defaultSup?.id ?? '',
      barcode: `8809${Math.floor(100000000 + Math.random() * 899999999)}`,
      status: 'ACTIVE',
    });

    setItemModalOpen(true);
  };

  const openEditItemModal = (item: Item) => {
    setEditingItem(item);

    setItemForm({
      sku: item.sku,
      name: item.name,
      team: item.team,
      category: item.category,
      spec: item.spec,
      unit: item.unit,
      unitPrice: item.unitPrice,
      safetyStock: item.safetyStock,
      manageExpiry: item.manageExpiry,
      supplierId: item.supplierId,
      barcode: item.barcode,
      status: item.status,
    });

    setItemModalOpen(true);
  };

  const handleSaveItem = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      const sup = suppliers.find(
        (s) => s.id === itemForm.supplierId
      );

      const res = await erpService.saveItem(
        {
          id: editingItem?.id,
          ...itemForm,
          supplierName: sup?.name || '',
        },
        user
      );

      onNotify('success', res.message || '저장되었습니다.');
      setItemModalOpen(false);

      await loadAll();
      onDataChanged();
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : '저장에 실패했습니다.'
      );
    }
  };

  const openNewSupplierModal = () => {
    setEditingSupplier(null);

    setSupplierForm({
      code: `SUP-${Math.floor(400 + Math.random() * 500)}`,
      name: '',
      businessNo: '',
      contactName: '',
      contactPhone: '',
      email: '',
      address: '',
      leadTimeDays: 3,
      category: '생활용품사업팀',
      status: 'ACTIVE',
    });

    setSupplierModalOpen(true);
  };

  const openEditSupplierModal = (sup: Supplier) => {
    setEditingSupplier(sup);

    setSupplierForm({
      code: sup.code,
      name: sup.name,
      businessNo: sup.businessNo,
      contactName: sup.contactName,
      contactPhone: sup.contactPhone,
      email: sup.email,
      address: sup.address,
      leadTimeDays: sup.leadTimeDays,
      category: sup.category as BusinessTeam,
      status: sup.status,
    });

    setSupplierModalOpen(true);
  };

  const handleSaveSupplier = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      const res = await erpService.saveSupplier(
        {
          id: editingSupplier?.id,
          ...supplierForm,
        },
        user
      );

      onNotify('success', res.message || '거래처가 저장되었습니다.');
      setSupplierModalOpen(false);

      await loadAll();
      onDataChanged();
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : '거래처 저장에 실패했습니다.'
      );
    }
  };

  return (
    <div className="space-y-3.5">
      {/* Header & Underline Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 border-b border-[#D5DBE3]">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setActiveTab('items')}
            className={`px-3 py-2 text-xs font-medium border-b-2 -mb-px whitespace-nowrap ${
              activeTab === 'items'
                ? 'border-[#1B365D] text-[#1B365D] font-semibold'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            품목 마스터 ({filteredItems.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('suppliers')}
            className={`px-3 py-2 text-xs font-medium border-b-2 -mb-px whitespace-nowrap ${
              activeTab === 'suppliers'
                ? 'border-[#1B365D] text-[#1B365D] font-semibold'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            거래처 정보 ({filteredSuppliers.length})
          </button>
        </div>

        {policy.canManageItems && (
          <div className="pb-1.5">
            <button
              type="button"
              onClick={
                activeTab === 'items'
                  ? openNewItemModal
                  : openNewSupplierModal
              }
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-[#1B365D] text-white rounded-[3px] hover:bg-[#142947] whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>
                {activeTab === 'items' ? '신규 품목 등록' : '신규 거래처 등록'}
              </span>
            </button>
          </div>
        )}
      </div>

      {/* Unified Filter + Grid Container */}
      <div className="bg-white border border-[#D5DBE3] rounded-[3px] overflow-hidden">
        <div className="px-3 py-2.5 bg-[#FAFBFD] border-b border-[#D5DBE3] flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <div className="relative flex-1 max-w-md">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />

            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                activeTab === 'items'
                  ? 'SKU, 품목명, 바코드, 주거래처 검색'
                  : '거래처코드, 상호명, 사업자번호, 담당자 검색'
              }
              className="w-full pl-8 pr-2.5 py-1.5 text-xs border border-[#CBD5E1] rounded-[3px] bg-white focus:outline-none focus:border-[#1B365D]"
            />
          </div>

          <select
            value={teamFilter}
            onChange={(e) =>
              setTeamFilter(e.target.value as 'ALL' | BusinessTeam)
            }
            className="px-2.5 py-1.5 text-xs border border-[#CBD5E1] rounded-[3px] bg-white text-slate-700 focus:outline-none focus:border-[#1B365D]"
          >
            <option value="ALL">전체 사업팀</option>

            {TEAMS.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>

        {activeTab === 'items' ? (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-[#F4F6F9] border-b border-[#CBD5E1] text-[11px] text-slate-600">
                  <tr>
                    <th className="text-left font-semibold px-3 py-2">SKU</th>
                    <th className="text-left font-semibold px-3 py-2">품목명</th>
                    <th className="text-left font-semibold px-3 py-2">규격 / 바코드</th>
                    <th className="text-left font-semibold px-3 py-2">사업팀 · 분류</th>
                    <th className="text-left font-semibold px-3 py-2">주 거래처</th>
                    <th className="text-right font-semibold px-3 py-2">단가</th>
                    <th className="text-right font-semibold px-3 py-2">안전재고</th>
                    <th className="text-left font-semibold px-3 py-2">유효기간</th>
                    <th className="text-left font-semibold px-3 py-2">상태</th>
                    <th className="text-right font-semibold px-3 py-2">관리</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-[#E5E9F0]">
                  {pagedItems.length === 0 ? (
                    <tr>
                      <td
                        colSpan={10}
                        className="px-3 py-8 text-center text-slate-500"
                      >
                        조건에 해당하는 품목이 없습니다.
                      </td>
                    </tr>
                  ) : (
                    pagedItems.map((item) => (
                      <tr key={item.id} className="hover:bg-[#F8FAFC]">
                        <td className="px-3 py-2 font-mono font-semibold text-[#1B365D] whitespace-nowrap">
                          {item.sku}
                        </td>

                        <td className="px-3 py-2 font-medium text-slate-900 whitespace-nowrap">
                          {item.name}
                        </td>

                        <td className="px-3 py-2 text-[11px] text-slate-500 whitespace-nowrap">
                          {item.spec} ·{' '}
                          <span className="font-mono">{item.barcode}</span>
                        </td>

                        <td className="px-3 py-2 text-slate-600 whitespace-nowrap">
                          {item.team} · {item.category}
                        </td>

                        <td className="px-3 py-2 text-slate-700 whitespace-nowrap">
                          {item.supplierName}
                        </td>

                        <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-900 whitespace-nowrap">
                          {item.unitPrice.toLocaleString()}원
                        </td>

                        <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                          {item.safetyStock} {item.unit}
                        </td>

                        <td className="px-3 py-2 whitespace-nowrap text-slate-600">
                          {item.manageExpiry ? '관리대상' : '비대상'}
                        </td>

                        <td className="px-3 py-2 whitespace-nowrap">
                          <StatusBadge
                            label={item.status === 'ACTIVE' ? '취급중' : '단종'}
                            variant={
                              item.status === 'ACTIVE' ? 'green' : 'neutral'
                            }
                          />
                        </td>

                        <td className="px-3 py-2 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => setQrItem(item)}
                              title="QR/바코드 보기"
                              className="p-1 rounded-[2px] border border-[#CBD5E1] text-slate-600 hover:bg-[#F3F5F8]"
                            >
                              <QrCode className="w-3.5 h-3.5" />
                            </button>

                            {policy.canManageItems && (
                              <button
                                type="button"
                                onClick={() => openEditItemModal(item)}
                                title="품목 수정"
                                className="p-1 rounded-[2px] border border-[#CBD5E1] text-slate-600 hover:bg-[#F3F5F8]"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <Pagination
              currentPage={page}
              totalItems={filteredItems.length}
              pageSize={pageSize}
              onPageChange={setPage}
            />
          </>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-[#F4F6F9] border-b border-[#CBD5E1] text-[11px] text-slate-600">
                  <tr>
                    <th className="text-left font-semibold px-3 py-2">코드</th>
                    <th className="text-left font-semibold px-3 py-2">거래처명</th>
                    <th className="text-left font-semibold px-3 py-2">사업자번호 · 주소</th>
                    <th className="text-left font-semibold px-3 py-2">담당 사업팀</th>
                    <th className="text-left font-semibold px-3 py-2">담당자 / 연락처</th>
                    <th className="text-right font-semibold px-3 py-2">리드타임</th>
                    <th className="text-left font-semibold px-3 py-2">상태</th>
                    {policy.canManageItems && (
                      <th className="text-right font-semibold px-3 py-2">수정</th>
                    )}
                  </tr>
                </thead>

                <tbody className="divide-y divide-[#E5E9F0]">
                  {pagedSuppliers.length === 0 ? (
                    <tr>
                      <td
                        colSpan={policy.canManageItems ? 8 : 7}
                        className="px-3 py-8 text-center text-slate-500"
                      >
                        등록된 거래처가 없습니다.
                      </td>
                    </tr>
                  ) : (
                    pagedSuppliers.map((sup) => (
                      <tr key={sup.id || sup.code} className="hover:bg-[#F8FAFC]">
                        <td className="px-3 py-2 font-mono font-semibold text-[#1B365D] whitespace-nowrap">
                          {sup.code}
                        </td>

                        <td className="px-3 py-2 font-medium text-slate-900 whitespace-nowrap">
                          {sup.name}
                        </td>

                        <td className="px-3 py-2 text-[11px] text-slate-500">
                          <span className="font-mono">{sup.businessNo || '-'}</span>
                          {' · '}
                          {sup.address || '-'}
                        </td>

                        <td className="px-3 py-2 text-slate-600 whitespace-nowrap">
                          {sup.category || '-'}
                        </td>

                        <td className="px-3 py-2 whitespace-nowrap">
                          <span className="text-slate-900">
                            {sup.contactName || '-'}
                          </span>{' '}
                          <span className="text-[11px] text-slate-500 font-mono">
                            ({sup.contactPhone || '-'})
                          </span>
                        </td>

                        <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-800 whitespace-nowrap">
                          {sup.leadTimeDays ?? '-'}
                          {sup.leadTimeDays != null ? '일' : ''}
                        </td>

                        <td className="px-3 py-2 whitespace-nowrap">
                          <StatusBadge
                            label={sup.status === 'ACTIVE' ? '거래중' : '중지'}
                            variant={
                              sup.status === 'ACTIVE' ? 'green' : 'neutral'
                            }
                          />
                        </td>

                        {policy.canManageItems && (
                          <td className="px-3 py-2 text-right">
                            <button
                              type="button"
                              onClick={() => openEditSupplierModal(sup)}
                              className="p-1 rounded-[2px] border border-[#CBD5E1] text-slate-600 hover:bg-[#F3F5F8]"
                              title="거래처 수정"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        )}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <Pagination
              currentPage={page}
              totalItems={filteredSuppliers.length}
              pageSize={pageSize}
              onPageChange={setPage}
            />
          </>
        )}
      </div>

      {/* Item Add/Edit Modal */}
      <Modal
        isOpen={itemModalOpen}
        onClose={() => setItemModalOpen(false)}
        title={editingItem ? `품목 수정 (${editingItem.sku})` : '신규 품목 등록'}
        subtitle="품목 기준정보 및 안전재고 정책을 관리합니다."
        footer={
          <>
            <button
              type="button"
              onClick={() => setItemModalOpen(false)}
              className="px-3 py-1.5 text-xs font-medium border border-[#CBD5E1] rounded-[3px] bg-white text-slate-700 hover:bg-[#F3F5F8]"
            >
              취소
            </button>

            <button
              type="submit"
              form="item-form"
              className="px-3.5 py-1.5 text-xs font-medium rounded-[3px] bg-[#1B365D] text-white hover:bg-[#142947]"
            >
              저장
            </button>
          </>
        }
      >
        <form
          id="item-form"
          onSubmit={handleSaveItem}
          className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs"
        >
          <div>
            <label className="block font-medium text-slate-700 mb-1">
              SKU 코드
            </label>
            <input
              type="text"
              required
              disabled={Boolean(editingItem)}
              value={itemForm.sku}
              onChange={(e) =>
                setItemForm({ ...itemForm, sku: e.target.value })
              }
              className="w-full px-2.5 py-1.5 border border-[#CBD5E1] rounded-[3px] font-mono disabled:bg-slate-100"
            />
          </div>

          <div>
            <label className="block font-medium text-slate-700 mb-1">
              품목명
            </label>
            <input
              type="text"
              required
              value={itemForm.name}
              onChange={(e) =>
                setItemForm({ ...itemForm, name: e.target.value })
              }
              className="w-full px-2.5 py-1.5 border border-[#CBD5E1] rounded-[3px]"
            />
          </div>

          <div>
            <label className="block font-medium text-slate-700 mb-1">
              담당 사업팀
            </label>
            <select
              value={itemForm.team}
              onChange={(e) =>
                setItemForm({
                  ...itemForm,
                  team: e.target.value as BusinessTeam,
                })
              }
              className="w-full px-2.5 py-1.5 border border-[#CBD5E1] rounded-[3px] bg-white"
            >
              {TEAMS.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-medium text-slate-700 mb-1">
              품목 분류
            </label>
            <input
              type="text"
              required
              value={itemForm.category}
              onChange={(e) =>
                setItemForm({ ...itemForm, category: e.target.value })
              }
              placeholder="예: 스킨케어, 주방세정, 장건강"
              className="w-full px-2.5 py-1.5 border border-[#CBD5E1] rounded-[3px]"
            />
          </div>

          <div>
            <label className="block font-medium text-slate-700 mb-1">
              규격
            </label>
            <input
              type="text"
              required
              value={itemForm.spec}
              onChange={(e) =>
                setItemForm({ ...itemForm, spec: e.target.value })
              }
              placeholder="예: 500ml × 10입/BOX"
              className="w-full px-2.5 py-1.5 border border-[#CBD5E1] rounded-[3px]"
            />
          </div>

          <div>
            <label className="block font-medium text-slate-700 mb-1">
              재고 단위
            </label>
            <select
              value={itemForm.unit}
              onChange={(e) =>
                setItemForm({ ...itemForm, unit: e.target.value })
              }
              className="w-full px-2.5 py-1.5 border border-[#CBD5E1] rounded-[3px] bg-white"
            >
              <option value="EA">EA (낱개)</option>
              <option value="BOX">BOX (박스)</option>
              <option value="PACK">PACK (팩)</option>
              <option value="SET">SET (세트)</option>
            </select>
          </div>

          <div>
            <label className="block font-medium text-slate-700 mb-1">
              매입 단가 (원)
            </label>
            <input
              type="number"
              min={0}
              required
              value={itemForm.unitPrice}
              onChange={(e) =>
                setItemForm({
                  ...itemForm,
                  unitPrice: Number(e.target.value),
                })
              }
              className="w-full px-2.5 py-1.5 border border-[#CBD5E1] rounded-[3px] font-mono"
            />
          </div>

          <div>
            <label className="block font-medium text-slate-700 mb-1">
              안전재고 수량
            </label>
            <input
              type="number"
              min={0}
              required
              value={itemForm.safetyStock}
              onChange={(e) =>
                setItemForm({
                  ...itemForm,
                  safetyStock: Number(e.target.value),
                })
              }
              className="w-full px-2.5 py-1.5 border border-[#CBD5E1] rounded-[3px] font-mono"
            />
          </div>

          <div>
            <label className="block font-medium text-slate-700 mb-1">
              주 거래처
            </label>
            <select
              required
              value={itemForm.supplierId}
              onChange={(e) =>
                setItemForm({ ...itemForm, supplierId: e.target.value })
              }
              className="w-full px-2.5 py-1.5 border border-[#CBD5E1] rounded-[3px] bg-white"
            >
              {suppliers.map((s) => (
                <option key={s.id || s.code} value={s.id}>
                  {s.name} ({s.category || '-'})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-medium text-slate-700 mb-1">
              바코드 번호 (EAN-13)
            </label>
            <input
              type="text"
              required
              value={itemForm.barcode}
              onChange={(e) =>
                setItemForm({ ...itemForm, barcode: e.target.value })
              }
              className="w-full px-2.5 py-1.5 border border-[#CBD5E1] rounded-[3px] font-mono"
            />
          </div>

          <div className="flex items-center gap-2 pt-2">
            <input
              id="manage-expiry"
              type="checkbox"
              checked={itemForm.manageExpiry}
              onChange={(e) =>
                setItemForm({
                  ...itemForm,
                  manageExpiry: e.target.checked,
                })
              }
              className="rounded-[2px] border-[#CBD5E1]"
            />
            <label
              htmlFor="manage-expiry"
              className="font-medium text-slate-700"
            >
              유효기간(LOT 유통기한) 필수 관리 품목
            </label>
          </div>

          <div>
            <label className="block font-medium text-slate-700 mb-1">
              취급 상태
            </label>
            <select
              value={itemForm.status}
              onChange={(e) =>
                setItemForm({
                  ...itemForm,
                  status: e.target.value as 'ACTIVE' | 'DISCONTINUED',
                })
              }
              className="w-full px-2.5 py-1.5 border border-[#CBD5E1] rounded-[3px] bg-white"
            >
              <option value="ACTIVE">취급중</option>
              <option value="DISCONTINUED">단종</option>
            </select>
          </div>
        </form>
      </Modal>

      {/* Supplier Add/Edit Modal */}
      <Modal
        isOpen={supplierModalOpen}
        onClose={() => setSupplierModalOpen(false)}
        title={
          editingSupplier
            ? `거래처 수정 (${editingSupplier.code})`
            : '신규 거래처 등록'
        }
        subtitle="공급 거래처 및 담당자 연락 정보를 등록합니다."
        footer={
          <>
            <button
              type="button"
              onClick={() => setSupplierModalOpen(false)}
              className="px-3 py-1.5 text-xs font-medium border border-[#CBD5E1] rounded-[3px] bg-white text-slate-700 hover:bg-[#F3F5F8]"
            >
              취소
            </button>

            <button
              type="submit"
              form="supplier-form"
              className="px-3.5 py-1.5 text-xs font-medium rounded-[3px] bg-[#1B365D] text-white hover:bg-[#142947]"
            >
              저장
            </button>
          </>
        }
      >
        <form
          id="supplier-form"
          onSubmit={handleSaveSupplier}
          className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs"
        >
          <div>
            <label className="block font-medium text-slate-700 mb-1">
              거래처 코드
            </label>
            <input
              type="text"
              required
              value={supplierForm.code}
              onChange={(e) =>
                setSupplierForm({ ...supplierForm, code: e.target.value })
              }
              className="w-full px-2.5 py-1.5 border border-[#CBD5E1] rounded-[3px] font-mono"
            />
          </div>

          <div>
            <label className="block font-medium text-slate-700 mb-1">
              거래처 상호
            </label>
            <input
              type="text"
              required
              value={supplierForm.name}
              onChange={(e) =>
                setSupplierForm({ ...supplierForm, name: e.target.value })
              }
              className="w-full px-2.5 py-1.5 border border-[#CBD5E1] rounded-[3px]"
            />
          </div>

          <div>
            <label className="block font-medium text-slate-700 mb-1">
              사업자등록번호
            </label>
            <input
              type="text"
              required
              value={supplierForm.businessNo}
              onChange={(e) =>
                setSupplierForm({
                  ...supplierForm,
                  businessNo: e.target.value,
                })
              }
              placeholder="000-00-00000"
              className="w-full px-2.5 py-1.5 border border-[#CBD5E1] rounded-[3px] font-mono"
            />
          </div>

          <div>
            <label className="block font-medium text-slate-700 mb-1">
              주력 사업팀
            </label>
            <select
              value={supplierForm.category}
              onChange={(e) =>
                setSupplierForm({
                  ...supplierForm,
                  category: e.target.value as BusinessTeam,
                })
              }
              className="w-full px-2.5 py-1.5 border border-[#CBD5E1] rounded-[3px] bg-white"
            >
              {TEAMS.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-medium text-slate-700 mb-1">
              담당자명
            </label>
            <input
              type="text"
              required
              value={supplierForm.contactName}
              onChange={(e) =>
                setSupplierForm({
                  ...supplierForm,
                  contactName: e.target.value,
                })
              }
              className="w-full px-2.5 py-1.5 border border-[#CBD5E1] rounded-[3px]"
            />
          </div>

          <div>
            <label className="block font-medium text-slate-700 mb-1">
              담당자 연락처
            </label>
            <input
              type="text"
              required
              value={supplierForm.contactPhone}
              onChange={(e) =>
                setSupplierForm({
                  ...supplierForm,
                  contactPhone: e.target.value,
                })
              }
              className="w-full px-2.5 py-1.5 border border-[#CBD5E1] rounded-[3px] font-mono"
            />
          </div>

          <div>
            <label className="block font-medium text-slate-700 mb-1">
              이메일
            </label>
            <input
              type="email"
              required
              value={supplierForm.email}
              onChange={(e) =>
                setSupplierForm({ ...supplierForm, email: e.target.value })
              }
              className="w-full px-2.5 py-1.5 border border-[#CBD5E1] rounded-[3px]"
            />
          </div>

          <div>
            <label className="block font-medium text-slate-700 mb-1">
              평균 리드타임 (일)
            </label>
            <input
              type="number"
              min={1}
              required
              value={supplierForm.leadTimeDays}
              onChange={(e) =>
                setSupplierForm({
                  ...supplierForm,
                  leadTimeDays: Number(e.target.value),
                })
              }
              className="w-full px-2.5 py-1.5 border border-[#CBD5E1] rounded-[3px] font-mono"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block font-medium text-slate-700 mb-1">
              사업장 주소
            </label>
            <input
              type="text"
              required
              value={supplierForm.address}
              onChange={(e) =>
                setSupplierForm({ ...supplierForm, address: e.target.value })
              }
              className="w-full px-2.5 py-1.5 border border-[#CBD5E1] rounded-[3px]"
            />
          </div>
        </form>
      </Modal>

      {qrItem && (
        <BarcodeQrModal
          isOpen={Boolean(qrItem)}
          onClose={() => setQrItem(null)}
          title="품목 바코드 및 QR 라벨"
          codeValue={qrItem.barcode}
          sku={qrItem.sku}
          itemName={qrItem.name}
          extraMeta={`${qrItem.team} · ${qrItem.spec}`}
        />
      )}
    </div>
  );
};