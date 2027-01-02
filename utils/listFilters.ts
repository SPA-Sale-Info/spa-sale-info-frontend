/**
 * utils/listFilters.ts - 세일 목록의 조건을 주소(URL)와 서로 바꾸는 함수
 *
 * 세일 목록(/sale)은 조건을 따로 저장하지 않고 주소 하나만 기준으로 삼습니다.
 * 예: /sale?brand=ZARA&minDiscount=30 → { brand: 'ZARA', discount: 30, ... }
 * 그래서 공유 링크, 새로고침, 뒤로 가기, 세일 탭을 눌러 전체 목록으로 돌아가기가 모두 같은 규칙으로 동작합니다.
 */
import { BRAND_METADATA, DEFAULT_SORT_VALUE, SORT_OPTIONS, isBrand } from '../types';
import type { Brand, Category, Gender } from '../types';
import { parseSearchQuery } from './parseSearchQuery';

export interface ListFilters {
  brand: Brand | 'all';
  gender: Gender | 'all';
  category: Category | 'all';
  discount: number;   // 최소 할인율 (0 = 전체)
  price: number;      // 최대 가격 (Infinity = 전체)
  sort: string;       // SORT_OPTIONS의 value
  keyword: string;
}

export const NO_FILTERS: ListFilters = {
  brand: 'all', gender: 'all', category: 'all', discount: 0, price: Infinity, sort: DEFAULT_SORT_VALUE, keyword: '',
};

const GENDER_LABEL: Record<Gender, string> = { MAN: '남성', WOMAN: '여성', UNISEX: '공용' };
const CATEGORY_LABEL: Record<Category, string> = { TOP: '상의·원피스', BOTTOM: '하의', OUTER: '아우터', SHOES: '신발', ETC: '기타' };

/** 주소의 쿼리를 읽습니다. 사람이 고칠 수 있는 값이라 모르는 값은 버리고 기본값을 씁니다. */
export function readFilters(query: Record<string, string | string[] | undefined>): ListFilters {
  const text = (name: string) => String(query[name] ?? '');
  const number = (name: string) => (/^[1-9]\d{0,8}$/.test(text(name)) ? Number(text(name)) : null);
  const brand = text('brand');
  return {
    brand: isBrand(brand) ? brand : 'all',
    gender: Object.hasOwn(GENDER_LABEL, text('gender')) ? text('gender') as Gender : 'all',
    category: Object.hasOwn(CATEGORY_LABEL, text('category')) ? text('category') as Category : 'all',
    discount: number('minDiscount') ?? 0,
    price: number('maxPrice') ?? Infinity,
    sort: SORT_OPTIONS.some(option => option.value === text('sort')) ? text('sort') : DEFAULT_SORT_VALUE,
    keyword: text('q').slice(0, 200),
  };
}

/** 기본값과 다른 조건만 주소에 적습니다. */
export function toQuery(filters: ListFilters): Record<string, string> {
  const query: Record<string, string> = {};
  if (filters.brand !== 'all') query.brand = filters.brand;
  if (filters.gender !== 'all') query.gender = filters.gender;
  if (filters.category !== 'all') query.category = filters.category;
  if (filters.sort !== DEFAULT_SORT_VALUE) query.sort = filters.sort;
  if (filters.discount > 0) query.minDiscount = String(filters.discount);
  if (Number.isFinite(filters.price)) query.maxPrice = String(filters.price);
  if (filters.keyword) query.q = filters.keyword;
  return query;
}

/** 걸려 있는 조건을 화면의 칩으로 바꿉니다. reset은 그 조건만 푸는 변경값입니다. */
export function activeConditions(filters: ListFilters): { key: string; label: string; reset: Partial<ListFilters> }[] {
  const list: { key: string; label: string; reset: Partial<ListFilters> }[] = [];
  if (filters.brand !== 'all') list.push({ key: 'brand', label: BRAND_METADATA[filters.brand].name, reset: { brand: 'all' } });
  if (filters.gender !== 'all') list.push({ key: 'gender', label: GENDER_LABEL[filters.gender], reset: { gender: 'all' } });
  if (filters.category !== 'all') list.push({ key: 'category', label: CATEGORY_LABEL[filters.category], reset: { category: 'all' } });
  if (filters.discount > 0) list.push({ key: 'discount', label: `${filters.discount}% 이상`, reset: { discount: 0 } });
  if (Number.isFinite(filters.price)) {
    // 30000 → "3만원 이하", 37500 → "37,500원 이하"
    const label = filters.price % 10000 === 0 ? `${filters.price / 10000}만원` : `${filters.price.toLocaleString('ko-KR')}원`;
    list.push({ key: 'price', label: `${label} 이하`, reset: { price: Infinity } });
  }
  if (filters.keyword) list.push({ key: 'keyword', label: `“${filters.keyword}”`, reset: { keyword: '' } });
  return list;
}

/**
 * 검색창의 글자를 조건과 안내 문구로 바꿉니다. 첫 화면과 세일 목록이 함께 씁니다.
 * 예) "5만원 이하 30% 유니클로 니트" → 5만원 이하, 30% 이상, UNIQLO, 상의, 검색어 "니트"
 */
export function readSearch(input: string, collected: Brand[]): { found: Partial<ListFilters>; notice: string | null } {
  const { keyword, brand, gender, category, maxPrice, minDiscount, ignoredMinPrice } = parseSearchQuery(input.trim());
  const named = brand && brand !== 'all' ? brand : null;
  const isCollected = named !== null && collected.includes(named);
  return {
    found: {
      keyword,
      ...(isCollected && { brand: named }),
      ...(gender && { gender }),
      ...(category && { category }),
      ...(maxPrice && { price: maxPrice }),
      ...(minDiscount && { discount: minDiscount }),
    },
    notice: named && !isCollected ? `${BRAND_METADATA[named].name} 상품은 아직 모으지 않아요. 수집을 준비하고 있어요.`
      : ignoredMinPrice ? '가격은 “5만원 이하”처럼 최대 금액으로만 찾을 수 있어요. 최소 금액은 빼고 찾았어요.'
      : null,
  };
}

/**
 * 첫 화면에서 검색하고 세일 목록으로 넘어갈 때 건네는 상자
 *
 * 주소에는 해석한 조건만 담깁니다. 적은 글자 그대로와 안내 문구는 여기에 담아 목록이 꺼내 봅니다.
 * key는 조건을 글자로 바꾼 값입니다. 목록의 조건과 같을 때만 씁니다.
 */
export const searchHandoff: {
  current: { key: string; input: string; found: Partial<ListFilters>; notice: string | null } | null;
} = { current: null };
