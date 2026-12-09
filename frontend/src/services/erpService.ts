import type { AdminUser, AdminDepartment, AdminUserInput, AdminAudit, AdminAuditPage, ApiResponse, BusinessTeam, DashboardPayload, RolePermissionPolicy, RoleType, TeamName, User } from '../types/erp';
import { API_CONFIG, API_ENDPOINTS, remoteHttpRequest, wrapResponse } from './apiClient';

export function getRoleLabel(role: RoleType): string {
  const map: Record<RoleType, string> = {
    GENERAL_STAFF: '일반사원',
    DEPT_MANAGER: '부서 관리자',
    EXECUTIVE: '총괄 책임자',
    SYSTEM_ADMIN: '시스템 관리자',
  };
  return map[role];
}

type BackendUser = {
  userId: number; departmentId: number | null; loginId: string;
  name: string; employeeNo: string; role: keyof typeof backendRoles;
};
const backendRoles = {
  ROLE_STAFF: 'GENERAL_STAFF', ROLE_MANAGER: 'DEPT_MANAGER',
  ROLE_DIRECTOR: 'EXECUTIVE', ROLE_SYS_ADMIN: 'SYSTEM_ADMIN',
} as const;
function clearAuthSession() {
  sessionStorage.removeItem('stockon_access_token');
  sessionStorage.removeItem(API_CONFIG.SESSION_KEY);
}

export const erpService = {
  // ---------------- AUTH & SESSION ----------------
  async login(loginId: string, password: string): Promise<ApiResponse<User>> {
    clearAuthSession();
    const result = await remoteHttpRequest<{ accessToken: string }>(API_ENDPOINTS.AUTH_LOGIN, {
      method: 'POST', body: JSON.stringify({ loginId: loginId.trim(), password }),
    });
    sessionStorage.setItem('stockon_access_token', result.data.accessToken);
    try {
      const user = await this.restoreSession();
      if (!user) throw new Error('사용자 인증에 실패했습니다.');
      return wrapResponse(user, result.message);
    } catch (error) {
      clearAuthSession();
      throw error;
    }
  },

  async restoreSession(): Promise<User | null> {
    if (!sessionStorage.getItem('stockon_access_token')) {
      clearAuthSession();
      return null;
    }
    try {
      const { data } = await remoteHttpRequest<BackendUser>(API_ENDPOINTS.AUTH_ME);
      let department: TeamName = '전사운영팀';
      if (data.departmentId !== null) {
        const res = await remoteHttpRequest<{ deptCode: string }>(`/departments/${data.departmentId}`);
        const teams: Record<string, BusinessTeam> = { LIVING: '생활용품사업팀', COSMETIC: '화장품사업팀', HEALTH: '건강식품사업팀' };
        department = teams[res.data.deptCode];
        if (!department) throw new Error('알 수 없는 부서입니다.');
      }
      const role = backendRoles[data.role];
      if (!role) throw new Error('알 수 없는 권한입니다.');
      const user: User = {
        id: String(data.userId), employeeNo: data.employeeNo, name: data.name,
        email: data.loginId, password: '', role, department,
        position: getRoleLabel(role), phone: '', status: 'ACTIVE', lastLoginAt: '-', createdAt: '-',
      };
      sessionStorage.setItem(API_CONFIG.SESSION_KEY, JSON.stringify(user));
      return user;
    } catch (error) {
      clearAuthSession();
      throw error;
    }
  },

  getCurrentSessionUser(): User | null {
    try {
      if (!sessionStorage.getItem('stockon_access_token')) return null;
      return JSON.parse(sessionStorage.getItem(API_CONFIG.SESSION_KEY) || 'null') as User | null;
    } catch { return null; }
  },

  async logout(_actor: User | null): Promise<ApiResponse<null>> {
    clearAuthSession();
    return wrapResponse(null);
  },

  getUserPolicy(role: RoleType): RolePermissionPolicy {
    const staff = role === 'GENERAL_STAFF';
    const manager = role === 'DEPT_MANAGER';
    const director = role === 'EXECUTIVE';
    const admin = role === 'SYSTEM_ADMIN';
    const allowedMenus: RolePermissionPolicy['allowedMenus'] = ['dashboard', 'inventory', 'items'];
    if (!admin) allowedMenus.push('purchaseOrders', 'outbound', 'history');
    if (manager || director) allowedMenus.push('approvals');
    if (manager || director) allowedMenus.push('inbound');
    if (admin) allowedMenus.push('system');
    return { role, roleLabel: getRoleLabel(role), description: getRoleLabel(role), allowedMenus,
      canManageItems: manager, canCreateOrder: staff || manager, canApproveStep1: manager,
      canApproveFinal: director, canProcessInbound: manager, canAdjustInventory: manager,
      canManageSystem: admin, teamScopedOnly: staff || manager };
  },

  async getDashboardData(_user: User): Promise<ApiResponse<DashboardPayload>> {
    return remoteHttpRequest<DashboardPayload>(API_ENDPOINTS.DASHBOARD_SUMMARY);
  },

  // ---------------- LIVE SYSTEM ADMIN ----------------
  adminUsers: () => remoteHttpRequest<AdminUser[]>(API_ENDPOINTS.SYSTEM_USERS),
  adminDepartments: () => remoteHttpRequest<AdminDepartment[]>(API_ENDPOINTS.SYSTEM_DEPARTMENTS),
  adminCreateUser: (body: AdminUserInput & {password:string}) => remoteHttpRequest<AdminUser>(API_ENDPOINTS.SYSTEM_USERS, {method:'POST', body:JSON.stringify(body)}),
  adminUpdateUser: (id:number, body:AdminUserInput) => remoteHttpRequest<AdminUser>(`/users/${id}`, {method:'PUT',body:JSON.stringify(body)}),
  adminUserStatus: (id:number,isActive:boolean) => remoteHttpRequest<AdminUser>(`/users/${id}/status`, {method:'PATCH',body:JSON.stringify({isActive})}),
  adminPassword: (id:number,password:string) => remoteHttpRequest<null>(`/users/${id}/password`, {method:'PATCH',body:JSON.stringify({password})}),
  adminDepartmentName: (id:number,deptName:string, phone: string) => remoteHttpRequest<AdminDepartment>(`/departments/${id}`, {method:'PUT',body:JSON.stringify({deptName, phone })}),
  adminDepartmentStatus: (id:number,isActive:boolean) => remoteHttpRequest<AdminDepartment>(`/departments/${id}/status`, {method:'PATCH',body:JSON.stringify({isActive})}),
  adminAudits: (filters:URLSearchParams) => remoteHttpRequest<AdminAuditPage>(`/audit-logs?${filters.toString()}`),
  adminAuditDetail: (id:number) => remoteHttpRequest<AdminAudit>(`/audit-logs/${id}`),
};
