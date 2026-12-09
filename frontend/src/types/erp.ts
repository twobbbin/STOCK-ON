export type RoleType =
  | 'GENERAL_STAFF'
  | 'DEPT_MANAGER'
  | 'EXECUTIVE'
  | 'SYSTEM_ADMIN';

export type TeamName =
  | '생활용품사업팀'
  | '화장품사업팀'
  | '건강식품사업팀'
  | '전사운영팀';

export type BusinessTeam =
  | '생활용품사업팀'
  | '화장품사업팀'
  | '건강식품사업팀';

export type MenuKey =
  | 'dashboard'
  | 'items'
  | 'purchaseOrders'
  | 'approvals'
  | 'inbound'
  | 'outbound'
  | 'inventory'
  | 'history'
  | 'system';

export interface User {
  id: string;
  employeeNo: string;
  name: string;
  email: string;
  password: string;
  role: RoleType;
  department: TeamName;
  position: string;
  phone: string;
  status: 'ACTIVE' | 'INACTIVE';
  lastLoginAt: string;
  createdAt: string;
}

export interface Department {
  id: string;
  code: string;
  name: TeamName;
  managerName: string;
  location: string;
  description: string;
  memberCount: number;
}

export interface RolePermissionPolicy {
  role: RoleType;
  roleLabel: string;
  description: string;
  allowedMenus: MenuKey[];
  canManageItems: boolean;
  canCreateOrder: boolean;
  canApproveStep1: boolean;
  canApproveFinal: boolean;
  canProcessInbound: boolean;
  canAdjustInventory: boolean;
  canManageSystem: boolean;
  teamScopedOnly: boolean;
}

export interface EmergencyDelegation {
  id: string;
  delegatorId: string;
  delegatorName: string;
  delegatorRole: RoleType;
  delegateId: string;
  delegateName: string;
  delegateDepartment: TeamName;
  startDate: string;
  endDate: string;
  reason: string;
  active: boolean;
  createdAt: string;
}

export interface Supplier {
  id: string;
  code: string;
  name: string;
  businessNo: string;
  contactName: string;
  contactPhone: string;
  email: string;
  address: string;
  leadTimeDays: number;
  category: BusinessTeam;
  status: 'ACTIVE' | 'INACTIVE';
}

export interface Item {
  id: string;
  sku: string;
  name: string;
  team: BusinessTeam;
  category: string;
  spec: string;
  unit: string;
  unitPrice: number;
  safetyStock: number;
  manageExpiry: boolean;
  supplierId: string;
  supplierName: string;
  barcode: string;
  status: 'ACTIVE' | 'DISCONTINUED';
  updatedAt: string;
}

export interface InventoryLot {
  version?: number;
  id: string;
  lotNo: string;
  itemId: string;
  sku: string;
  itemName: string;
  team: BusinessTeam;
  unit: string;
  quantity: number;
  warehouseZone: string;
  manufacturedDate: string;
  expiryDate: string | null;
  inboundDate: string;
  poNo: string;
  status: 'NORMAL' | 'EXPIRING_SOON' | 'EXPIRED' | 'DEPLETED';
}

export type ApprovalStatus =
  | 'PENDING'
  | 'PENDING_MANAGER'
  | 'PENDING_EXECUTIVE'
  | 'APPROVED'
  | 'REJECTED'
  | 'PARTIAL_INBOUND'
  | 'COMPLETED'
  | 'CANCELLED';

export interface ApprovalHistoryEntry {
  step: number;
  stepName: string;
  approverId: string;
  approverName: string;
  approverRole: RoleType;
  action: 'SUBMITTED' | 'APPROVED' | 'REJECTED' | 'DELEGATED_APPROVED' | 'CANCELLED';
  comment: string;
  timestamp: string;
  isDelegated?: boolean;
  delegatorName?: string;
}

export interface PurchaseOrderLine {
  itemId: string;
  sku: string;
  itemName: string;
  unit: string;
  unitPrice: number;
  orderedQty: number;
  receivedQty: number;
}

export interface PurchaseOrder {
  departmentPhone?: string | null;
  approvalRequestMode?: 'NORMAL' | 'EMERGENCY_PROXY';
  emergencyReason?: string | null;
  requesterRole?: string;
  id: string;
  poNo: string;
  team: BusinessTeam;
  supplierId: string;
  supplierName: string;
  requesterId: string;
  requesterName: string;
  requestDate: string;
  expectedDate: string;
  totalAmount: number;
  status: ApprovalStatus;
  note: string;
  lines: PurchaseOrderLine[];
  approvalHistory: ApprovalHistoryEntry[];
}

