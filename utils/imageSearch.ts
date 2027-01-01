/**
 * utils/imageSearch.ts - 사진으로 비슷한 상품 찾기의 판단 로직 (순수 함수)
 *
 * 화면(pages/search-by-image.tsx)에서 쓰는 "판단"만 모았습니다. 파일을 받아도 되는지, 얼마나 줄일지,
 * 서버 응답을 어떤 화면 상태로 보여줄지를 정합니다. 브라우저 API나 네트워크를 쓰지 않아 Node 테스트로 검증합니다.
 *
 * 문구 원칙: 결과는 "이미지가 비슷한 정도"로 고른 것일 뿐입니다. "N% 일치", "같은 제품" 같은 표현을 쓰지 않습니다.
 */

import type { ImageSearchResult, WebImageSearchResult } from '../types';

/** 올릴 수 있는 원본 사진의 최대 크기 (올리기 전에 줄이므로 원본 기준) */
export const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;

/** 서버로 보내기 전에 맞출 긴 변의 최대 픽셀 */
export const MAX_IMAGE_EDGE = 1024;

export type FileCheck = { ok: true } | { ok: false; reason: string };

/** 선택한 파일을 받아도 되는지 확인합니다. */
export function validateImageFile(file: { type: string; size: number }): FileCheck {
  if (!file.type || !file.type.startsWith('image/')) {
    return { ok: false, reason: '이미지 파일만 올릴 수 있어요.' };
  }
  if (file.size <= 0) {
    return { ok: false, reason: '빈 파일이에요. 다른 사진을 골라 주세요.' };
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return { ok: false, reason: '사진이 너무 커요. 15MB 이하의 사진을 올려 주세요.' };
  }
  return { ok: true };
}

