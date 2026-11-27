import React, { useEffect, useMemo, useState } from 'react';
import { Edit2, Plus, Search } from 'lucide-react';
import { Modal } from '../components/common/Modal';
import { Pagination } from '../components/common/Pagination';
import { StatusBadge } from '../components/common/StatusBadge';
import { NAV_ITEMS } from '../components/layout/Sidebar';
import { erpService, getRoleLabel } from '../services/erpService';
import {
  AuditLogRecord,
  Department,
  MenuKey,
  RolePermissionPolicy,
  RoleType,
  TeamName,
  User,
} from '../types/erp';

interface SystemAdminViewProps {
  user: User;
  onNotify: (type: 'success' | 'error', text: string) => void;
  onDataChanged: () => void;
}

const TEAMS: TeamName[] = ['생활용품사업팀', '화장품사업팀', '건강식품사업팀', '전사운영팀'];
const ROLES: RoleType[] = ['GENERAL_STAFF', 'DEPT_MANAGER', 'EXECUTIVE', 'SYSTEM_ADMIN'];

export const SystemAdminView: React.FC<SystemAdminViewProps> = ({
  user,
  onNotify,
  onDataChanged,
}) => {
  const [tab, setTab] = useState<'users' | 'departments' | 'roles' | 'audit'>('users');
  const [users, setUsers] = useState<User[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [policies, setPolicies] = useState<RolePermissionPolicy[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);

  const [search, setSearch] = useState('');
  const [auditPage, setAuditPage] = useState(1);
  const auditPageSize = 12;

  const [userModalOpen, setUserModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [userForm, setUserForm] = useState({
    employeeNo: '',
    name: '',
    email: '',
    password: '',
    role: 'GENERAL_STAFF' as RoleType,
    department: '생활용품사업팀' as TeamName,
    position: '사원',
    phone: '',
    status: 'ACTIVE' as 'ACTIVE' | 'INACTIVE',
  });

  const [deptModalOpen, setDeptModalOpen] = useState(false);
  const [editingDept, setEditingDept] = useState<Department | null>(null);
  const [deptForm, setDeptForm] = useState({
    code: '',
    name: '생활용품사업팀' as TeamName,
    managerName: '',
    location: '',
    description: '',
    memberCount: 5,
  });

  const loadAll = async () => {
    const res = await erpService.getSystemData();
    setUsers(res.data.users);
    setDepartments(res.data.departments);
    setPolicies(res.data.rolePolicies);
    setAuditLogs(res.data.auditLogs);
  };

  useEffect(() => {
    loadAll();
  }, []);

  useEffect(() => {
    setAuditPage(1);
  }, [search, tab]);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter(
      (u) =>
        !q ||
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.employeeNo.toLowerCase().includes(q) ||
        u.department.toLowerCase().includes(q)
    );
  }, [users, search]);

  const filteredAuditLogs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return auditLogs.filter(
      (a) =>
        !q ||
        a.actorName.toLowerCase().includes(q) ||
        a.module.toLowerCase().includes(q) ||
        a.action.toLowerCase().includes(q) ||
        a.target.toLowerCase().includes(q) ||
        a.detail.toLowerCase().includes(q)
    );
  }, [auditLogs, search]);

  const pagedAudits = filteredAuditLogs.slice(
    (auditPage - 1) * auditPageSize,
    auditPage * auditPageSize
  );

  const openNewUserModal = () => {
    setEditingUser(null);
    setUserForm({
      employeeNo: `EMP-2026-${Math.floor(100 + Math.random() * 899)}`,
      name: '',
      email: '',
      password: 'stockon1234',
      role: 'GENERAL_STAFF',
      department: '생활용품사업팀',
      position: '사원',
      phone: '010-',
      status: 'ACTIVE',
    });
    setUserModalOpen(true);
  };

  const openEditUserModal = (target: User) => {
    setEditingUser(target);
    setUserForm({
      employeeNo: target.employeeNo,
      name: target.name,
      email: target.email,
      password: '',
      role: target.role,
      department: target.department,
      position: target.position,
      phone: target.phone,
      status: target.status,
    });
    setUserModalOpen(true);
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await erpService.saveUser(
        {
          id: editingUser?.id,
          ...userForm,
        },
        user
      );
      onNotify('success', res.message || '사원 계정이 저장되었습니다.');
      setUserModalOpen(false);
      await loadAll();
      onDataChanged();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : '계정 저장에 실패했습니다.');
    }
  };

  const openEditDeptModal = (d: Department) => {
    setEditingDept(d);
    setDeptForm({
      code: d.code,
      name: d.name,
      managerName: d.managerName,
      location: d.location,
      description: d.description,
      memberCount: d.memberCount,
    });
    setDeptModalOpen(true);
  };

  const handleSaveDept = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await erpService.saveDepartment(
        {
          id: editingDept?.id,
          ...deptForm,
        },
        user
      );
      onNotify('success', res.message || '부서 정보가 저장되었습니다.');
      setDeptModalOpen(false);
      await loadAll();
      onDataChanged();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : '부서 저장에 실패했습니다.');
    }
  };

  const toggleMenuPermission = async (policy: RolePermissionPolicy, menuKey: MenuKey) => {
    if (policy.role === 'SYSTEM_ADMIN' && menuKey === 'system') return;
    const exists = policy.allowedMenus.includes(menuKey);
    const nextMenus = exists
      ? policy.allowedMenus.filter((m) => m !== menuKey)
      : [...policy.allowedMenus, menuKey];
    try {
      const res = await erpService.updateRolePolicy(
        { ...policy, allowedMenus: nextMenus },
        user
      );
      onNotify('success', res.message || '권한 정책이 업데이트되었습니다.');
      await loadAll();
      onDataChanged();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : '권한 업데이트에 실패했습니다.');
    }
  };

  const toggleCapability = async (
    policy: RolePermissionPolicy,
    field:
      | 'canManageItems'
      | 'canCreateOrder'
      | 'canApproveStep1'
      | 'canApproveFinal'
      | 'canProcessInbound'
      | 'canAdjustInventory'
      | 'teamScopedOnly'
  ) => {
    try {
      const res = await erpService.updateRolePolicy(
        { ...policy, [field]: !policy[field] },
        user
      );
      onNotify('success', res.message || '권한 정책이 업데이트되었습니다.');
      await loadAll();
      onDataChanged();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : '권한 업데이트에 실패했습니다.');
    }
  };

  return (
    <div className="space-y-3.5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 border-b border-[#D5DBE3]">
        <div className="flex items-center gap-1 overflow-x-auto">
          <button
            type="button"
            onClick={() => setTab('users')}
            className={`px-3 py-2 text-xs font-medium border-b-2 -mb-px whitespace-nowrap ${
              tab === 'users'
                ? 'border-[#1B365D] text-[#1B365D] font-semibold'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            사원 계정 ({users.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('departments')}
            className={`px-3 py-2 text-xs font-medium border-b-2 -mb-px whitespace-nowrap ${
              tab === 'departments'
                ? 'border-[#1B365D] text-[#1B365D] font-semibold'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            부서 관리 ({departments.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('roles')}
            className={`px-3 py-2 text-xs font-medium border-b-2 -mb-px whitespace-nowrap ${
              tab === 'roles'
                ? 'border-[#1B365D] text-[#1B365D] font-semibold'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            권한(RBAC) 정책
          </button>
          <button
            type="button"
            onClick={() => setTab('audit')}
            className={`px-3 py-2 text-xs font-medium border-b-2 -mb-px whitespace-nowrap ${
              tab === 'audit'
                ? 'border-[#1B365D] text-[#1B365D] font-semibold'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            감사 로그 ({auditLogs.length})
          </button>
        </div>

        {tab === 'users' && (
          <div className="pb-1.5">
            <button
              type="button"
              onClick={openNewUserModal}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-[#1B365D] text-white rounded-[3px] hover:bg-[#142947] whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>신규 사원 등록</span>
            </button>
          </div>
        )}
      </div>

      {/* TAB 1: Users */}
      {tab === 'users' && (
        <div className="bg-white border border-[#D5DBE3] rounded-[3px] overflow-hidden">
          <div className="px-3 py-2.5 bg-[#FAFBFD] border-b border-[#D5DBE3]">
            <div className="relative max-w-md">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="사번, 이름, 이메일, 부서 검색"
                className="w-full pl-8 pr-2.5 py-1.5 text-xs border border-[#CBD5E1] rounded-[3px] bg-white focus:outline-none focus:border-[#1B365D]"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-[#F4F6F9] border-b border-[#CBD5E1] text-[11px] text-slate-600">
                <tr>
                  <th className="text-left font-semibold px-3 py-2">사번</th>
                  <th className="text-left font-semibold px-3 py-2">성명 / 직급</th>
                  <th className="text-left font-semibold px-3 py-2">이메일</th>
                  <th className="text-left font-semibold px-3 py-2">소속 부서</th>
                  <th className="text-left font-semibold px-3 py-2">시스템 권한</th>
                  <th className="text-left font-semibold px-3 py-2">최근 접속</th>
                  <th className="text-left font-semibold px-3 py-2">계정상태</th>
                  <th className="text-right font-semibold px-3 py-2">수정</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E9F0]">
                {filteredUsers.map((u) => (
                  <tr key={u.id} className="hover:bg-[#F8FAFC]">
                    <td className="px-3 py-2 font-mono text-slate-600 whitespace-nowrap">
                      {u.employeeNo}
                    </td>
                    <td className="px-3 py-2 font-medium text-slate-900 whitespace-nowrap">
                      {u.name} {u.position}
                    </td>
                    <td className="px-3 py-2 font-mono text-slate-700 whitespace-nowrap">
                      {u.email}
                    </td>
                    <td className="px-3 py-2 text-slate-700 whitespace-nowrap">{u.department}</td>
                    <td className="px-3 py-2 whitespace-nowrap">
                      <StatusBadge
                        label={getRoleLabel(u.role)}
                        variant={
                          u.role === 'SYSTEM_ADMIN'
                            ? 'navy'
                            : u.role === 'EXECUTIVE'
                            ? 'blue'
                            : 'neutral'
                        }
                      />
                    </td>
                    <td className="px-3 py-2 font-mono tabular-nums text-slate-500 whitespace-nowrap">
                      {u.lastLoginAt}
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap">
                      <StatusBadge
                        label={u.status === 'ACTIVE' ? '활성' : '비활성'}
                        variant={u.status === 'ACTIVE' ? 'green' : 'red'}
                      />
                    </td>
                    <td className="px-3 py-2 text-right">
                      <button
                        type="button"
                        onClick={() => openEditUserModal(u)}
                        className="p-1 rounded-[2px] border border-[#CBD5E1] text-slate-600 hover:bg-[#F3F5F8]"
                        title="계정 수정"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: Departments */}
      {tab === 'departments' && (
        <div className="bg-white border border-[#D5DBE3] rounded-[3px] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-[#F4F6F9] border-b border-[#CBD5E1] text-[11px] text-slate-600">
                <tr>
                  <th className="text-left font-semibold px-3 py-2">부서코드</th>
                  <th className="text-left font-semibold px-3 py-2">부서명</th>
                  <th className="text-left font-semibold px-3 py-2">부서장</th>
                  <th className="text-right font-semibold px-3 py-2">정원</th>
                  <th className="text-left font-semibold px-3 py-2">근무지 / 거점</th>
                  <th className="text-left font-semibold px-3 py-2">업무 설명</th>
                  <th className="text-right font-semibold px-3 py-2">수정</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E9F0]">
                {departments.map((d) => (
                  <tr key={d.id} className="hover:bg-[#F8FAFC]">
                    <td className="px-3 py-2.5 font-mono font-semibold text-[#1B365D] whitespace-nowrap">
                      {d.code}
                    </td>
                    <td className="px-3 py-2.5 font-semibold text-slate-900 whitespace-nowrap">
                      {d.name}
                    </td>
                    <td className="px-3 py-2.5 text-slate-800 whitespace-nowrap">{d.managerName}</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-900 whitespace-nowrap">
                      {d.memberCount}명
                    </td>
                    <td className="px-3 py-2.5 text-slate-600 whitespace-nowrap">{d.location}</td>
                    <td className="px-3 py-2.5 text-slate-600">{d.description}</td>
                    <td className="px-3 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => openEditDeptModal(d)}
                        className="p-1 rounded-[2px] border border-[#CBD5E1] text-slate-600 hover:bg-[#F3F5F8]"
                        title="부서 수정"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: Role RBAC Policies */}
      {tab === 'roles' && (
        <div className="bg-white border border-[#D5DBE3] rounded-[3px] overflow-hidden">
          <div className="px-3.5 py-2.5 bg-[#FAFBFD] border-b border-[#D5DBE3]">
            <h3 className="text-xs font-bold text-slate-900">역할별 메뉴 접근 및 업무 권한 매트릭스</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-[#F4F6F9] border-b border-[#CBD5E1] text-[11px] text-slate-600">
                <tr>
                  <th className="text-left font-semibold px-3 py-2 min-w-[200px]">권한 항목</th>
                  {policies.map((p) => (
                    <th key={p.role} className="text-center font-semibold px-3 py-2 text-slate-900">
                      {p.roleLabel}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E9F0]">
                <tr className="bg-[#F8FAFC]">
                  <td colSpan={5} className="px-3 py-1.5 text-[11px] font-semibold text-slate-600">
                    메뉴 접근 권한
                  </td>
                </tr>
                {NAV_ITEMS.map((nav) => (
                  <tr key={nav.key} className="hover:bg-[#F8FAFC]">
                    <td className="px-3 py-2 text-slate-800">{nav.label}</td>
                    {policies.map((p) => (
                      <td key={p.role} className="px-3 py-2 text-center">
                        <input
                          type="checkbox"
                          checked={p.allowedMenus.includes(nav.key)}
                          disabled={p.role === 'SYSTEM_ADMIN' && nav.key === 'system'}
                          onChange={() => toggleMenuPermission(p, nav.key)}
                          className="rounded-[2px] border-[#CBD5E1]"
                        />
                      </td>
                    ))}
                  </tr>
                ))}

                <tr className="bg-[#F8FAFC]">
                  <td colSpan={5} className="px-3 py-1.5 text-[11px] font-semibold text-slate-600">
                    세부 실행 권한
                  </td>
                </tr>
                {(
                  [
                    ['canManageItems', '품목·거래처 등록/수정'],
                    ['canCreateOrder', '발주 요청서 작성'],
                    ['canApproveStep1', '부서 1차 결재 승인'],
                    ['canApproveFinal', '총괄 최종 결재 승인'],
                    ['canProcessInbound', '입고 및 LOT 등록'],
                    ['canAdjustInventory', '재고 실사 및 수량 보정'],
                    ['teamScopedOnly', '소속 사업팀 데이터로 제한'],
                  ] as const
                ).map(([field, label]) => (
                  <tr key={field} className="hover:bg-[#F8FAFC]">
                    <td className="px-3 py-2 text-slate-800">{label}</td>
                    {policies.map((p) => (
                      <td key={p.role} className="px-3 py-2 text-center">
                        <input
                          type="checkbox"
                          checked={p[field]}
                          onChange={() => toggleCapability(p, field)}
                          className="rounded-[2px] border-[#CBD5E1]"
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: Audit Logs */}
      {tab === 'audit' && (
        <div className="bg-white border border-[#D5DBE3] rounded-[3px] overflow-hidden">
          <div className="px-3 py-2.5 bg-[#FAFBFD] border-b border-[#D5DBE3]">
            <div className="relative max-w-md">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="행위자, 모듈, 액션, 대상, 상세내용 검색"
                className="w-full pl-8 pr-2.5 py-1.5 text-xs border border-[#CBD5E1] rounded-[3px] bg-white focus:outline-none focus:border-[#1B365D]"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-[#F4F6F9] border-b border-[#CBD5E1] text-[11px] text-slate-600">
                <tr>
                  <th className="text-left font-semibold px-3 py-2">발생일시</th>
                  <th className="text-left font-semibold px-3 py-2">수행자 (역할)</th>
                  <th className="text-left font-semibold px-3 py-2">모듈</th>
                  <th className="text-left font-semibold px-3 py-2">수행 액션</th>
                  <th className="text-left font-semibold px-3 py-2">대상</th>
                  <th className="text-left font-semibold px-3 py-2">상세 내역</th>
                  <th className="text-left font-semibold px-3 py-2">접속 IP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E9F0]">
                {pagedAudits.map((log) => (
                  <tr key={log.id} className="hover:bg-[#F8FAFC]">
                    <td className="px-3 py-2 font-mono tabular-nums text-slate-500 whitespace-nowrap">
                      {log.timestamp}
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap">
                      <span className="font-medium text-slate-900">{log.actorName}</span>{' '}
                      <span className="text-slate-500">({getRoleLabel(log.actorRole)})</span>
                    </td>
                    <td className="px-3 py-2 text-slate-700 whitespace-nowrap">{log.module}</td>
                    <td className="px-3 py-2 font-medium text-slate-900 whitespace-nowrap">
                      {log.action}
                    </td>
                    <td className="px-3 py-2 font-mono text-[#1B365D] whitespace-nowrap">
                      {log.target}
                    </td>
                    <td className="px-3 py-2 text-slate-600 max-w-md">{log.detail}</td>
                    <td className="px-3 py-2 font-mono text-slate-500 whitespace-nowrap">
                      {log.ipAddress}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination
            currentPage={auditPage}
            totalItems={filteredAuditLogs.length}
            pageSize={auditPageSize}
            onPageChange={setAuditPage}
          />
        </div>
      )}

      {/* User Add/Edit Modal */}
      <Modal
        isOpen={userModalOpen}
        onClose={() => setUserModalOpen(false)}
        title={editingUser ? `사원 계정 수정 — ${editingUser.name}` : '신규 사원 계정 등록'}
        maxWidthClass="max-w-lg"
        footer={
          <>
            <button
              type="button"
              onClick={() => setUserModalOpen(false)}
              className="px-3 py-1.5 text-xs font-medium border border-[#CBD5E1] rounded-[3px] bg-white text-slate-700 hover:bg-[#F3F5F8]"
            >
              취소
            </button>
            <button
              type="submit"
              form="sys-user-form"
              className="px-3.5 py-1.5 text-xs font-medium rounded-[3px] bg-[#1B365D] text-white hover:bg-[#142947]"
            >
              저장
            </button>
          </>
        }
      >
        <form id="sys-user-form" onSubmit={handleSaveUser} className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div>
            <label className="block font-medium text-slate-700 mb-1">사원번호</label>
            <input
              type="text"
              required
              value={userForm.employeeNo}
              onChange={(e) => setUserForm({ ...userForm, employeeNo: e.target.value })}
              className="w-full px-2.5 py-1.5 border border-[#CBD5E1] rounded-[3px] font-mono"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">성명</label>
            <input
              type="text"
              required
              value={userForm.name}
              onChange={(e) => setUserForm({ ...userForm, name: e.target.value })}
              className="w-full px-2.5 py-1.5 border border-[#CBD5E1] rounded-[3px]"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">사내 이메일</label>
            <input
              type="email"
              required
              value={userForm.email}
              onChange={(e) => setUserForm({ ...userForm, email: e.target.value })}
              className="w-full px-2.5 py-1.5 border border-[#CBD5E1] rounded-[3px]"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">
              비밀번호 {editingUser && '(변경 시 입력)'}
            </label>
            <input
              type="password"
              required={!editingUser}
              value={userForm.password}
              onChange={(e) => setUserForm({ ...userForm, password: e.target.value })}
              placeholder={editingUser ? '유지 시 빈칸' : '초기 비밀번호'}
              className="w-full px-2.5 py-1.5 border border-[#CBD5E1] rounded-[3px]"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">소속 부서</label>
            <select
              value={userForm.department}
              onChange={(e) => setUserForm({ ...userForm, department: e.target.value as TeamName })}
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
            <label className="block font-medium text-slate-700 mb-1">시스템 권한</label>
            <select
              value={userForm.role}
              onChange={(e) => setUserForm({ ...userForm, role: e.target.value as RoleType })}
              className="w-full px-2.5 py-1.5 border border-[#CBD5E1] rounded-[3px] bg-white"
            >
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {getRoleLabel(r)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">직급</label>
            <input
              type="text"
              required
              value={userForm.position}
              onChange={(e) => setUserForm({ ...userForm, position: e.target.value })}
              className="w-full px-2.5 py-1.5 border border-[#CBD5E1] rounded-[3px]"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">계정 상태</label>
            <select
              value={userForm.status}
              onChange={(e) =>
                setUserForm({ ...userForm, status: e.target.value as 'ACTIVE' | 'INACTIVE' })
              }
              className="w-full px-2.5 py-1.5 border border-[#CBD5E1] rounded-[3px] bg-white"
            >
              <option value="ACTIVE">활성</option>
              <option value="INACTIVE">비활성</option>
            </select>
          </div>
        </form>
      </Modal>

      {/* Dept Edit Modal */}
      <Modal
        isOpen={deptModalOpen}
        onClose={() => setDeptModalOpen(false)}
        title={`부서 정보 수정 — ${deptForm.name}`}
        maxWidthClass="max-w-lg"
        footer={
          <>
            <button
              type="button"
              onClick={() => setDeptModalOpen(false)}
              className="px-3 py-1.5 text-xs font-medium border border-[#CBD5E1] rounded-[3px] bg-white text-slate-700 hover:bg-[#F3F5F8]"
            >
              취소
            </button>
            <button
              type="submit"
              form="sys-dept-form"
              className="px-3.5 py-1.5 text-xs font-medium rounded-[3px] bg-[#1B365D] text-white hover:bg-[#142947]"
            >
              저장
            </button>
          </>
        }
      >
        <form id="sys-dept-form" onSubmit={handleSaveDept} className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-slate-700 mb-1">부서 책임자</label>
              <input
                type="text"
                required
                value={deptForm.managerName}
                onChange={(e) => setDeptForm({ ...deptForm, managerName: e.target.value })}
                className="w-full px-2.5 py-1.5 border border-[#CBD5E1] rounded-[3px]"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">부서 정원 (명)</label>
              <input
                type="number"
                min={1}
                required
                value={deptForm.memberCount}
                onChange={(e) => setDeptForm({ ...deptForm, memberCount: Number(e.target.value) })}
                className="w-full px-2.5 py-1.5 border border-[#CBD5E1] rounded-[3px] font-mono"
              />
            </div>
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">근무지 / 담당 물류센터</label>
            <input
              type="text"
              required
              value={deptForm.location}
              onChange={(e) => setDeptForm({ ...deptForm, location: e.target.value })}
              className="w-full px-2.5 py-1.5 border border-[#CBD5E1] rounded-[3px]"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">업무 설명</label>
            <textarea
              rows={2}
              required
              value={deptForm.description}
              onChange={(e) => setDeptForm({ ...deptForm, description: e.target.value })}
              className="w-full px-2.5 py-1.5 border border-[#CBD5E1] rounded-[3px]"
            />
          </div>
        </form>
      </Modal>
    </div>
  );
};
