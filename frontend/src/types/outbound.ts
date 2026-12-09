// ======================================================
// STOCK:ON 출고 API 전용 데이터 타입
// ======================================================


// 1. 출고 요청 상태
// 백엔드 OutboundStatus.java 대응
export type OutboundStatus =
  | 'PENDING'
  | 'APPROVED'
  | 'REJECTED'
  | 'CANCELLED';


// 2. 출고 요청 품목 등록 데이터
// 백엔드 OutboundItemRequest.java 대응
export interface OutboundItemRequest {
  itemId: number;
  requestedQty: number;
}


// 3. 복수 품목 출고 요청 등록 데이터
// 백엔드 OutboundCreateRequest.java 대응
export interface OutboundCreateRequest {
  approvalRequestMode?: 'NORMAL' | 'EMERGENCY_PROXY';
  emergencyReason?: string | null;
  requesterRole?: string;
  usagePurpose: string;
  items: OutboundItemRequest[];
}


// 4. 출고 요청 목록 응답 데이터
// 백엔드 OutboundResponse.java 대응
export interface OutboundResponse {
  departmentPhone?: string | null;
  approvalRequestMode?: 'NORMAL' | 'EMERGENCY_PROXY';
  emergencyReason?: string | null;
  requesterRole?: string;
  outboundId: number;

  departmentId: number;
  requesterId: number;
  approverId: number | null;

  requestNo: string;

  departmentName: string;
  requesterName: string;
  approverName: string | null;

  usagePurpose: string;

  status: OutboundStatus;

  requestedAt: string;
  approvedAt: string | null;
  cancelledAt: string | null;

  itemCount: number;
}


// 5. 실제 차감 LOT 상세 데이터
// OutboundDetailResponse.LotDetail 대응
export interface OutboundLotDetailResponse {
  detailId: number;
  lotId: number;
  lotNo: string;
  deductedQty: number;
}


// 6. 출고 요청 품목 상세 데이터
// OutboundDetailResponse.ItemDetail 대응
export interface OutboundItemDetailResponse {
  orItemId: number;
  itemId: number;

  sku: string;
  itemName: string;
  unit: string;

  requestedQty: number;

  lots: OutboundLotDetailResponse[];
}


// 7. 출고 요청 상세 응답 데이터
// 백엔드 OutboundDetailResponse.java 대응
export interface OutboundDetailResponse
  extends OutboundResponse {

  approvalActedAt?: string | null;
  approvalComment?: string | null;
  items: OutboundItemDetailResponse[];
}


// 8. 출고 API 공통 응답 데이터
// OutboundController.ApiResponse 대응
export interface OutboundApiResponse<T> {
  success: boolean;
  data: T;
  message: string | null;
  code: string;
}


// 9. 출고 요청 목록 API 응답
export type OutboundListApiResponse =
  OutboundApiResponse<OutboundResponse[]>;


// 10. 출고 요청 상세 API 응답
export type OutboundDetailApiResponse =
  OutboundApiResponse<OutboundDetailResponse>;


// 11. 출고 요청 등록 API 응답
export type OutboundCreateApiResponse =
  OutboundApiResponse<OutboundDetailResponse>;


// 12. 출고 요청 취소 API 응답
export type OutboundCancelApiResponse =
  OutboundApiResponse<null>;


// 13. 출고 상태 한글 표시
export const OUTBOUND_STATUS_LABELS:
  Record<OutboundStatus, string> = {

  PENDING: '승인 대기',
  APPROVED: '승인 완료',
  REJECTED: '반려',
  CANCELLED: '취소',

};


// 14. 출고 상태 한글 변환 함수
export const getOutboundStatusLabel = (
  status: OutboundStatus
): string => {

  return OUTBOUND_STATUS_LABELS[status] ?? status;

};