/** 비율을 지키면서 긴 변이 maxEdge 이하가 되는 크기를 계산합니다. 작은 사진은 키우지 않습니다. */
export function fitWithin(width: number, height: number, maxEdge: number): { width: number; height: number } {
  const longest = Math.max(width, height);
  if (longest <= maxEdge) {
    return { width, height };
  }
  const scale = maxEdge / longest;
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

/** 검색 뒤 화면이 보여줄 상태 */
export type SearchView =
  | { kind: 'results' }
  | { kind: 'empty'; message: string }
  | { kind: 'unavailable'; message: string; retryable: boolean };

const GENERIC_FAILURE = '검색하지 못했어요. 잠시 후 다시 시도해 주세요.';

/** 서버가 정상 응답(200)했을 때: 결과가 있으면 목록, 없으면 이유에 맞는 안내를 고릅니다. */
export function describeSearchOutcome(result: ImageSearchResult): SearchView {
  if (result.items.length > 0) {
    return { kind: 'results' };
  }
  switch (result.unavailableReason) {
    case 'DISABLED':
      return { kind: 'unavailable', message: '지금은 사진 검색을 쓸 수 없어요.', retryable: false };
    case 'SEARCH_ERROR':
      return { kind: 'unavailable', message: GENERIC_FAILURE, retryable: true };
    default:
      // NO_MATCH, 그리고 서버가 나중에 추가할 수 있는 모르는 값
      return {
        kind: 'empty',
        message: '비슷한 상품을 찾지 못했어요. 다른 사진이나 필터로 다시 찾아보세요.',
      };
  }
}

const DETECTED_LABELS: Record<string, string> = {
  SHIRT: '셔츠', T_SHIRT: '티셔츠', KNIT: '니트', SWEATSHIRT: '맨투맨/후드', PANTS: '팬츠', JEANS: '청바지',
  SHORTS: '반바지', JACKET: '재킷', COAT: '코트', PADDING: '패딩', DRESS: '원피스', SKIRT: '스커트',
  SHOES: '신발', BAG: '가방', ACCESSORIES: '액세서리',
};
const WIDENED_LABELS: Record<string, string> = {
  TOP: '상의', BOTTOM: '하의', OUTER: '아우터', DRESS: '원피스', SKIRT: '스커트', SHOES: '신발', ETC: '잡화',
};

/** 사진에서 종류를 인식해 좁혀 찾았을 때 결과 위에 보여줄 한 줄. 인식하지 않았으면 null입니다. */
export function describeDetection(result: ImageSearchResult): string | null {
  // 상품명에서 확인한 특징과 사진에서 추정한 특징을 구분합니다.
  const details = result.detectedDetails ?? [];
  // 자동 검색에서만 대분류보다 실제로 적용된 가디건 필터를 먼저 안내합니다.
  if (result.detectedCategory === 'KNIT' && !result.widenedTo && details.includes('가디건')) {
    const traits = details.filter(word => word !== '가디건');
    return traits.length
      ? `사진을 가디건으로 인식했어요. ${traits.join(' · ')} 특징을 참고해 비슷한 가디건을 골랐어요.`
      : '사진을 가디건으로 인식해 가디건만 찾았어요.';
  }
  if (details.includes('체크')) {
    const checked = result.items.some(item => item.matchedDetails?.includes('체크'));
    return checked
      ? '사진의 체크 무늬를 기준으로 골랐어요. 가디건만 보려면 가디건을 선택하세요.'
      : '체크 무늬가 확인된 상품이 없어 선택한 종류의 다른 무늬도 보여 드려요.';
  }
  if (details.includes('트렌치') && result.items.some(item => item.matchedDetails?.includes('트렌치'))) {
    if (details.includes('롱')) return '긴 트렌치코트로 인식해 숏·크롭 표기가 있는 상품은 뺐어요.';
    if (details.includes('크롭')) return '짧은 트렌치로 인식해 숏·크롭 상품을 찾았어요.';
  }
  const detected = result.detectedCategory ? DETECTED_LABELS[result.detectedCategory] : undefined;
  const widened = result.widenedTo ? WIDENED_LABELS[result.widenedTo] : undefined;
  if (!detected) {
    return widened ? `사진과 비슷한 상품을 ${widened} 전체에서 찾았어요.` : null;
  }
  return widened
    ? `사진을 ${detected}(으)로 인식했어요. 비슷한 상품을 ${widened} 전체에서 찾았어요.`
    : `사진을 ${detected}(으)로 인식해 ${detected}만 찾았어요. 다른 종류를 보려면 위에서 분류를 고르세요.`;
}

/** 요청이 실패했을 때(HTTP 오류, 네트워크 오류): 상태 코드에 맞는 안내를 고릅니다. */
export function describeSearchFailure(status: number | undefined, serverMessage?: string): SearchView {
  if (status === 429) {
    return { kind: 'unavailable', message: '요청이 많아요. 잠시 후 다시 시도해 주세요.', retryable: true };
  }
  if (status === 413) {
    return { kind: 'unavailable', message: '사진이 너무 커요. 다른 사진으로 시도해 주세요.', retryable: false };
  }
  if (status === 400) {
    // 서버가 이유를 알려준 경우(예: 이미지를 읽을 수 없음) 그 문구를 그대로 보여줍니다.
    return {
      kind: 'unavailable',
      message: serverMessage || '사진을 처리할 수 없어요. 다른 사진으로 시도해 주세요.',
      retryable: false,
    };
  }
  return { kind: 'unavailable', message: GENERIC_FAILURE, retryable: true };
}

/** 분류 필터 한 칸. mainCategory나 subCategory 중 하나만 갖습니다("전체"는 둘 다 없음). */
export interface CategoryFilter {
  garment?: string;
  label: string;
  mainCategory?: string;
  subCategory?: string;
}

/**
 * 분류 필터. 값은 백엔드 enum 이름입니다.
 * 가방과 신발은 세부 분류(subCategory)로 찾습니다. 브랜드마다 대분류가 ETC나 SHOES로 다르게 들어와 있기 때문입니다.
 */
export const CATEGORY_FILTERS: CategoryFilter[] = [
  { label: '전체' },
  { label: '상의', mainCategory: 'TOP' },
  { label: '가디건', subCategory: 'KNIT', garment: 'CARDIGAN' },
  { label: '트렌치코트', mainCategory: 'OUTER', garment: 'TRENCH' },
  { label: '패딩', mainCategory: 'OUTER', garment: 'PUFFER' },
  { label: '하의', mainCategory: 'BOTTOM' },
  { label: '아우터', mainCategory: 'OUTER' },
  { label: '원피스', mainCategory: 'DRESS' },
  { label: '스커트', mainCategory: 'SKIRT' },
  { label: '가방', subCategory: 'BAG' },
  { label: '신발', subCategory: 'SHOES' },
];

/** 성별 필터. 값은 백엔드 enum 이름입니다(화면의 Gender 타입과 표기가 다릅니다). */
export const GENDER_FILTERS: { label: string; gender?: string }[] = [
  { label: '전체' },
  { label: '여성', gender: 'WOMEN' },
  { label: '남성', gender: 'MEN' },
];

// ── 웹에서 찾은 SPA 브랜드 상품 ───────────────────────────────────────────────

/** 웹 결과 영역이 보여줄 상태. hidden이면 영역 자체를 그리지 않습니다. */
export type WebView =
  | { kind: 'results' }
  | { kind: 'hidden' }
  | { kind: 'note'; message: string };

/** 사진이나 원본 상품명은 외부 검색 주소에 넣지 않습니다. */
export function shoppingQuery(result: ImageSearchResult, category: number, part: string): string {
  const details = result.detectedDetails ?? [];
  const kind = category > 0 ? CATEGORY_FILTERS[category]?.label
    : details.includes('가디건') ? '가디건' : details.includes('트렌치') ? '트렌치코트'
    : details.includes('패딩') ? '패딩' : DETECTED_LABELS[result.detectedCategory ?? ''];
  const traits = details.filter(word => /^(그레이|블랙|화이트|베이지|브라운|네이비|블루|그린|레드|핑크|퍼플|오렌지|옐로우|케이블|체크|스트라이프|플로럴|롱|크롭)$/.test(word));
  return [...traits, kind || part].join(' ');
}

/** 판매 검증 카드와 구분하여 사용자가 직접 실행하는 검색만 제공합니다. */
export function shoppingLinks(query: string) {
  const keyword = encodeURIComponent(query);
  return [
    ['무신사', 'https://www.musinsa.com/search/goods?keyword=' + keyword],
    ['29CM', 'https://www.29cm.co.kr/search?keyword=' + keyword],
    ['네이버 쇼핑', 'https://search.shopping.naver.com/search/all?query=' + keyword],
    ['Google 쇼핑', 'https://www.google.com/search?tbm=shop&gl=kr&hl=ko&q=' + keyword],
  ];
}

const WEB_FAILURE = '웹 검색을 하지 못했어요.';

/** 서버가 정상 응답했을 때의 웹 결과 상태. 기능이 꺼진 서버에서는 영역을 숨깁니다. */
export function describeWebOutcome(result: WebImageSearchResult): WebView {
  if (result.items.some(purchasable)) {
    return { kind: 'results' };
  }
  switch (result.unavailableReason) {
    case 'DISABLED':
      return { kind: 'hidden' };
    case 'QUOTA_EXCEEDED':
      return { kind: 'note', message: '이번 달 웹 검색 한도를 모두 썼어요.' };
    case 'SEARCH_ERROR':
      return { kind: 'note', message: WEB_FAILURE };
    default:
      return { kind: 'note', message: 'Google 이미지 결과에서 국내 판매가와 재고를 확인한 상품이 없어요.' };
  }
}

/** 웹 검색 요청이 실패했을 때의 상태. 이 기능이 없는 서버(404)에서는 영역을 숨깁니다. */
export function describeWebFailure(status: number | undefined): WebView {
  if (status === 404) {
    return { kind: 'hidden' };
  }
  if (status === 429) {
    return { kind: 'note', message: '요청이 많아요. 잠시 후 다시 시도해 주세요.' };
  }
  return { kind: 'note', message: WEB_FAILURE };
}

/**
 * 외부 검색 서비스가 돌려준 주소를 링크나 이미지 주소로 써도 되는지 확인합니다.
 * http(s) 절대 주소만 허용합니다(javascript:, data: 같은 주소가 링크로 들어가는 것을 막기 위해).
 */
export function safeHttpUrl(url: string | null | undefined): string | null {
  if (!url || !/^https?:\/\//i.test(url)) {
    return null;
  }
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? url : null;
  } catch {
    return null;
  }
}

