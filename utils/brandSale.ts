/**
 * brandSale.ts - 브랜드 세일 현황을 화면 문구로 바꾸는 순수 함수
 *
 * 세일이 "끝난 것"과 "확인하지 못한 것"을 구분합니다. 수집 장애를 세일 종료로 안내하면
 * 거짓 정보가 되므로, 종료 문구는 서버가 ENDED라고 확인해 준 경우에만 씁니다.
 */

export type SaleStatus = 'ON_SALE' | 'ENDED' | 'UNKNOWN';

/** GET /api/v1/brands/active 응답 중 현황판에 쓰는 필드 */
export interface BrandSaleRow {
  brandType: string;
  saleStatus?: SaleStatus;
  saleCount?: number | null;
  maxDiscount?: number | null;
  saleCheckedAt?: string | null;
}

export interface BrandSaleView {
  state: 'sale' | 'ended' | 'unknown';
  /** 브랜드 이름 옆에 항상 보이는 짧은 표기 (세일 중이면 null, 개수를 대신 표시) */
  label: string | null;
  /** 마우스·키보드 안내와 빈 목록 제목에 쓰는 문장 */
  message: string | null;
}

/** 서버가 saleStatus를 아직 보내지 않는 구버전이면 세일 중으로 보고 표기만 생략합니다. */
export function describeBrandSale(row?: BrandSaleRow): BrandSaleView {
  if (row?.saleStatus === 'ENDED') {
    return { state: 'ended', label: '할인 종료', message: '현재 할인 중이지 않습니다' };
  }
  if (row?.saleStatus === 'UNKNOWN') {
    return { state: 'unknown', label: '확인 지연', message: '최근 할인 정보를 확인하지 못했습니다' };
  }
  return { state: 'sale', label: null, message: null };
}

/** "1월 1일 확인". 서버 시각에는 시간대가 없어 UTC로 읽고 한국 날짜로 보여 줍니다. */
export function checkedLabel(iso?: string | null): string | null {
  if (!iso) return null;
  const time = Date.parse(/(?:Z|[+-]\d\d:?\d\d)$/i.test(iso) ? iso : iso + 'Z');
  if (Number.isNaN(time)) return null;
  const date = new Intl.DateTimeFormat('ko-KR', { month: 'long', day: 'numeric', timeZone: 'Asia/Seoul' });
  return `${date.format(time)} 확인`;
}

const ORDER = { sale: 0, unknown: 1, ended: 2 } as const;

/** 세일 중(상품 많은 순) → 확인 지연 → 종료 순서로 정렬합니다. */
export function sortBrandSales<T extends BrandSaleRow>(rows: T[]): T[] {
  return [...rows].sort((a, b) =>
    ORDER[describeBrandSale(a).state] - ORDER[describeBrandSale(b).state]
    || (b.saleCount ?? 0) - (a.saleCount ?? 0));
}