export interface OutboundLine {
  itemId: string;
  sku: string;
  itemName: string;
  unit: string;
  requestedQty: number;
  preferredLotId?: string;
  preferredLotNo?: string;
  deductedLots?: Array<{ lotNo: string; qty: number }>;
}

export interface OutboundRequest {
  id: string;
  outboundNo: string;
  team: BusinessTeam;
  destination: string;
  purpose: string;
  requesterId: string;
  requesterName: string;
  requestDate: string;
  desiredDate: string;
  status: ApprovalStatus;
  note: string;
  lines: OutboundLine[];
  approvalHistory: ApprovalHistoryEntry[];
}

export interface InboundRecord {
  id: string;
  inboundNo: string;
  poNo: string;
  supplierName: string;
  team: BusinessTeam;
  sku: string;
  itemName: string;
  lotNo: string;
  receivedQty: number;
  unit: string;
  warehouseZone: string;
  manufacturedDate: string;
  expiryDate: string | null;
  receiverName: string;
  receivedAt: string;
}

export type HistoryType = 'INBOUND' | 'OUTBOUND' | 'ADJUSTMENT';

export interface InventoryHistoryRecord {
  id: string;
  type: HistoryType;
  refDocNo: string;
  team: BusinessTeam;
  sku: string;
  itemName: string;
  lotNo: string;
  changeQty: number;
  beforeQty: number;
  afterQty: number;
  reason: string;
  actorName: string;
  actorRole: RoleType;
  createdAt: string;
}

export interface AuditLogRecord {
  id: string;
  timestamp: string;
  actorId: string;
  actorName: string;
  actorRole: RoleType;
  department: TeamName;
  module: string;
  action: string;
  target: string;
  detail: string;
  ipAddress: string;
}

export interface MonthlyStat {
  month: string;
  inboundQty: number;
  outboundQty: number;
  inboundAmount: number;
  outboundAmount: number;
}

export interface ItemStockSummary {
  item: Item;
  totalQty: number;
  lotCount: number;
  totalValue: number;
  isBelowSafety: boolean;
  nearestExpiry: string | null;
}

export interface ErpDatabaseState {
  users: User[];
  departments: Department[];
  rolePolicies: RolePermissionPolicy[];
  delegations: EmergencyDelegation[];
  suppliers: Supplier[];
  items: Item[];
  lots: InventoryLot[];
  purchaseOrders: PurchaseOrder[];
  outboundRequests: OutboundRequest[];
  inboundRecords: InboundRecord[];
  historyRecords: InventoryHistoryRecord[];
  auditLogs: AuditLogRecord[];
  monthlyStats: MonthlyStat[];
}

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
  timestamp: string;
}

// Actual dashboard API contract (independent of mock domain types).
export interface DashboardPayload {
  referenceDate: string;
  totalSkuCount: number;
  totalStockQty: number;
  totalInventoryValue: number;
  lowStockItems: Array<{ itemId: number; sku: string; itemName: string; team: string; unit: string; totalQty: number; safetyStock: number }>;
  expiringLots: Array<{ id: number; lotNo: string; itemName: string; team: string; unit: string; quantity: number; expiryDate: string; daysLeft: number }>;
  pendingApprovalsCount: number;
  pendingApprovalDocs: Array<{ docType: 'PO' | 'OUTBOUND'; id: number; docNo: string; team: string; title: string; requesterName: string; requestDate: string; status: 'PENDING' }>;
  monthlyStats: Array<{ month: string; inboundQty: number; outboundQty: number }>;
  teamDistribution: Array<{ team: string; qty: number; value: number }>;
}


export type AdminRole = 'ROLE_STAFF' | 'ROLE_MANAGER' | 'ROLE_DIRECTOR' | 'ROLE_SYS_ADMIN';

export interface AdminUser {
  userId: number;
  departmentId: number | null;
  loginId: string;
  name: string;
  employeeNo: string;
  role: AdminRole;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AdminDepartment {
  phone: string | null;
  departmentId: number;
  deptCode: string;
  deptName: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AdminUserInput {
  name: string;
  role: AdminRole;
  departmentId: number | null;
}

export interface AdminAudit {
  logId: number;
  actorId: number | null;
  actorName: string | null;
  actionType: string;
  targetEntity: string;
  targetId: number | null;
  detail: string | null;
  beforeData: string | null;
  afterData: string | null;
  createdAt: string;
}

export interface AdminAuditPage {
  content: AdminAudit[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}