/** 분류를 바꿀 때도 좌표 입력 없이 해당 옷을 다시 감지합니다. */
export function garmentRegion(filter: CategoryFilter): string {
  if (filter.subCategory === 'SHOES' || filter.subCategory === 'BAG') return filter.subCategory;
  if (filter.mainCategory === 'DRESS') return 'DRESS';
  if (filter.mainCategory === 'BOTTOM' || filter.mainCategory === 'SKIRT') return 'LOWER';
  return filter.mainCategory || filter.garment ? 'UPPER' : 'AUTO';
}

/** 구버전 서버의 광고·이미지 단독 응답에는 검증된 판매가가 없습니다. */
export function purchasable(item: WebImageSearchResult['items'][number]): boolean {
  return Number.isInteger(item.priceKrw) && (item.priceKrw ?? 0) > 0
    && !!safeHttpUrl(item.pageUrl)?.startsWith('https://')
    && !!safeHttpUrl(item.imageUrl)?.startsWith('https://');
}

/** 겹쳐 입은 상의는 필터에 맞는 레이어를 우선하고 단독 사진은 기존 상의를 사용합니다. */
export function matchingPart<T extends { id: number }>(parts: T[], filter: CategoryFilter): T | undefined {
  const region = garmentRegion(filter);
  const order: Record<string, number[]> = {
    UPPER: filter.mainCategory === 'TOP' ? [19, 4] : [18, 4],
    LOWER: [5], DRESS: [7], SHOES: [9], BAG: [16],
  };
  for (const id of order[region] ?? []) {
    const part = parts.find(item => item.id === id);
    if (part) return part;
  }
  return undefined;
}

