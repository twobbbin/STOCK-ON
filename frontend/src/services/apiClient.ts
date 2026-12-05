import { ApiResponse } from '../types/erp';

export const API_CONFIG = {
  BASE_URL: import.meta.env.VITE_API_BASE_URL || '/api',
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
  INVENTORY_LOTS: '/inventory/lots',
  INVENTORY_ADJUST: '/inventory/adjust',
  HISTORY: '/history',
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

export function wrapResponse<T>(data: T, message?: string): ApiResponse<T> {
  return {
    success: true,
    data,
    message,
    timestamp: new Date().toISOString(),
  };
}
