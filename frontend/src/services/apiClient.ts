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

// Shared transport; response contracts remain owned by each domain.
export function authenticatedFetch(endpoint: string, options: RequestInit = {}): Promise<Response> {
  const token = sessionStorage.getItem('stockon_access_token');
  const headers = new Headers(options.headers);
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  return fetch(`${API_CONFIG.BASE_URL}${endpoint}`, { ...options, headers });
}

export async function remoteHttpRequest<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<ApiResponse<T>> {
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  const response = await authenticatedFetch(endpoint, { ...options, headers });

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