/** Next 이미지 프록시에는 공개 상품 CDN의 고정된 상품 사진 경로만 전달합니다. */
export function catalogPhotoPath(url?: string | null): string | undefined {
  if (!url || url.length > 1500) return;
  // 공개 의류 CDN의 상품 경로만 허용합니다. 임의의 쿼리나 호스트는 전달하지 않습니다.
  const other = /^https:\/\/(?:image\.hm\.com\/assets\/hm|(?:static\.zara\.net|static\.massimodutti\.net)\/assets\/public|product\.mujikorea\.co\.kr\/images\/products|image\.thehyundai\.com)\/[\w/-]+\.jpe?g(?:\?(?:ts=\d+(?:&w=\d+)?|RS=\d+x\d+&AR=0&SF=webp))?$/;
  const sub = /^https:\/\/image\.uniqlo\.com\/UQ\/ST3\/kr\/imagesgoods\/(\d{6})\/sub\/krgoods_\1_sub\d+_3x4\.jpg$/;
  if (!sub.test(url) && !other.test(url) && !/^https:\/\/image\.uniqlo\.com\/UQ\/ST3\/kr\/imagesgoods\/(\d{6})\/item\/krgoods_\d{2}_\1_3x4\.jpg$/.test(url)) return;
  return `/api/catalog-photo?url=${encodeURIComponent(url)}`;
}

/** 상품명에 명시된 옷 종류를 우선합니다. 감지 면적이나 배열 순서로 구매 대상을 추측하지 않습니다. */
export function catalogTarget<T extends { id: number }>(parts: T[], product: ImageSearchResult['items'][number]['product']) {
  const name = product.name ?? '';
  const type = /원피스|드레스|\bdress\b/i.test(name) ? 'DRESS'
    : /팬츠|바지|슬랙스|청바지|스커트|쇼츠|트라우저|큐롯|레깅스/.test(name) ? 'BOTTOM'
    : /재킷|자켓|코트|점퍼|패딩|블루종|블루죵|블레이저|파카/.test(name) ? 'OUTER'
    : /셔츠|스웨터|가디건|카디건|블라우스|맨투맨|후디|풀오버/.test(name) ? 'TOP'
    : product.mainCategory;
  const ids: Record<string, number[]> = { DRESS: [7], BOTTOM: [5], SKIRT: [5], TOP: [19, 4], OUTER: [18, 4] };
  for (const id of ids[type ?? ''] ?? []) {
    const part = parts.find(p => p.id === id);
    if (part) return part;
  }
  return undefined;
}

/** 32×32 RGB 오차와 국소 차이를 함께 제한해 비슷한 배경만으로 승격하지 않습니다. */
export function samePhoto(a: Uint8ClampedArray, b: Uint8ClampedArray) {
  if (a.length !== 32 * 32 * 4 || a.length !== b.length) return false;
  let error = 0, changed = 0;
  for (let i = 0; i < a.length; i += 4) {
    const delta = Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i+1] - b[i+1]), Math.abs(a[i+2] - b[i+2]));
    error += delta;
    if (delta > 24) changed++;
  }
  return error / 1024 <= 2.5 && changed <= 20;
}

/** 색상 검증이 붙은 후보는 같은 품번의 국내 상세 링크와 재고·가격이 모두 필요합니다. */
export function purchasableColor(item: ImageSearchResult['items'][number]): boolean {
  const offer = item.colorOffer;
  if (!offer) return true;
  const code = String(item.product.productCode ?? '');
  return offer.status === 'AVAILABLE' && Number(offer.priceKrw) > 0
    && /^UNIQLO-E\d{6}-\d{3}$/.test(code)
    && !!offer.pageUrl?.startsWith('https://www.uniqlo.com/kr/ko/products/' + code.slice(7) + '/')
    && /\/\d{2}\?colorDisplayCode=\d{2}$/.test(offer.pageUrl);
}
