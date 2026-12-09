const approvalLabels: Record<string, string> = {
  PENDING: '결재 대기',
  PENDING_MANAGER: '결재 대기',
  PENDING_EXECUTIVE: '결재 대기',
  APPROVED: '승인 완료',
  PARTIAL_INBOUND: '승인 완료',
  COMPLETED: '승인 완료',
  REJECTED: '반려',
  CANCELLED: '상신 취소',
};

const purchaseLabels: Record<string, string> = {
  PENDING: '입고 전',
  PENDING_MANAGER: '입고 전',
  PENDING_EXECUTIVE: '입고 전',
  APPROVED: '입고 대기',
  PARTIAL_INBOUND: '부분 입고',
  COMPLETED: '입고 완료',
  REJECTED: '발주 반려',
  CANCELLED: '발주 취소',
};

const outboundLabels: Record<string, string> = {
  PENDING: '출고 전',
  APPROVED: '출고 완료',
  REJECTED: '출고 반려',
  CANCELLED: '출고 취소',
};

export function documentApprovalStatus(
  status?: string,
  isCreate = false
): string {
  if (isCreate) return '작성 중 (미상신)';
  return approvalLabels[status ?? ''] ?? '—';
}

export function purchaseProgressStatus(
  status?: string,
  isCreate = false
): string {
  if (isCreate) return '발주 전';
  return purchaseLabels[status ?? ''] ?? '—';
}

export function outboundProgressStatus(
  status?: string,
  isCreate = false
): string {
  if (isCreate) return '출고 전';
  return outboundLabels[status ?? ''] ?? '—';
}
