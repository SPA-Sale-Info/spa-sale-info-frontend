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

/**
 * "1월 1일 확인", 확인이 밀린 브랜드는 "마지막 확인 12월 28일".
 * 서버 시각에는 시간대가 없어 UTC로 읽고 한국 날짜로 보여 줍니다.
 */
export function checkedLabel(row?: BrandSaleRow): string | null {
  const iso = row?.saleCheckedAt;
  if (!iso) return null;
  const time = Date.parse(/(?:Z|[+-]\d\d:?\d\d)$/i.test(iso) ? iso : iso + 'Z');
  if (Number.isNaN(time)) return null;
  const date = new Intl.DateTimeFormat('ko-KR', { month: 'long', day: 'numeric', timeZone: 'Asia/Seoul' });
  return describeBrandSale(row).state === 'unknown' ? `마지막 확인 ${date.format(time)}` : `${date.format(time)} 확인`;
}

/** 상품이 없는 브랜드 화면의 제목과 설명. 세일 중인 브랜드면 null입니다. */
export function emptyBrandCopy(name: string, row?: BrandSaleRow): { title: string; detail: string } | null {
  const view = describeBrandSale(row);
  if (!view.message) return null;
  const checked = checkedLabel(row);
  return {
    title: view.message,
    detail: `${name} 공식몰${checked ? ` ${checked}` : ''}. ${view.state === 'ended'
      ? '할인이 시작되면 여기에 상품이 나타나요.' : '다시 확인되면 여기에 상품이 나타나요.'}`,
  };
}

const ORDER = { sale: 0, unknown: 1, ended: 2 } as const;

/** 세일 중(상품 많은 순) → 확인 지연 → 종료 순서로 정렬합니다. */
export function sortBrandSales<T extends BrandSaleRow>(rows: T[]): T[] {
  return [...rows].sort((a, b) =>
    ORDER[describeBrandSale(a).state] - ORDER[describeBrandSale(b).state]
    || (b.saleCount ?? 0) - (a.saleCount ?? 0));
}

/** mixBrands·countByBrand가 쓰는 최소 구조 (utils/api.ts의 카탈로그 항목) */
interface CatalogRow {
  norm: { id: string; brand: string; category: string; discountRate: number };
}

/**
 * 브랜드를 한 개씩 번갈아 세웁니다.
 *
 * 1) 전체를 할인율 높은 순으로 세웁니다. 종류를 알 수 없는 상품(ETC)은 뒤로 보냅니다.
 * 2) 각 상품이 자기 브랜드 안에서 몇 번째인지 셉니다.
 * 3) 그 순번으로 다시 세우면 "모든 브랜드의 1등 → 모든 브랜드의 2등 → ..."이 됩니다.
 *    sort는 순번이 같으면 1)의 순서를 그대로 유지합니다(안정 정렬).
 * 브랜드가 하나뿐이면 결과는 할인율 높은 순과 같습니다.
 */
export function mixBrands<T extends CatalogRow>(entries: T[]): T[] {
  const sorted = [...entries].sort((a, b) =>
    Number(a.norm.category === 'ETC') - Number(b.norm.category === 'ETC')
    || b.norm.discountRate - a.norm.discountRate
    || a.norm.id.localeCompare(b.norm.id));
  const seen = new Map<string, number>();
  const rank = new Map<T, number>();
  for (const entry of sorted) {
    const order = seen.get(entry.norm.brand) ?? 0;
    seen.set(entry.norm.brand, order + 1);
    rank.set(entry, order);
  }
  return sorted.sort((a, b) => rank.get(a)! - rank.get(b)!);
}

/**
 * 브랜드별 상품 수와 최대 할인율을 화면에 실제로 나오는 목록에서 셉니다.
 * 서버 집계는 중복·품절 정리 전이라, 그대로 쓰면 브랜드를 눌렀을 때의 개수와 맞지 않습니다.
 */
export function countByBrand(entries: CatalogRow[]): Record<string, { saleCount: number; maxDiscount: number }> {
  const counts: Record<string, { saleCount: number; maxDiscount: number }> = {};
  for (const { norm } of entries) {
    const row = counts[norm.brand] ??= { saleCount: 0, maxDiscount: 0 };
    row.saleCount += 1;
    row.maxDiscount = Math.max(row.maxDiscount, norm.discountRate);
  }
  return counts;
}

type PhotoRow = CatalogRow['norm'] & { name: string; imageUrl?: string };

/**
 * 첫 화면 브랜드 칸에 놓을 사진을 브랜드마다 하나씩 고릅니다.
 * 무엇을 파는 곳인지 한눈에 보이도록 겉옷, 상의, 가방 순으로 고르고 그중 할인율이 가장 높은 상품을 씁니다.
 */
export function brandPhotos(entries: { norm: PhotoRow }[]): Record<string, string> {
  const order = ({ category, name }: PhotoRow) => category === 'OUTER' ? 0 : category === 'TOP' ? 1 : name.endsWith('백') ? 2 : 3;
  const best: Record<string, PhotoRow> = {};
  for (const { norm } of entries) {
    if (!norm.imageUrl?.startsWith('https://')) continue;
    const now = best[norm.brand];
    if (!now || (order(norm) - order(now) || now.discountRate - norm.discountRate
      || norm.id.localeCompare(now.id)) < 0) best[norm.brand] = norm;
  }
  return Object.fromEntries(Object.entries(best).map(([brand, norm]) => [brand, norm.imageUrl!]));
}

/**
 * 상품의 세일이 끝나 마지막 할인 가격만 남아 있는지.
 *
 * 세일이 끝나면 서버는 가격을 그대로 두고 onSale을 false로, saleEndDate를 그 시각으로 바꿉니다.
 * 할인율이 없는 UNIQLO는 종료 날짜로 압니다. 그 뒤 정가를 다시 확인했으면(updatedAt이 더 늦으면)
 * 지금 가격이 맞으므로 끝난 세일로 보지 않습니다.
 */
export function isSaleEnded(product: {
  onSale: boolean; discountRate: number; saleEndDate?: string | null; updatedAt?: string | null;
}): boolean {
  if (product.onSale) return false;
  return product.discountRate > 0 || Boolean(product.saleEndDate && (product.updatedAt ?? '') <= product.saleEndDate);
}
