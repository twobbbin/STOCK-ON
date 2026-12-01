import { INITIAL_ERP_DATABASE } from '../data/mockDatabase';
import { ApiResponse, ErpDatabaseState } from '../types/erp';

/**
- Spring Boot REST API 연동 환경 설정
- 추후 백엔드 서버 배포 시 USE_REMOTE_API를 true로 전환하고
- VITE_API_BASE_URL 환경 변수를 설정하면 즉시 REST API 통신으로 전환됩니다.
 */
export const API_CONFIG = {
  USE_REMOTE_API: import.meta.env.VITE_USE_REMOTE_API === 'true',
  BASE_URL: import.meta.env.VITE_API_BASE_URL || '/api',
  STORAGE_KEY: 'stockon_erp_db_v1',
  SESSION_KEY: 'stockon_erp_session_v1',
};

export const API_ENDPOINTS = {
  AUTH_LOGIN: '/auth/login',
  AUTH_ME: '/auth/me',
  AUTH_LOGOUT: '/auth/logout',
  DASHBOARD_SUMMARY: '/dashboard/summary',
  ITEMS: '/items',
  SUPPLIERS: '/suppliers',
  PURCHASE_ORDERS: '/purchase-orders',
  APPROVALS: '/approvals',
  DELEGATIONS: '/approvals/delegations',
  INBOUND: '/inbound',
  OUTBOUND: '/outbound',
  INVENTORY_LOTS: '/inventory',
  INVENTORY_ADJUST: '/inventory/adjust',
  HISTORY: '/inventory/movements',  
  SYSTEM_USERS: '/users',
  SYSTEM_DEPARTMENTS: '/departments',
  SYSTEM_ROLES: '/system/roles',
  SYSTEM_AUDIT_LOGS: '/audit-logs',
} as const;

export async function remoteHttpRequest<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<ApiResponse<T>> {
  const token = sessionStorage.getItem('stockon_access_token');
  const headers: HeadersInit = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  const response = await fetch(`${API_CONFIG.BASE_URL}${endpoint}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    const errorPayload = await response.json().catch(() => ({}));
    throw new Error(errorPayload.message || `API 요청 실패 (${response.status})`);
  }

  return response.json() as Promise<ApiResponse<T>>;
}

function cloneDatabase(data: ErpDatabaseState): ErpDatabaseState {
  return JSON.parse(JSON.stringify(data)) as ErpDatabaseState;
}

export function loadLocalDatabase(): ErpDatabaseState {
  try {
    const raw = localStorage.getItem(API_CONFIG.STORAGE_KEY);
    if (!raw) {
      const initial = cloneDatabase(INITIAL_ERP_DATABASE);
      localStorage.setItem(API_CONFIG.STORAGE_KEY, JSON.stringify(initial));
      return initial;
    }
    return JSON.parse(raw) as ErpDatabaseState;
  } catch {
    return cloneDatabase(INITIAL_ERP_DATABASE);
  }
}

export function saveLocalDatabase(state: ErpDatabaseState): void {
  localStorage.setItem(API_CONFIG.STORAGE_KEY, JSON.stringify(state));
}

export function resetLocalDatabase(): ErpDatabaseState {
  const initial = cloneDatabase(INITIAL_ERP_DATABASE);
  saveLocalDatabase(initial);
  return initial;
}

export function wrapResponse<T>(data: T, message?: string): ApiResponse<T> {
  return {
    success: true,
    data,
    message,
    timestamp: new Date().toISOString(),
  };
}