/**
 * utils/userApi.ts - 사용자별 기능(관심상품·알림)과 상품 부가 정보 API
 *
 * utils/api.ts가 "모두에게 같은" 상품 데이터를 다룬다면, 이 파일은 "이 브라우저의 사용자"에 묶인 데이터를 다룹니다.
 * 사용자별 요청에는 익명 ID를 X-Mion-Client-Id 헤더로 붙입니다(utils/clientId.ts).
 *
 * 경로는 모두 상대 경로(/api/v1/...)입니다. 브라우저의 요청은 next.config.js의 rewrite를 거쳐
 * 백엔드로 전달되므로 같은 출처 요청이 됩니다. 이 함수들은 브라우저에서만 호출합니다.
 */

import type {
  AlertSettings,
  ApiResponse,
  ImageSearchResult,
  WebImageSearchResult,
  NotificationItem,
  PagedResponse,
  PriceForecast,
  PriceInsight,
  ShopSearchResult,
  SimilarProducts,
  WatchlistItem,
} from '../types';
import { ApiRequestError, fetchAPI } from './api';
import { getClientId } from './clientId';

/** 백엔드가 익명 사용자를 구분하는 헤더 이름 */
const CLIENT_ID_HEADER = 'X-Mion-Client-Id';

/** 알림함 한 페이지 크기 */
export const NOTIFICATION_PAGE_SIZE = 20;

/** 비슷한 상품 기본 개수 */
export const SIMILAR_PRODUCTS_LIMIT = 8;

/**
 * 관심상품·알림 기능을 쓸 수 있는 환경인지 확인합니다.
 * localStorage가 막힌 브라우저에서는 false이며, 화면은 관련 UI를 그리지 않아야 합니다.
 */
export function isUserFeatureAvailable(): boolean {
  return getClientId() !== null;
}

/** 익명 ID 헤더를 만듭니다. ID를 만들 수 없으면 요청을 보내지 않고 오류를 던집니다. */
function userHeaders(): Record<string, string> {
  const clientId = getClientId();
  if (!clientId) {
    throw new ApiRequestError('사용자 식별자를 만들 수 없습니다');
  }
  return { [CLIENT_ID_HEADER]: clientId };
}

/** 상품 ID를 경로에 안전하게 넣습니다. */
const productPath = (productId: string): string => encodeURIComponent(productId);

// ── 관심상품 ────────────────────────────────────────────────────────────────

export function getWatchlist(): Promise<WatchlistItem[]> {
  return fetchAPI<WatchlistItem[]>('/api/v1/watchlist', { headers: userHeaders() });
}

export function addToWatchlist(productId: string): Promise<WatchlistItem> {
  return fetchAPI<WatchlistItem>(`/api/v1/watchlist/${productPath(productId)}`, {
    method: 'POST',
    headers: userHeaders(),
  });
}

export async function removeFromWatchlist(productId: string): Promise<void> {
  // 삭제 응답의 data는 null이므로 값을 돌려주지 않습니다.
  await fetchAPI<null>(`/api/v1/watchlist/${productPath(productId)}`, {
    method: 'DELETE',
    headers: userHeaders(),
  });
}

/** 알림 조건을 통째로 교체합니다. 서버는 저장 직후 이 상품의 조건을 바로 평가합니다. */
export function updateAlertSettings(productId: string, settings: AlertSettings): Promise<WatchlistItem> {
  return fetchAPI<WatchlistItem>(`/api/v1/watchlist/${productPath(productId)}/alerts`, {
    method: 'PUT',
    headers: userHeaders(),
    body: JSON.stringify(settings),
  });
}

// ── 알림 ────────────────────────────────────────────────────────────────────

/** 알림 목록. 서버가 최신순으로 정렬하므로 page와 size만 보냅니다. */
export function getNotifications(
  page: number,
  size: number = NOTIFICATION_PAGE_SIZE
): Promise<PagedResponse<NotificationItem>> {
  return fetchAPI<PagedResponse<NotificationItem>>(`/api/v1/notifications?page=${page}&size=${size}`, {
    headers: userHeaders(),
  });
}

export async function getUnreadCount(): Promise<number> {
  const result = await fetchAPI<{ unreadCount: number }>('/api/v1/notifications/unread-count', {
    headers: userHeaders(),
  });
  return result.unreadCount;
}

export function markNotificationRead(notificationId: string): Promise<NotificationItem> {
  return fetchAPI<NotificationItem>(`/api/v1/notifications/${encodeURIComponent(notificationId)}/read`, {
    method: 'PATCH',
    headers: userHeaders(),
  });
}

// ── 상품 부가 정보 (사용자와 무관하므로 헤더 없음) ─────────────────────────────

