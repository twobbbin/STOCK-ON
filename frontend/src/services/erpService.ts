
import type { AdminUser, AdminDepartment, AdminUserInput, AdminAudit, AdminAuditPage } from '../types/erp';
import { REFERENCE_TODAY } from '../data/mockDatabase';
import {
  ApiResponse,
  ApprovalStatus,
  AuditLogRecord,
  BusinessTeam,
  Department,
  EmergencyDelegation,
  HistoryType,
  InboundRecord,
  InventoryHistoryRecord,
  InventoryLot,
  Item,
  DashboardPayload,
  OutboundLine,
  OutboundRequest,
  PurchaseOrder,
  PurchaseOrderLine,
  RolePermissionPolicy,
  RoleType,
  Supplier,
  TeamName,
  User,
} from '../types/erp';
import {
  API_CONFIG,
  API_ENDPOINTS,
  loadLocalDatabase,
  remoteHttpRequest,
  resetLocalDatabase,
  saveLocalDatabase,
  wrapResponse,
} from './apiClient';

function formatNow(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${REFERENCE_TODAY} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function formatNowSec(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${REFERENCE_TODAY} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

export function computeDaysUntil(dateStr: string | null): number | null {
  if (!dateStr) return null;
  const base = new Date(`${REFERENCE_TODAY}T00:00:00`);
  const target = new Date(`${dateStr}T00:00:00`);
  return Math.ceil((target.getTime() - base.getTime()) / (1000 * 60 * 60 * 24));
}

export function computeLotStatus(lot: InventoryLot): InventoryLot['status'] {
  if (lot.quantity <= 0) return 'DEPLETED';
  if (!lot.expiryDate) return 'NORMAL';
  const days = computeDaysUntil(lot.expiryDate);
  if (days === null) return 'NORMAL';
  if (days < 0) return 'EXPIRED';
  if (days <= 30) return 'EXPIRING_SOON';
  return 'NORMAL';
}

function appendAuditLog(
  db: ReturnType<typeof loadLocalDatabase>,
  actor: User,
  module: string,
  action: string,
  target: string,
  detail: string
) {
  const log: AuditLogRecord = {
    id: `aud-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    timestamp: formatNowSec(),
    actorId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    department: actor.department,
    module,
    action,
    target,
    detail,
    ipAddress: '10.24.16.105',
  };
  db.auditLogs.unshift(log);
}

export function getRoleLabel(role: RoleType): string {
  const map: Record<RoleType, string> = {
    GENERAL_STAFF: '일반사원',
    DEPT_MANAGER: '부서 관리자',
    EXECUTIVE: '총괄 책임자',
    SYSTEM_ADMIN: '시스템 관리자',
  };
  return map[role];
}

export function getApprovalStatusLabel(status: ApprovalStatus): string {
  const map: Record<ApprovalStatus, string> = {
    PENDING_MANAGER: '1차 결재대기',
    PENDING_EXECUTIVE: '최종 결재대기',
    APPROVED: '승인완료',
    REJECTED: '반려',
    PARTIAL_INBOUND: '부분입고',
    COMPLETED: '처리완료',
    CANCELLED: '취소',
  };
  return map[status];
}

type BackendUser = {
  userId: number;
  departmentId: number | null;
  loginId: string;
  name: string;
  employeeNo: string;
  role: keyof typeof backendRoles;
};

const backendRoles = {
  ROLE_STAFF: 'GENERAL_STAFF',
  ROLE_MANAGER: 'DEPT_MANAGER',
  ROLE_DIRECTOR: 'EXECUTIVE',
  ROLE_SYS_ADMIN: 'SYSTEM_ADMIN',
} as const;

const DEPARTMENT_TEAM_MAP: Record<number, BusinessTeam> = {
  1: '생활용품사업팀',
  2: '화장품사업팀',
  3: '건강식품사업팀',
};

function extractArrayPayload<T = Record<string, unknown>>(payload: unknown): T[] {
  if (Array.isArray(payload)) {
    return payload as T[];
  }
  if (payload && typeof payload === 'object') {
    const obj = payload as Record<string, unknown>;
    if (Array.isArray(obj.data)) return obj.data as T[];
    if (Array.isArray(obj.content)) return obj.content as T[];
    if (Array.isArray(obj.items)) return obj.items as T[];
  }
  return [];
}

function mapRemoteItem(raw: Record<string, unknown>): Item {
  const deptId = Number(raw.department_id ?? raw.departmentId ?? 1);
  const sku = String(raw.item_code ?? raw.itemCode ?? raw.sku ?? '');
  const updatedRaw = String(raw.updated_at ?? raw.updatedAt ?? REFERENCE_TODAY);
  return {
    id: String(raw.item_id ?? raw.itemId ?? raw.id ?? sku),
    sku,
    name: String(raw.item_name ?? raw.itemName ?? raw.name ?? ''),
    team: (raw.team as BusinessTeam) ?? DEPARTMENT_TEAM_MAP[deptId] ?? '생활용품사업팀',
    category: String(raw.category ?? '일반'),
    spec: String(raw.spec ?? raw.unit ?? 'EA'),
    unit: String(raw.unit ?? 'EA'),
    unitPrice: Number(raw.unit_price ?? raw.unitPrice ?? 0),
    safetyStock: Number(raw.safety_stock ?? raw.safetyStock ?? 0),
    manageExpiry: Boolean(raw.has_expiration ?? raw.hasExpiration ?? raw.manageExpiry ?? false),
    supplierId: String(raw.supplier_id ?? raw.supplierId ?? ''),
    supplierName: String(raw.supplier_name ?? raw.supplierName ?? '-'),
    barcode: String(raw.barcode ?? sku),
    status: (raw.is_active ?? raw.isActive ?? true) ? 'ACTIVE' : 'DISCONTINUED',
    updatedAt: updatedRaw.slice(0, 10),
  };
}

// 백엔드 거래처 응답을 프론트엔드 Supplier 형식으로 변환
function mapRemoteSupplier(raw: Record<string, unknown>): Supplier {
  const activeValue = raw.isActive ?? raw.is_active;

  const isActive =
    activeValue === true ||
    activeValue === 1 ||
    activeValue === '1';

  return {
    id: String(raw.supplierId ?? raw.supplier_id ?? raw.id ?? ''),
    code: String(raw.supplierCode ?? raw.supplier_code ?? raw.code ?? ''),
    name: String(raw.supplierName ?? raw.supplier_name ?? raw.name ?? ''),
    businessNo: String(raw.businessNo ?? raw.business_no ?? '-'),
    contactName: String(raw.contactName ?? raw.contact_name ?? '-'),
    contactPhone: String(raw.contactPhone ?? raw.contact_phone ?? '-'),
    email: String(raw.email ?? '-'),
    address: String(raw.address ?? '-'),
    leadTimeDays: Number(raw.leadTimeDays ?? raw.lead_time_days ?? 0),
    category: (raw.category as BusinessTeam) ?? '-',
    status: isActive ? 'ACTIVE' : 'INACTIVE',
  };
}

function mapRemoteLot(raw: Record<string, unknown>): InventoryLot & { version?: number } {
  const deptId = Number(raw.department_id ?? raw.departmentId ?? 1);
  const rawVersion = raw.version ?? raw.lot_version ?? raw.lotVersion;
  const mapped: InventoryLot & { version?: number } = {
    id: String(raw.lot_id ?? raw.lotId ?? raw.id ?? ''),
    lotNo: String(raw.lot_number ?? raw.lotNumber ?? raw.lotNo ?? ''),
    itemId: String(raw.item_id ?? raw.itemId ?? ''),
    sku: String(raw.item_code ?? raw.itemCode ?? raw.sku ?? ''),
    itemName: String(raw.item_name ?? raw.itemName ?? raw.name ?? ''),
    team: (raw.team as BusinessTeam) ?? DEPARTMENT_TEAM_MAP[deptId] ?? '생활용품사업팀',
    unit: String(raw.unit ?? 'EA'),
    quantity: Number(raw.quantity ?? raw.current_qty ?? raw.currentQty ?? 0),
    warehouseZone: String(raw.warehouse_zone ?? raw.warehouseZone ?? 'A-01-01'),
    manufacturedDate: String(raw.manufacture_date ?? raw.manufactureDate ?? raw.manufacturedDate ?? REFERENCE_TODAY),
    expiryDate: (raw.expiration_date ?? raw.expirationDate ?? raw.expiryDate ?? null) as string | null,
    inboundDate: String(raw.inbound_date ?? raw.inboundDate ?? REFERENCE_TODAY),
    poNo: String(raw.po_no ?? raw.poNo ?? '-'),
    status: 'NORMAL',
    ...(rawVersion !== undefined && rawVersion !== null ? { version: Number(rawVersion) } : {}),
  };
  mapped.status = computeLotStatus(mapped);
  return mapped;
}

function mapRemoteHistory(raw: Record<string, unknown>): InventoryHistoryRecord {
  const deptId = Number(raw.department_id ?? raw.departmentId ?? 1);
  const rawType = String(
    raw.type ?? raw.movement_type ?? raw.movementType ?? raw.history_type ?? raw.historyType ?? 'ADJUSTMENT'
  ).toUpperCase();
  const type: HistoryType =
    rawType === 'INBOUND' || rawType === 'OUTBOUND' || rawType === 'ADJUSTMENT'
      ? rawType
      : 'ADJUSTMENT';
  return {
    id: String(raw.movement_id ?? raw.movementId ?? raw.history_id ?? raw.historyId ?? raw.id ?? `hist-${Math.random()}`),
    type,
    refDocNo: String(raw.ref_doc_no ?? raw.refDocNo ?? '-'),
    team: (raw.team as BusinessTeam) ?? DEPARTMENT_TEAM_MAP[deptId] ?? '생활용품사업팀',
    sku: String(raw.item_code ?? raw.itemCode ?? raw.sku ?? ''),
    itemName: String(raw.item_name ?? raw.itemName ?? ''),
    lotNo: String(raw.lot_number ?? raw.lotNumber ?? raw.lotNo ?? '-'),
    changeQty: Number(raw.change_qty ?? raw.changeQty ?? 0),
    beforeQty: Number(raw.before_qty ?? raw.beforeQty ?? 0),
    afterQty: Number(raw.after_qty ?? raw.afterQty ?? 0),
    reason: String(raw.reason ?? ''),
    actorName: String(raw.actor_name ?? raw.actorName ?? '시스템'),
    actorRole: (raw.actor_role as RoleType) ?? 'DEPT_MANAGER',
    createdAt: String(raw.occurred_at ?? raw.occurredAt ?? raw.created_at ?? raw.createdAt ?? formatNow()),
  };
}

function clearAuthSession() {
  sessionStorage.removeItem('stockon_access_token');
  sessionStorage.removeItem(API_CONFIG.SESSION_KEY);
}

export const erpService = {
  // ---------------- AUTH & SESSION ----------------
  async login(loginId: string, password: string): Promise<ApiResponse<User>> {
    clearAuthSession();
    const result = await remoteHttpRequest<{ accessToken: string }>(API_ENDPOINTS.AUTH_LOGIN, {
      method: 'POST',
      body: JSON.stringify({ loginId: loginId.trim(), password }),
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
        const teams: Record<string, BusinessTeam> = {
          LIVING: '생활용품사업팀',
          COSMETIC: '화장품사업팀',
          HEALTH: '건강식품사업팀',
        };
        department = teams[res.data.deptCode];
        if (!department) throw new Error('알 수 없는 부서입니다.');
      }
      const role = backendRoles[data.role];
      if (!role) throw new Error('알 수 없는 권한입니다.');
      const user: User = {
        id: String(data.userId),
        employeeNo: data.employeeNo,
        name: data.name,
        email: data.loginId,
        password: '',
        role,
        department,
        position: getRoleLabel(role),
        phone: '',
        status: 'ACTIVE',
        lastLoginAt: '-',
        createdAt: '-',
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
    } catch {
      return null;
    }
  },

  async logout(_actor: User | null): Promise<ApiResponse<null>> {
    clearAuthSession();
    return wrapResponse(null);
  },

  async getDemoAccounts(): Promise<ApiResponse<User[]>> {
    const db = loadLocalDatabase();
    return wrapResponse(db.users.filter((u) => u.status === 'ACTIVE'));
  },

  async resetDemoData(): Promise<ApiResponse<null>> {
    resetLocalDatabase();
    return wrapResponse(null, '초기 데모 데이터로 복원되었습니다.');
  },

  // ---------------- RBAC & DELEGATIONS ----------------
  async getRolePolicies(): Promise<ApiResponse<RolePermissionPolicy[]>> {
    if (API_CONFIG.USE_REMOTE_API) {
      return remoteHttpRequest<RolePermissionPolicy[]>(API_ENDPOINTS.SYSTEM_ROLES);
    }
    const db = loadLocalDatabase();
    return wrapResponse(db.rolePolicies);
  },

  // ------

  getUserPolicy(role: RoleType): RolePermissionPolicy {
    const staff = role === 'GENERAL_STAFF';
    const manager = role === 'DEPT_MANAGER';
    const director = role === 'EXECUTIVE';
    const admin = role === 'SYSTEM_ADMIN';

    if (admin) {
      return {
        role,
        roleLabel: getRoleLabel(role),
        description: getRoleLabel(role),
        allowedMenus: [
          'dashboard',
          'items',
          'purchaseOrders',
          'approvals',
          'inbound',
          'outbound',
          'inventory',
          'history',
          'system',
        ],
        canManageItems: true,
        canCreateOrder: true,
        canApproveStep1: true,
        canApproveFinal: true,
        canProcessInbound: true,
        canAdjustInventory: true,
        canManageSystem: true,
        teamScopedOnly: false,
      };
    }

    const allowedMenus: RolePermissionPolicy['allowedMenus'] = ['dashboard', 'inventory', 'items'];
    if (!admin) allowedMenus.push('purchaseOrders', 'outbound', 'history');
    if (manager || director) allowedMenus.push('approvals');
    if (manager || director) allowedMenus.push('inbound');
    return {
      role,
      roleLabel: getRoleLabel(role),
      description: getRoleLabel(role),
      allowedMenus,
      canManageItems: manager,
      canCreateOrder: staff || manager,
      canApproveStep1: manager,
      canApproveFinal: director,
      canProcessInbound: manager,
      canAdjustInventory: manager,
      canManageSystem: false,
      teamScopedOnly: staff || manager,
    };
  },

  // ---------

  async getDelegations(): Promise<ApiResponse<EmergencyDelegation[]>> {
    if (API_CONFIG.USE_REMOTE_API) {
      return remoteHttpRequest<EmergencyDelegation[]>(API_ENDPOINTS.DELEGATIONS);
    }
    const db = loadLocalDatabase();
    return wrapResponse(db.delegations);
  },

  async getActiveDelegationsForUser(userId: string): Promise<EmergencyDelegation[]> {
    const now = new Date();
    const today = [
      now.getFullYear(),
      String(now.getMonth() + 1).padStart(2, '0'),
      String(now.getDate()).padStart(2, '0'),
    ].join('-');

    const response = await erpService.getDelegations();

    return response.data.filter(
      (d) =>
        d.active &&
        String(d.delegateId) === String(userId) &&
        d.startDate <= today &&
        d.endDate >= today
    );
  },

  // ---------------- DASHBOARD ----------------
  async getDashboardData(_user: User): Promise<ApiResponse<DashboardPayload>> {
    return remoteHttpRequest<DashboardPayload>(API_ENDPOINTS.DASHBOARD_SUMMARY);
  },

  // ---------------- ITEMS & SUPPLIERS ----------------
  async getItems(): Promise<ApiResponse<Item[]>> {
    if (API_CONFIG.USE_REMOTE_API) {
      const res = await remoteHttpRequest<unknown>(API_ENDPOINTS.ITEMS);
      const rawList = extractArrayPayload<Record<string, unknown>>(res);
      return wrapResponse(rawList.map(mapRemoteItem));
    }
    const db = loadLocalDatabase();
    return wrapResponse(db.items);
  },

  async saveItem(
    payload: Omit<Item, 'id' | 'updatedAt'> & { id?: string },
    actor: User
  ): Promise<ApiResponse<Item>> {
    if (API_CONFIG.USE_REMOTE_API) {
      const departmentIds: Record<BusinessTeam, number> = {
        '생활용품사업팀': 1,
        '화장품사업팀': 2,
        '건강식품사업팀': 3,
      };

      const departmentId = departmentIds[payload.team];

      if (!departmentId) {
        throw new Error('올바른 부서를 선택하세요.');
      }

      const requestBody = {
        departmentId,
        itemCode: payload.sku,
        itemName: payload.name,
        category: payload.category,
        unit: payload.unit,
        hasExpiration: payload.manageExpiry,
        safetyStock: payload.safetyStock,
        unitPrice: payload.unitPrice,
      };

      let itemId: number;
      let message: string;

      if (payload.id) {
        itemId = Number(payload.id);

        if (!Number.isInteger(itemId) || itemId <= 0) {
          throw new Error('올바르지 않은 품목 ID입니다. 품목 목록을 새로 조회하세요.');
        }

        const result = await remoteHttpRequest<Record<string, unknown>>(
          `${API_ENDPOINTS.ITEMS}/${itemId}`,
          {
            method: 'PUT',
            body: JSON.stringify(requestBody),
          }
        );

        message = result.message || '품목 정보가 수정되었습니다.';
      } else {
        const result = await remoteHttpRequest<Record<string, unknown>>(
          API_ENDPOINTS.ITEMS,
          {
            method: 'POST',
            body: JSON.stringify(requestBody),
          }
        );

        const responseBody = result as unknown as {
          itemId?: number;
          message?: string;
        };

        itemId = Number(responseBody.itemId);
        message = responseBody.message || '신규 품목이 등록되었습니다.';

        if (!Number.isInteger(itemId) || itemId <= 0) {
          throw new Error('품목 등록 응답에서 품목 ID를 확인할 수 없습니다.');
        }
      }

      const itemsResponse = await this.getItems();
      const savedItem = itemsResponse.data.find(
        (item) => Number(item.id) === itemId
      );

      if (!savedItem) {
        throw new Error('저장은 완료되었지만 품목 목록에서 확인할 수 없습니다. 목록을 새로 조회하세요.');
      }

      return wrapResponse(savedItem, message);
    }

    const db = loadLocalDatabase();
    const supplier = db.suppliers.find((s) => s.id === payload.supplierId);
    const supplierName = supplier ? supplier.name : payload.supplierName;

    if (payload.id) {
      const idx = db.items.findIndex((i) => i.id === payload.id);
      if (idx === -1) throw new Error('품목을 찾을 수 없습니다.');

      const updated: Item = {
        ...db.items[idx],
        ...payload,
        supplierName,
        updatedAt: REFERENCE_TODAY,
      };

      db.items[idx] = updated;

      appendAuditLog(
        db,
        actor,
        '품목 관리',
        '품목 정보 수정',
        updated.sku,
        `${updated.name} 수정`
      );

      saveLocalDatabase(db);
      return wrapResponse(updated, '품목 정보가 수정되었습니다.');
    } else {
      if (db.items.some((i) => i.sku.toLowerCase() === payload.sku.toLowerCase())) {
        throw new Error('이미 존재하는 SKU 코드입니다.');
      }

      const created: Item = {
        ...payload,
        id: `itm-${Date.now()}`,
        supplierName,
        updatedAt: REFERENCE_TODAY,
      };

      db.items.unshift(created);

      appendAuditLog(
        db,
        actor,
        '품목 관리',
        '신규 품목 등록',
        created.sku,
        `${created.name} 등록`
      );

      saveLocalDatabase(db);
      return wrapResponse(created, '신규 품목이 등록되었습니다.');
    }
  },

  // 수정: 백엔드 거래처 데이터를 프론트엔드 Supplier 형식으로 변환
  async getSuppliers(): Promise<ApiResponse<Supplier[]>> {
    if (API_CONFIG.USE_REMOTE_API) {
      try {
        const res = await remoteHttpRequest<unknown>(API_ENDPOINTS.SUPPLIERS);
        const rawList = extractArrayPayload<Record<string, unknown>>(res);
        const suppliers = rawList.map(mapRemoteSupplier);
        return wrapResponse(suppliers);
      } catch (error) {
        console.warn('[getSuppliers] 백엔드 API 오류:', error);
        return wrapResponse([]);
      }
    }
    const db = loadLocalDatabase();
    return wrapResponse(db.suppliers);
  },

  async saveSupplier(
    payload: Omit<Supplier, 'id'> & { id?: string },
    actor: User
  ): Promise<ApiResponse<Supplier>> {
    if (API_CONFIG.USE_REMOTE_API) {
      const { id, ...requestBody } = payload;

      if (id && !/^[1-9][0-9]*$/.test(String(id))) {
        throw new Error('유효하지 않은 거래처 ID입니다.');
      }

      const endpoint = id
        ? `${API_ENDPOINTS.SUPPLIERS}/${encodeURIComponent(id)}`
        : API_ENDPOINTS.SUPPLIERS;

      return remoteHttpRequest<Supplier>(endpoint, {
        method: id ? 'PUT' : 'POST',
        body: JSON.stringify(requestBody),
      });
    }
    const db = loadLocalDatabase();
    if (payload.id) {
      const idx = db.suppliers.findIndex((s) => s.id === payload.id);
      if (idx === -1) throw new Error('거래처를 찾을 수 없습니다.');
      const updated: Supplier = { ...db.suppliers[idx], ...payload };
      db.suppliers[idx] = updated;
      appendAuditLog(db, actor, '거래처 관리', '거래처 정보 수정', updated.code, updated.name);
      saveLocalDatabase(db);
      return wrapResponse(updated, '거래처 정보가 수정되었습니다.');
    } else {
      const created: Supplier = { ...payload, id: `sup-${Date.now()}` };
      db.suppliers.unshift(created);
      appendAuditLog(db, actor, '거래처 관리', '신규 거래처 등록', created.code, created.name);
      saveLocalDatabase(db);
      return wrapResponse(created, '신규 거래처가 등록되었습니다.');
    }
  },

  // ---------------- PURCHASE ORDERS ----------------
  async getPurchaseOrders(): Promise<ApiResponse<PurchaseOrder[]>> {
    if (API_CONFIG.USE_REMOTE_API) {
      const res = await remoteHttpRequest<unknown>(API_ENDPOINTS.PURCHASE_ORDERS);
      return wrapResponse(extractArrayPayload<PurchaseOrder>(res));
    }
    const db = loadLocalDatabase();
    return wrapResponse(db.purchaseOrders);
  },

  async createPurchaseOrder(
    payload: {
      team: BusinessTeam;
      supplierId: string;
      expectedDate: string;
      note: string;
      lines: Array<{ itemId: string; orderedQty: number }>;
    },
    actor: User
  ): Promise<ApiResponse<PurchaseOrder>> {
    if (API_CONFIG.USE_REMOTE_API) {
      if (!/^[1-9][0-9]*$/.test(String(payload.supplierId))) {
        throw new Error('실제 DB에 등록된 거래처를 선택하세요.');
      }

      if (payload.lines.some(
        (line) => !/^[1-9][0-9]*$/.test(String(line.itemId))
      )) {
        throw new Error('실제 DB에 등록된 품목을 선택하세요.');
      }

      return remoteHttpRequest<PurchaseOrder>(API_ENDPOINTS.PURCHASE_ORDERS, {
        method: 'POST',
        body: JSON.stringify({
          team: payload.team,
          supplierId: Number(payload.supplierId),
          expectedDate: payload.expectedDate,
          note: payload.note,
          lines: payload.lines.map((l) => ({
            itemId: Number(l.itemId),
            orderedQty: l.orderedQty,
          })),
        }),
      });
    }
    const db = loadLocalDatabase();
    const supplier = db.suppliers.find((s) => s.id === payload.supplierId);
    if (!supplier) throw new Error('유효한 거래처를 선택하세요.');
    if (payload.lines.length === 0) throw new Error('최소 1개 이상의 발주 품목을 추가하세요.');

    const resolvedLines: PurchaseOrderLine[] = payload.lines.map((line) => {
      const item = db.items.find((i) => i.id === line.itemId);
      if (!item) throw new Error('품목 정보를 찾을 수 없습니다.');
      if (line.orderedQty <= 0) throw new Error('발주 수량은 1 이상이어야 합니다.');
      return {
        itemId: item.id,
        sku: item.sku,
        itemName: item.name,
        unit: item.unit,
        unitPrice: item.unitPrice,
        orderedQty: line.orderedQty,
        receivedQty: 0,
      };
    });

    const totalAmount = resolvedLines.reduce(
      (sum, l) => sum + l.unitPrice * l.orderedQty,
      0
    );
    const seq = String(db.purchaseOrders.length + 12).padStart(3, '0');
    const initialStatus: ApprovalStatus =
      actor.role === 'DEPT_MANAGER' || actor.role === 'EXECUTIVE' || actor.role === 'SYSTEM_ADMIN'
        ? 'PENDING_EXECUTIVE'
        : 'PENDING_MANAGER';

    const created: PurchaseOrder = {
      id: `po-${Date.now()}`,
      poNo: `PO-202611-${seq}`,
      team: payload.team,
      supplierId: supplier.id,
      supplierName: supplier.name,
      requesterId: actor.id,
      requesterName: actor.name,
      requestDate: REFERENCE_TODAY,
      expectedDate: payload.expectedDate,
      totalAmount,
      status: initialStatus,
      note: payload.note,
      lines: resolvedLines,
      approvalHistory: [
        {
          step: 0,
          stepName: '발주 요청 상신',
          approverId: actor.id,
          approverName: actor.name,
          approverRole: actor.role,
          action: 'SUBMITTED',
          comment: payload.note || '발주 결재 요청드립니다.',
          timestamp: formatNow(),
        },
      ],
    };

    db.purchaseOrders.unshift(created);
    appendAuditLog(
      db,
      actor,
      '발주 관리',
      '발주 요청서 상신',
      created.poNo,
      `${supplier.name} / ${totalAmount.toLocaleString()}원`
    );
    saveLocalDatabase(db);
    return wrapResponse(created, `발주 요청서(${created.poNo})가 전자결재에 상신되었습니다.`);
  },

  async cancelPurchaseOrder(poId: string, actor: User): Promise<ApiResponse<PurchaseOrder>> {
    if (API_CONFIG.USE_REMOTE_API) {
      if (!/^[1-9][0-9]*$/.test(String(poId))) {
        throw new Error('유효하지 않은 발주 문서 ID입니다.');
      }

      return remoteHttpRequest<PurchaseOrder>(
        `${API_ENDPOINTS.PURCHASE_ORDERS}/${encodeURIComponent(poId)}/cancel`,
        { method: 'PATCH' }
      );
    }
    const db = loadLocalDatabase();
    const po = db.purchaseOrders.find((p) => p.id === poId);
    if (!po) throw new Error('발주서를 찾을 수 없습니다.');
    if (po.status !== 'PENDING_MANAGER' && po.status !== 'PENDING_EXECUTIVE') {
      throw new Error('결재 대기 상태의 발주서만 취소할 수 있습니다.');
    }
    po.status = 'CANCELLED';
    po.approvalHistory.push({
      step: po.approvalHistory.length,
      stepName: '상신 취소',
      approverId: actor.id,
      approverName: actor.name,
      approverRole: actor.role,
      action: 'CANCELLED',
      comment: '요청자에 의한 발주 취소',
      timestamp: formatNow(),
    });
    appendAuditLog(db, actor, '발주 관리', '발주 요청 취소', po.poNo, '상신 취소 처리');
    saveLocalDatabase(db);
    return wrapResponse(po, '발주 요청이 취소되었습니다.');
  },

  // ---------------- OUTBOUND REQUESTS ----------------
  async getOutboundRequests(): Promise<ApiResponse<OutboundRequest[]>> {
    if (API_CONFIG.USE_REMOTE_API) {
      const res = await remoteHttpRequest<unknown>(API_ENDPOINTS.OUTBOUND);
      return wrapResponse(extractArrayPayload<OutboundRequest>(res));
    }
    const db = loadLocalDatabase();
    return wrapResponse(db.outboundRequests);
  },

  async createOutboundRequest(
    payload: {
      team: BusinessTeam;
      destination: string;
      purpose: string;
      desiredDate: string;
      note: string;
      lines: Array<{ itemId: string; requestedQty: number; preferredLotId?: string }>;
    },
    actor: User
  ): Promise<ApiResponse<OutboundRequest>> {
    const db = loadLocalDatabase();
    if (!payload.destination.trim()) throw new Error('출고처(수요처)를 입력하세요.');
    if (payload.lines.length === 0) throw new Error('출고 품목을 1개 이상 선택하세요.');

    const resolvedLines: OutboundLine[] = payload.lines.map((line) => {
      const item = db.items.find((i) => i.id === line.itemId);
      if (!item) throw new Error('품목을 찾을 수 없습니다.');
      if (line.requestedQty <= 0) throw new Error('출고 수량은 1 이상이어야 합니다.');

      const available = db.lots
        .filter((l) => l.itemId === item.id && l.quantity > 0)
        .reduce((sum, l) => sum + l.quantity, 0);

      if (line.requestedQty > available) {
        throw new Error(`${item.name}의 가용 재고(${available}${item.unit})가 부족합니다.`);
      }

      const preferredLot = line.preferredLotId
        ? db.lots.find((l) => l.id === line.preferredLotId)
        : undefined;

      return {
        itemId: item.id,
        sku: item.sku,
        itemName: item.name,
        unit: item.unit,
        requestedQty: line.requestedQty,
        preferredLotId: preferredLot?.id,
        preferredLotNo: preferredLot?.lotNo,
      };
    });

    const seq = String(db.outboundRequests.length + 15).padStart(3, '0');
    const initialStatus: ApprovalStatus =
      actor.role === 'DEPT_MANAGER' || actor.role === 'EXECUTIVE' || actor.role === 'SYSTEM_ADMIN'
        ? 'PENDING_EXECUTIVE'
        : 'PENDING_MANAGER';

    const created: OutboundRequest = {
      id: `out-${Date.now()}`,
      outboundNo: `OUT-202611-${seq}`,
      team: payload.team,
      destination: payload.destination.trim(),
      purpose: payload.purpose,
      requesterId: actor.id,
      requesterName: actor.name,
      requestDate: REFERENCE_TODAY,
      desiredDate: payload.desiredDate,
      status: initialStatus,
      note: payload.note,
      lines: resolvedLines,
      approvalHistory: [
        {
          step: 0,
          stepName: '출고 요청 상신',
          approverId: actor.id,
          approverName: actor.name,
          approverRole: actor.role,
          action: 'SUBMITTED',
          comment: payload.note || '출고 승인 요청드립니다.',
          timestamp: formatNow(),
        },
      ],
    };

    db.outboundRequests.unshift(created);
    appendAuditLog(
      db,
      actor,
      '출고 관리',
      '출고 요청서 상신',
      created.outboundNo,
      `출고처: ${created.destination}`
    );
    saveLocalDatabase(db);
    return wrapResponse(created, `출고 요청서(${created.outboundNo})가 전자결재에 상신되었습니다.`);
  },

  // ---------------- APPROVALS & EMERGENCY DELEGATION ----------------
  async processApproval(
    payload: {
      docType: 'PO' | 'OUTBOUND';
      docId: string;
      decision: 'APPROVE' | 'REJECT';
      comment: string;
    },
    actor: User
  ): Promise<ApiResponse<PurchaseOrder | OutboundRequest>> {
    if (API_CONFIG.USE_REMOTE_API) {
      if (!/^[1-9][0-9]*$/.test(String(payload.docId))) {
        throw new Error('유효하지 않은 결재 문서 ID입니다.');
      }

      return remoteHttpRequest<PurchaseOrder | OutboundRequest>(API_ENDPOINTS.APPROVALS, {
        method: 'POST',
        body: JSON.stringify({
          docType: payload.docType,
          docId: Number(payload.docId),
          decision: payload.decision,
          comment: payload.comment,
        }),
      });
    }
    const db = loadLocalDatabase();
    const activeDelegations = db.delegations.filter(
      (d) =>
        d.active &&
        d.delegateId === actor.id &&
        d.startDate <= REFERENCE_TODAY &&
        d.endDate >= REFERENCE_TODAY
    );
    const execDelegation = activeDelegations.find((d) => d.delegatorRole === 'EXECUTIVE');

    const doc =
      payload.docType === 'PO'
        ? db.purchaseOrders.find((p) => p.id === payload.docId)
        : db.outboundRequests.find((o) => o.id === payload.docId);

    if (!doc) throw new Error('결재 문서를 찾을 수 없습니다.');

    if (doc.status !== 'PENDING_MANAGER' && doc.status !== 'PENDING_EXECUTIVE') {
      throw new Error('결재 대기 중인 문서만 처리할 수 있습니다.');
    }

    const canApproveStep1 = actor.role === 'DEPT_MANAGER' && doc.team === actor.department;
    const canApproveExec =
      actor.role === 'EXECUTIVE' || actor.role === 'SYSTEM_ADMIN' || Boolean(execDelegation);

    if (doc.status === 'PENDING_MANAGER' && !canApproveStep1 && !canApproveExec) {
      throw new Error('해당 부서 1차 결재 권한이 없습니다.');
    }
    if (doc.status === 'PENDING_EXECUTIVE' && !canApproveExec) {
      throw new Error('최종 결재 권한(총괄 책임자 또는 비상대결자)이 없습니다.');
    }

    const isFinalStep = doc.status === 'PENDING_EXECUTIVE' || canApproveExec;
    const isDelegatedAction =
      Boolean(execDelegation) &&
      actor.role !== 'EXECUTIVE' &&
      actor.role !== 'SYSTEM_ADMIN' &&
      doc.status === 'PENDING_EXECUTIVE';

    if (payload.decision === 'REJECT') {
      doc.status = 'REJECTED';
      doc.approvalHistory.push({
        step: doc.approvalHistory.length,
        stepName: isFinalStep ? '최종 결재 반려' : '1차 결재 반려',
        approverId: actor.id,
        approverName: actor.name,
        approverRole: actor.role,
        action: 'REJECTED',
        comment: payload.comment || '반려 처리되었습니다.',
        timestamp: formatNow(),
        isDelegated: isDelegatedAction,
        delegatorName: isDelegatedAction ? execDelegation?.delegatorName : undefined,
      });

      const docNo =
        payload.docType === 'PO' ? (doc as PurchaseOrder).poNo : (doc as OutboundRequest).outboundNo;
      appendAuditLog(
        db,
        actor,
        '전자결재',
        `${payload.docType === 'PO' ? '발주' : '출고'} 반려`,
        docNo,
        payload.comment || '반려'
      );
      saveLocalDatabase(db);
      return wrapResponse(doc, `${docNo} 문서가 반려되었습니다.`);
    }

    if (doc.status === 'PENDING_MANAGER' && !canApproveExec) {
      doc.status = 'PENDING_EXECUTIVE';
      doc.approvalHistory.push({
        step: 1,
        stepName: '부서 1차 결재',
        approverId: actor.id,
        approverName: actor.name,
        approverRole: actor.role,
        action: 'APPROVED',
        comment: payload.comment || '1차 승인 완료',
        timestamp: formatNow(),
      });
      const docNo =
        payload.docType === 'PO' ? (doc as PurchaseOrder).poNo : (doc as OutboundRequest).outboundNo;
      appendAuditLog(db, actor, '전자결재', '1차 결재 승인', docNo, '최종 결재 단계 이관');
      saveLocalDatabase(db);
      return wrapResponse(doc, `${docNo} 1차 결재가 승인되었습니다.`);
    }

    if (payload.docType === 'PO') {
      const po = doc as PurchaseOrder;
      po.status = 'APPROVED';
      po.approvalHistory.push({
        step: 2,
        stepName: isDelegatedAction ? '총괄 최종 결재 [비상대결]' : '총괄 최종 결재',
        approverId: actor.id,
        approverName: actor.name,
        approverRole: actor.role,
        action: isDelegatedAction ? 'DELEGATED_APPROVED' : 'APPROVED',
        comment: payload.comment || '최종 승인 완료 (입고 가능)',
        timestamp: formatNow(),
        isDelegated: isDelegatedAction,
        delegatorName: isDelegatedAction ? execDelegation?.delegatorName : undefined,
      });
      appendAuditLog(
        db,
        actor,
        '전자결재',
        isDelegatedAction ? '발주 최종 승인(비상대결)' : '발주 최종 승인',
        po.poNo,
        isDelegatedAction ? `${execDelegation?.delegatorName} 대결 승인` : '입고 대기 상태로 전환'
      );
      saveLocalDatabase(db);
      return wrapResponse(po, `발주서(${po.poNo})가 최종 승인되어 입고 처리가 가능합니다.`);
    } else {
      const out = doc as OutboundRequest;
      for (const line of out.lines) {
        const candidateLots = db.lots
          .filter((l) => l.itemId === line.itemId && l.quantity > 0)
          .sort((a, b) => {
            if (line.preferredLotId) {
              if (a.id === line.preferredLotId) return -1;
              if (b.id === line.preferredLotId) return 1;
            }
            const expA = a.expiryDate || '9999-12-31';
            const expB = b.expiryDate || '9999-12-31';
            return expA.localeCompare(expB);
          });

        const totalAvailable = candidateLots.reduce((s, l) => s + l.quantity, 0);
        if (totalAvailable < line.requestedQty) {
          throw new Error(
            `${line.itemName}의 현재 가용 재고(${totalAvailable}${line.unit})가 요청 수량(${line.requestedQty}${line.unit})보다 부족하여 승인할 수 없습니다.`
          );
        }

        let remaining = line.requestedQty;
        const deductedLots: Array<{ lotNo: string; qty: number }> = [];

        for (const lot of candidateLots) {
          if (remaining <= 0) break;
          const take = Math.min(lot.quantity, remaining);
          const beforeQty = lot.quantity;
          lot.quantity -= take;
          lot.status = computeLotStatus(lot);
          remaining -= take;
          deductedLots.push({ lotNo: lot.lotNo, qty: take });

          const hist: InventoryHistoryRecord = {
            id: `hist-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
            type: 'OUTBOUND',
            refDocNo: out.outboundNo,
            team: out.team,
            sku: line.sku,
            itemName: line.itemName,
            lotNo: lot.lotNo,
            changeQty: -take,
            beforeQty,
            afterQty: lot.quantity,
            reason: `출고 승인 즉시 차감 (${out.destination} · ${out.purpose})`,
            actorName: actor.name,
            actorRole: actor.role,
            createdAt: formatNow(),
          };
          db.historyRecords.unshift(hist);
        }
        line.deductedLots = deductedLots;
      }

      const currentMonthStat = db.monthlyStats[db.monthlyStats.length - 1];
      if (currentMonthStat) {
        const totalOutQty = out.lines.reduce((acc, l) => acc + l.requestedQty, 0);
        currentMonthStat.outboundQty += totalOutQty;
      }

      out.status = 'COMPLETED';
      out.approvalHistory.push({
        step: 2,
        stepName: isDelegatedAction ? '출고 최종 승인 [비상대결]' : '출고 최종 승인',
        approverId: actor.id,
        approverName: actor.name,
        approverRole: actor.role,
        action: isDelegatedAction ? 'DELEGATED_APPROVED' : 'APPROVED',
        comment: payload.comment || '승인 및 재고 즉시 차감 완료',
        timestamp: formatNow(),
        isDelegated: isDelegatedAction,
        delegatorName: isDelegatedAction ? execDelegation?.delegatorName : undefined,
      });

      appendAuditLog(
        db,
        actor,
        '출고/결재',
        isDelegatedAction ? '출고 최종 승인(비상대결) 및 재고 차감' : '출고 최종 승인 및 재고 차감',
        out.outboundNo,
        `${out.destination} 출고분 즉시 재고 차감 완료`
      );
      saveLocalDatabase(db);
      return wrapResponse(out, `출고 요청(${out.outboundNo})이 승인되어 재고가 즉시 차감되었습니다.`);
    }
  },

  async saveDelegation(
    payload: {
      delegatorId: string;
      delegateId: string;
      startDate: string;
      endDate: string;
      reason: string;
      active: boolean;
    },
    actor: User
  ): Promise<ApiResponse<EmergencyDelegation>> {
    if (API_CONFIG.USE_REMOTE_API) {
      if (
        !/^[1-9][0-9]*$/.test(String(payload.delegatorId)) ||
        !/^[1-9][0-9]*$/.test(String(payload.delegateId))
      ) {
        throw new Error('실제 DB에 등록된 위임자와 대결자를 선택하세요.');
      }

      return remoteHttpRequest<EmergencyDelegation>(API_ENDPOINTS.DELEGATIONS, {
        method: 'POST',
        body: JSON.stringify({
          delegatorId: Number(payload.delegatorId),
          delegateId: Number(payload.delegateId),
          startDate: payload.startDate,
          endDate: payload.endDate,
          reason: payload.reason,
          active: payload.active,
        }),
      });
    }
    const db = loadLocalDatabase();
    const delegator = db.users.find((u) => u.id === payload.delegatorId);
    const delegate = db.users.find((u) => u.id === payload.delegateId);
    if (!delegator || !delegate) throw new Error('위임자 또는 대결자 정보를 찾을 수 없습니다.');
    if (delegator.id === delegate.id) throw new Error('위임자와 대결자는 동일인일 수 없습니다.');

    const created: EmergencyDelegation = {
      id: `del-${Date.now()}`,
      delegatorId: delegator.id,
      delegatorName: delegator.name,
      delegatorRole: delegator.role,
      delegateId: delegate.id,
      delegateName: delegate.name,
      delegateDepartment: delegate.department,
      startDate: payload.startDate,
      endDate: payload.endDate,
      reason: payload.reason,
      active: payload.active,
      createdAt: formatNow(),
    };

    db.delegations.unshift(created);
    appendAuditLog(
      db,
      actor,
      '비상대결',
      '비상대결 위임 등록',
      `${delegator.name} → ${delegate.name}`,
      `${payload.startDate}~${payload.endDate} (${payload.active ? '활성' : '비활성'})`
    );
    saveLocalDatabase(db);
    return wrapResponse(created, '비상대결 설정이 저장되었습니다.');
  },

  async toggleDelegation(delegationId: string, actor: User): Promise<ApiResponse<EmergencyDelegation>> {
    if (API_CONFIG.USE_REMOTE_API) {
      if (!/^[1-9][0-9]*$/.test(String(delegationId))) {
        throw new Error('유효하지 않은 비상대결 설정 ID입니다.');
      }

      return remoteHttpRequest<EmergencyDelegation>(
        `${API_ENDPOINTS.DELEGATIONS}/${encodeURIComponent(delegationId)}/toggle`,
        { method: 'PATCH' }
      );
    }
    const db = loadLocalDatabase();
    const target = db.delegations.find((d) => d.id === delegationId);
    if (!target) throw new Error('비상대결 설정을 찾을 수 없습니다.');
    target.active = !target.active;
    appendAuditLog(
      db,
      actor,
      '비상대결',
      target.active ? '비상대결 활성화' : '비상대결 비활성화',
      `${target.delegatorName} → ${target.delegateName}`,
      `상태 변경: ${target.active ? '활성' : '중지'}`
    );
    saveLocalDatabase(db);
    return wrapResponse(target, `비상대결이 ${target.active ? '활성화' : '비활성화'}되었습니다.`);
  },

  // ---------------- INBOUND & LOT REGISTRATION ----------------
  async getInboundRecords(): Promise<ApiResponse<InboundRecord[]>> {
    if (API_CONFIG.USE_REMOTE_API) {
      const res = await remoteHttpRequest<unknown>(API_ENDPOINTS.INBOUND);
      return wrapResponse(extractArrayPayload<InboundRecord>(res));
    }
    const db = loadLocalDatabase();
    return wrapResponse(db.inboundRecords);
  },

  async processInbound(
    payload: {
      purchaseId: string | number;
      receiverId?: string | number;
      note?: string | null;
      items: Array<{
        prItemId: string | number;
        itemId: string | number;
        lotNumber: string;
        manufactureDate: string | null;
        expirationDate: string | null;
        receivedQty: number;
      }>;
    },
    actor: User
  ): Promise<ApiResponse<InboundRecord[] | Record<string, unknown>>> {
    if (API_CONFIG.USE_REMOTE_API) {
      const res = await remoteHttpRequest<Record<string, unknown>>(
        `/inbounds/purchases/${payload.purchaseId}/complete`,
        {
          method: 'POST',
          body: JSON.stringify({
            receiverId: Number(payload.receiverId ?? actor.id),
            note: payload.note ?? null,
            items: payload.items.map((item) => ({
              prItemId: Number(item.prItemId),
              itemId: Number(item.itemId),
              lotNumber: item.lotNumber.trim(),
              manufactureDate: item.manufactureDate || null,
              expirationDate: item.expirationDate || null,
              receivedQty: Number(item.receivedQty),
            })),
          }),
        }
      );
      return wrapResponse(res.data, res.message || '전량 입고 처리가 완료되었습니다.');
    }

    const db = loadLocalDatabase();
    const po = db.purchaseOrders.find((p) => String(p.id) === String(payload.purchaseId));
    if (!po) throw new Error('발주서를 찾을 수 없습니다.');
    if (po.status !== 'APPROVED') {
      throw new Error('최종 승인(APPROVED)된 발주서만 전량 입고 처리할 수 있습니다.');
    }

    const createdRecords: InboundRecord[] = [];
    let totalReceivedNow = 0;

    for (const lineInput of payload.items) {
      if (lineInput.receivedQty <= 0) continue;
      const poLine = po.lines.find((l) => String(l.itemId) === String(lineInput.itemId));
      if (!poLine) continue;

      const remaining = poLine.orderedQty - poLine.receivedQty;
      if (lineInput.receivedQty > remaining) {
        throw new Error(`${poLine.itemName}의 잔여 발주 수량(${remaining})을 초과할 수 없습니다.`);
      }

      const item = db.items.find((i) => String(i.id) === String(poLine.itemId));
      if (!item) continue;

      poLine.receivedQty += lineInput.receivedQty;
      totalReceivedNow += lineInput.receivedQty;

      const lotNo = lineInput.lotNumber.trim();
      const existingLot = db.lots.find(
        (l) => l.lotNo === lotNo && String(l.itemId) === String(item.id)
      );
      let beforeQty = 0;
      let afterQty = lineInput.receivedQty;

      if (existingLot) {
        beforeQty = existingLot.quantity;
        existingLot.quantity += lineInput.receivedQty;
        existingLot.status = computeLotStatus(existingLot);
        afterQty = existingLot.quantity;
      } else {
        const newLot: InventoryLot = {
          id: `lot-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          lotNo,
          itemId: item.id,
          sku: item.sku,
          itemName: item.name,
          team: item.team,
          unit: item.unit,
          quantity: lineInput.receivedQty,
          warehouseZone: 'A-01-01',
          manufacturedDate: lineInput.manufactureDate || REFERENCE_TODAY,
          expiryDate: item.manageExpiry ? lineInput.expirationDate : null,
          inboundDate: REFERENCE_TODAY,
          poNo: po.poNo,
          status: 'NORMAL',
        };
        newLot.status = computeLotStatus(newLot);
        db.lots.unshift(newLot);
      }

      const inbSeq = String(db.inboundRecords.length + 5).padStart(3, '0');
      const inbRecord: InboundRecord = {
        id: `inb-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        inboundNo: `INB-202611-${inbSeq}`,
        poNo: po.poNo,
        supplierName: po.supplierName,
        team: po.team,
        sku: item.sku,
        itemName: item.name,
        lotNo,
        receivedQty: lineInput.receivedQty,
        unit: item.unit,
        warehouseZone: 'A-01-01',
        manufacturedDate: lineInput.manufactureDate || REFERENCE_TODAY,
        expiryDate: item.manageExpiry ? lineInput.expirationDate : null,
        receiverName: actor.name,
        receivedAt: formatNow(),
      };
      db.inboundRecords.unshift(inbRecord);
      createdRecords.push(inbRecord);

      db.historyRecords.unshift({
        id: `hist-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        type: 'INBOUND',
        refDocNo: inbRecord.inboundNo,
        team: po.team,
        sku: item.sku,
        itemName: item.name,
        lotNo,
        changeQty: lineInput.receivedQty,
        beforeQty,
        afterQty,
        reason: `발주서(${po.poNo}) 전량 입고 및 LOT 등록`,
        actorName: actor.name,
        actorRole: actor.role,
        createdAt: formatNow(),
      });
    }

    if (createdRecords.length === 0) {
      throw new Error('입고 수량을 1개 이상 입력하세요.');
    }

    const allReceived = po.lines.every((l) => l.receivedQty >= l.orderedQty);
    if (!allReceived) {
      throw new Error('발주 수량 전량을 입고해야 완료 처리할 수 있습니다.');
    }
    po.status = 'COMPLETED';

    const currentMonthStat = db.monthlyStats[db.monthlyStats.length - 1];
    if (currentMonthStat) {
      currentMonthStat.inboundQty += totalReceivedNow;
    }

    appendAuditLog(
      db,
      actor,
      '입고 관리',
      '발주 전량 입고 및 LOT 등록',
      po.poNo,
      `${createdRecords.map((r) => `${r.lotNo}(+${r.receivedQty})`).join(', ')}`
    );
    saveLocalDatabase(db);
    return wrapResponse(createdRecords, `발주서(${po.poNo}) 전량 입고 및 LOT 등록이 완료되었습니다.`);
  },

  // ---------------- INVENTORY & STOCKTAKE ADJUSTMENT ----------------
  async getInventoryLots(): Promise<ApiResponse<InventoryLot[]>> {
    if (API_CONFIG.USE_REMOTE_API) {
      const res = await remoteHttpRequest<unknown>(API_ENDPOINTS.INVENTORY_LOTS);
      const rawList = extractArrayPayload<Record<string, unknown>>(res);
      return wrapResponse(rawList.map(mapRemoteLot));
    }
    const db = loadLocalDatabase();
    return wrapResponse(
      db.lots.map((l) => ({
        ...l,
        status: computeLotStatus(l),
      }))
    );
  },

  async adjustLotStock(
    payload: {
      lotId: string | number;
      checkerId?: number;
      actualQty: number;
      expectedVersion?: number;
      reason: string;
    },
    actor: User
  ): Promise<ApiResponse<InventoryLot | Record<string, unknown>>> {
    if (payload.actualQty < 0) throw new Error('실사 수량은 0 이상이어야 합니다.');
    if (!payload.reason.trim()) throw new Error('보정 사유를 입력하세요.');

    if (API_CONFIG.USE_REMOTE_API) {
      let resolvedVersion = payload.expectedVersion;
      if (resolvedVersion === undefined || resolvedVersion === null) {
        const lotsRes = await remoteHttpRequest<unknown>('/stocktakes/lots');
        const stocktakeLots = extractArrayPayload<Record<string, unknown>>(lotsRes);
        const targetLot = stocktakeLots.find(
          (l) => String(l.lotId ?? l.lot_id ?? l.id) === String(payload.lotId)
        );
        if (targetLot && targetLot.version !== undefined && targetLot.version !== null) {
          resolvedVersion = Number(targetLot.version);
        }
      }

      const res = await remoteHttpRequest<Record<string, unknown>>(
        `/stocktakes/lots/${payload.lotId}`,
        {
          method: 'POST',
          body: JSON.stringify({
            checkerId: Number(payload.checkerId ?? actor.id),
            actualQty: Number(payload.actualQty),
            expectedVersion: Number(resolvedVersion ?? 0),
            reason: payload.reason.trim(),
          }),
        }
      );
      return wrapResponse(res.data, res.message || '재고 실사 보정이 반영되었습니다.');
    }

    const db = loadLocalDatabase();
    const lot = db.lots.find((l) => String(l.id) === String(payload.lotId));
    if (!lot) throw new Error('LOT를 찾을 수 없습니다.');

    const beforeQty = lot.quantity;
    const diff = payload.actualQty - beforeQty;

    lot.quantity = payload.actualQty;
    lot.status = computeLotStatus(lot);

    if (diff !== 0) {
      const adjSeq = String(db.historyRecords.length + 10).padStart(3, '0');
      db.historyRecords.unshift({
        id: `hist-${Date.now()}`,
        type: 'ADJUSTMENT',
        refDocNo: `ADJ-202611-${adjSeq}`,
        team: lot.team,
        sku: lot.sku,
        itemName: lot.itemName,
        lotNo: lot.lotNo,
        changeQty: diff,
        beforeQty,
        afterQty: payload.actualQty,
        reason: payload.reason.trim(),
        actorName: actor.name,
        actorRole: actor.role,
        createdAt: formatNow(),
      });
    }

    appendAuditLog(
      db,
      actor,
      '재고 실사',
      '재고 수량 보정',
      lot.lotNo,
      `${beforeQty} → ${payload.actualQty} (${diff > 0 ? `+${diff}` : diff}) · 사유: ${payload.reason}`
    );
    saveLocalDatabase(db);
    return wrapResponse(
      lot,
      diff === 0
        ? '실사가 완료되었습니다. 재고 차이는 없습니다.'
        : `LOT(${lot.lotNo}) 실사 보정이 반영되었습니다.`
    );
  },

  // ---------------- HISTORY ----------------
  async getHistoryRecords(filters?: {
    type?: HistoryType | 'ALL';
    team?: BusinessTeam | 'ALL';
  }): Promise<ApiResponse<InventoryHistoryRecord[]>> {
    if (API_CONFIG.USE_REMOTE_API) {
      const res = await remoteHttpRequest<unknown>(API_ENDPOINTS.HISTORY);
      let list = extractArrayPayload<Record<string, unknown>>(res).map(mapRemoteHistory);
      if (filters?.type && filters.type !== 'ALL') {
        list = list.filter((h) => h.type === filters.type);
      }
      if (filters?.team && filters.team !== 'ALL') {
        list = list.filter((h) => h.team === filters.team);
      }
      return wrapResponse(list);
    }
    const db = loadLocalDatabase();
    let list = db.historyRecords;
    if (filters?.type && filters.type !== 'ALL') {
      list = list.filter((h) => h.type === filters.type);
    }
    if (filters?.team && filters.team !== 'ALL') {
      list = list.filter((h) => h.team === filters.team);
    }
    return wrapResponse(list);
  },

  // ---------------- LIVE SYSTEM ADMIN ----------------
  adminUsers: () => remoteHttpRequest<AdminUser[]>(API_ENDPOINTS.SYSTEM_USERS),
  adminDepartments: () => remoteHttpRequest<AdminDepartment[]>(API_ENDPOINTS.SYSTEM_DEPARTMENTS),
  adminCreateUser: (body: AdminUserInput & { loginId: string; password: string }) =>
    remoteHttpRequest<AdminUser>(API_ENDPOINTS.SYSTEM_USERS, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  adminUpdateUser: (id: number, body: AdminUserInput) =>
    remoteHttpRequest<AdminUser>(`/users/${id}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
  adminUserStatus: (id: number, isActive: boolean) =>
    remoteHttpRequest<AdminUser>(`/users/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive }),
    }),
  adminPassword: (id: number, password: string) =>
    remoteHttpRequest<null>(`/users/${id}/password`, {
      method: 'PATCH',
      body: JSON.stringify({ password }),
    }),
  adminDepartmentName: (id: number, deptName: string) =>
    remoteHttpRequest<AdminDepartment>(`/departments/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ deptName }),
    }),
  adminDepartmentStatus: (id: number, isActive: boolean) =>
    remoteHttpRequest<AdminDepartment>(`/departments/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive }),
    }),
  adminAudits: (filters: URLSearchParams) =>
    remoteHttpRequest<AdminAuditPage>(`/audit-logs?${filters.toString()}`),
  adminAuditDetail: (id: number) => remoteHttpRequest<AdminAudit>(`/audit-logs/${id}`),

  // ---------------- SYSTEM ADMIN (legacy mock compatibility) ----------------
  async getSystemData(): Promise<
    ApiResponse<{
      users: User[];
      departments: Department[];
      rolePolicies: RolePermissionPolicy[];
      auditLogs: AuditLogRecord[];
    }>
  > {
    const db = loadLocalDatabase();
    return wrapResponse({
      users: db.users,
      departments: db.departments,
      rolePolicies: db.rolePolicies,
      auditLogs: db.auditLogs,
    });
  },

  async saveUser(
    payload: {
      id?: string;
      employeeNo: string;
      name: string;
      email: string;
      password?: string;
      role: RoleType;
      department: TeamName;
      position: string;
      phone: string;
      status: 'ACTIVE' | 'INACTIVE';
    },
    actor: User
  ): Promise<ApiResponse<User>> {
    const db = loadLocalDatabase();
    if (payload.id) {
      const idx = db.users.findIndex((u) => u.id === payload.id);
      if (idx === -1) throw new Error('사원 정보를 찾을 수 없습니다.');
      const updated: User = {
        ...db.users[idx],
        employeeNo: payload.employeeNo,
        name: payload.name,
        email: payload.email,
        role: payload.role,
        department: payload.department,
        position: payload.position,
        phone: payload.phone,
        status: payload.status,
        password: payload.password ? payload.password : db.users[idx].password,
      };
      db.users[idx] = updated;
      appendAuditLog(
        db,
        actor,
        '시스템 관리',
        '사원 계정 수정',
        updated.email,
        `${updated.name} · ${updated.department} · ${getRoleLabel(updated.role)} (${updated.status})`
      );
      saveLocalDatabase(db);
      return wrapResponse(updated, '사원 계정 정보가 수정되었습니다.');
    } else {
      if (db.users.some((u) => u.email.toLowerCase() === payload.email.toLowerCase())) {
        throw new Error('이미 등록된 이메일 계정입니다.');
      }
      const created: User = {
        id: `usr-${Date.now()}`,
        employeeNo: payload.employeeNo,
        name: payload.name,
        email: payload.email,
        password: payload.password || 'stockon1234',
        role: payload.role,
        department: payload.department,
        position: payload.position,
        phone: payload.phone,
        status: payload.status,
        lastLoginAt: '-',
        createdAt: REFERENCE_TODAY,
      };
      db.users.unshift(created);
      appendAuditLog(
        db,
        actor,
        '시스템 관리',
        '신규 사원 등록',
        created.email,
        `${created.name} · ${created.department} · ${getRoleLabel(created.role)}`
      );
      saveLocalDatabase(db);
      return wrapResponse(created, '신규 사원 계정이 생성되었습니다.');
    }
  },

  async saveDepartment(
    payload: Omit<Department, 'id'> & { id?: string },
    actor: User
  ): Promise<ApiResponse<Department>> {
    const db = loadLocalDatabase();
    if (payload.id) {
      const idx = db.departments.findIndex((d) => d.id === payload.id);
      if (idx === -1) throw new Error('부서를 찾을 수 없습니다.');
      const updated: Department = { ...db.departments[idx], ...payload };
      db.departments[idx] = updated;
      appendAuditLog(db, actor, '시스템 관리', '부서 정보 수정', updated.code, updated.name);
      saveLocalDatabase(db);
      return wrapResponse(updated, '부서 정보가 수정되었습니다.');
    } else {
      const created: Department = { ...payload, id: `dept-${Date.now()}` };
      db.departments.push(created);
      appendAuditLog(db, actor, '시스템 관리', '부서 등록', created.code, created.name);
      saveLocalDatabase(db);
      return wrapResponse(created, '부서가 추가되었습니다.');
    }
  },

  async updateRolePolicy(
    policy: RolePermissionPolicy,
    actor: User
  ): Promise<ApiResponse<RolePermissionPolicy>> {
    const db = loadLocalDatabase();
    const idx = db.rolePolicies.findIndex((p) => p.role === policy.role);
    if (idx === -1) throw new Error('역할 정책을 찾을 수 없습니다.');
    db.rolePolicies[idx] = policy;
    appendAuditLog(
      db,
      actor,
      '시스템 관리',
      'RBAC 권한 정책 변경',
      policy.roleLabel,
      `메뉴 ${policy.allowedMenus.length}개 · 팀제한: ${policy.teamScopedOnly ? '예' : '아니오'}`
    );
    saveLocalDatabase(db);
    return wrapResponse(policy, `${policy.roleLabel} 권한 정책이 저장되었습니다.`);
  },
};
