import {
  API_CONFIG,
  API_ENDPOINTS,
  remoteHttpRequest,
} from './apiClient';

import type {
  OutboundCreateRequest,
  OutboundResponse,
  OutboundDetailResponse,
  OutboundApiResponse,
  OutboundListApiResponse,
  OutboundDetailApiResponse,
  OutboundCreateApiResponse,
  OutboundCancelApiResponse,
} from '../types/outbound';


// ======================================================
// STOCK:ON 출고 API 전용 Service
// ======================================================

const OUTBOUND_ENDPOINT = API_ENDPOINTS.OUTBOUND;


// 1. 실제 API 모드 확인
function requireRemoteApi(): void {

  if (!API_CONFIG.USE_REMOTE_API) {
    throw new Error(
      '현재 Mock 모드입니다. 실제 출고 API가 활성화되지 않았습니다.'
    );
  }

}


// 2. ID 유효성 검증
function validateId(
  id: number,
  fieldName: string
): void {

  if (!Number.isSafeInteger(id) || id <= 0) {
    throw new Error(
      `${fieldName} 값이 올바르지 않습니다.`
    );
  }

}


// 3. 출고 요청 등록 데이터 검증
function validateCreateRequest(
  request: OutboundCreateRequest
): void {

  if (!request) {
    throw new Error(
      '출고 요청 정보가 없습니다.'
    );
  }

  if (
    typeof request.usagePurpose !== 'string' ||
    !request.usagePurpose.trim()
  ) {
    throw new Error(
      '출고 목적을 입력해 주세요.'
    );
  }

  if (
    !Array.isArray(request.items) ||
    request.items.length === 0
  ) {
    throw new Error(
      '출고 요청 품목을 한 개 이상 추가해 주세요.'
    );
  }

  const itemIds = new Set<number>();

  for (const item of request.items) {

    if (!item) {
      throw new Error(
        '출고 요청 품목 정보가 올바르지 않습니다.'
      );
    }

    validateId(item.itemId, '품목 ID');

    if (
      !Number.isInteger(item.requestedQty) ||
      item.requestedQty <= 0 ||
      item.requestedQty > 2147483647
    ) {
      throw new Error(
        '출고 요청 수량은 유효한 양의 정수여야 합니다.'
      );
    }

    if (itemIds.has(item.itemId)) {
      throw new Error(
        '동일한 품목을 중복으로 요청할 수 없습니다.'
      );
    }

    itemIds.add(item.itemId);

  }

}


// 4. 출고 API 공통 요청 처리
async function requestOutbound<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<OutboundApiResponse<T>> {

  requireRemoteApi();

  const response = await remoteHttpRequest<T>(
    endpoint,
    options
  );

  if (!response || response.success !== true) {
    throw new Error(
      response?.message || '출고 API 요청에 실패했습니다.'
    );
  }

  return {
    success: response.success,
    data: response.data,
    message: response.message ?? null,
    timestamp: response.timestamp,
  };

}


// ======================================================
// 5. 출고 요청 목록 조회
// GET /api/v1/outbound
// ======================================================

async function getOutboundRequests():
  Promise<OutboundListApiResponse> {

  return requestOutbound<OutboundResponse[]>(
    OUTBOUND_ENDPOINT,
    {
      method: 'GET',
    }
  );

}


// ======================================================
// 6. 출고 요청 상세 조회
// GET /api/v1/outbound/{id}
// ======================================================

async function getOutboundDetail(
  outboundId: number
): Promise<OutboundDetailApiResponse> {

  validateId(outboundId, '출고 요청 ID');

  return requestOutbound<OutboundDetailResponse>(
    `${OUTBOUND_ENDPOINT}/${outboundId}`,
    {
      method: 'GET',
    }
  );

}


// ======================================================
// 7. 복수 품목 출고 요청 등록
// POST /api/v1/outbound
// ======================================================

async function createOutboundRequest(
  request: OutboundCreateRequest
): Promise<OutboundCreateApiResponse> {

  validateCreateRequest(request);

  const payload: OutboundCreateRequest = {

    usagePurpose: request.usagePurpose.trim(),

    items: request.items.map((item) => ({
      itemId: item.itemId,
      requestedQty: item.requestedQty,
    })),

  };

  return requestOutbound<OutboundDetailResponse>(
    OUTBOUND_ENDPOINT,
    {
      method: 'POST',
      body: JSON.stringify(payload),
    }
  );

}


// ======================================================
// 8. 출고 요청 취소
// PATCH /api/v1/outbound/{id}/cancel
// ======================================================

async function cancelOutboundRequest(
  outboundId: number
): Promise<OutboundCancelApiResponse> {

  validateId(outboundId, '출고 요청 ID');

  return requestOutbound<null>(
    `${OUTBOUND_ENDPOINT}/${outboundId}/cancel`,
    {
      method: 'PATCH',
    }
  );

}


// ======================================================
// 9. 출고 Service 외부 공개
// ======================================================

export const outboundService = {

  getOutboundRequests,

  getOutboundDetail,

  createOutboundRequest,

  cancelOutboundRequest,

};