export function getPriceInsight(productId: string): Promise<PriceInsight> {
  return fetchAPI<PriceInsight>(`/api/v1/products/${productPath(productId)}/price-insight`);
}

export function getPriceForecast(productId: string): Promise<PriceForecast> {
  return fetchAPI<PriceForecast>(`/api/v1/products/${productPath(productId)}/price-forecast`);
}

export function getSimilarProducts(
  productId: string,
  limit: number = SIMILAR_PRODUCTS_LIMIT
): Promise<SimilarProducts> {
  return fetchAPI<SimilarProducts>(`/api/v1/products/${productPath(productId)}/similar?limit=${limit}`);
}

// ── 사진으로 비슷한 상품 찾기 ─────────────────────────────────────────────────

/** 원본 분리와 원본 대조는 내부 API에서만 수행합니다. */
export async function garmentMask(image: Blob): Promise<Blob | null> {
  const form = new FormData();
  form.append('image', image, 'photo.jpg');
  form.append('region', 'MASK');
  const encoded = await inferForm<string | null>('/api/v1/products/search/by-image/garment', form);
  if (!encoded) return null;
  return new Blob([Uint8Array.from(atob(encoded), char => char.charCodeAt(0))], { type: 'image/png' });
}

/** 사진 검색 조건. 값은 백엔드 enum 이름입니다. */
export interface ImageSearchFilters {
  catalogOnly?: boolean;
  garment?: string;
  mainCategory?: string;
  subCategory?: string;
  gender?: string;
  limit?: number;
}

/**
 * 사진을 올려 비슷한 세일 상품을 찾습니다.
 *
 * 다른 함수와 달리 JSON이 아니라 multipart(파일 업로드)로 보냅니다. 그래서 fetchAPI를 쓰지 않고,
 * Content-Type을 직접 지정하지 않습니다(브라우저가 파일 경계값을 포함해 자동으로 붙입니다).
 * 사진은 서버에서 벡터로 바꾸는 데만 쓰이고 저장되지 않습니다.
 */
export async function searchByImage(image: Blob, filters: ImageSearchFilters = {}): Promise<ImageSearchResult> {
  const form = new FormData();
  form.append('image', image, 'photo.jpg');
  if (filters.catalogOnly) form.append('catalogOnly', 'true');
  if (filters.garment) form.append('garment', filters.garment);
  if (filters.mainCategory) form.append('mainCategory', filters.mainCategory);
  if (filters.subCategory) form.append('subCategory', filters.subCategory);
  if (filters.gender) form.append('gender', filters.gender);
  if (filters.limit) form.append('limit', String(filters.limit));
  return inferForm<ImageSearchResult>('/api/v1/products/search/by-image', form);
}

/** 모델을 처음 불러올 때 프록시가 먼저 종료될 수 있어 내부 추론만 한 번 재시도합니다. */
async function inferForm<T>(path: string, form: FormData): Promise<T> {
  try {
    return await postForm<T>(path, form);
  } catch (error) {
    if (error instanceof ApiRequestError && [502, 503, 504].includes(error.status ?? 0)) {
      return postForm<T>(path, form);
    }
    throw error;
  }
}

/**
 * 사진과 비슷한 이미지를 웹 전체에서 찾아, 구매 가능한 공식몰 의류를 받습니다.
 * 사진은 서버를 거쳐 외부 이미지 검색 서비스(Google)로 전송됩니다.
 */
export async function searchWebByImage(image: Blob): Promise<WebImageSearchResult> {
  const form = new FormData();
  form.append('image', image, 'photo.jpg');
  return postForm<WebImageSearchResult>('/api/v1/products/search/by-image/web', form);
}

/** 사진에서 읽은 특징으로 패션 플랫폼(무신사, 지그재그, 에이블리 등)의 상품을 받습니다. 사진은 보내지 않습니다. */
export async function searchShops(query: URLSearchParams): Promise<ShopSearchResult> {
  return fetchAPI<ShopSearchResult>(`/api/v1/products/search/by-image/shops?${query}`);
}

/** multipart 요청을 보내고 표준 응답({ success, data, message })을 풉니다. */
async function postForm<T>(path: string, form: FormData): Promise<T> {
  const response = await fetch(path, { method: 'POST', body: form });
  let body: ApiResponse<T> | null = null;
  try {
    body = await response.json();
  } catch {
    // 본문이 JSON이 아닌 오류 응답(프록시 오류 등)
  }
  if (!response.ok || !body || !body.success) {
    throw new ApiRequestError(body?.message || `HTTP error! status: ${response.status}`, response.status);
  }
  return body.data;
}
