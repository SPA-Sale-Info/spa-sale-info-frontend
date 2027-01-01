import {
  BRAND_METADATA,
  isBrand,
} from '../types';
import { isSaleEnded } from './brandSale';
import { categoryFromName } from './productWords';
import type {
  ApiProduct,
  Brand,
  Category,
  Gender,
  NormalizedProduct,
} from '../types';

/**
 * FALLBACK_IMAGE - 상품 이미지 URL이 없거나 깨졌을 때 카드에 대신 표시할 이미지
 *
 * 밝은 회색 바탕에 '사진 없음'만 적혀 있습니다. 옷 그림을 넣으면 실제 상품 사진으로 오해할 수 있습니다.
 */
const FALLBACK_IMAGE = '/placeholder-product.jpg';

export const CATEGORY_GROUPS: Record<Category, string[]> = {
  TOP: ['TOP', 'SHIRT', 'T_SHIRT', 'KNIT', 'SWEATSHIRT', 'DRESS', 'BLOUSE'],
  BOTTOM: ['BOTTOM', 'PANTS', 'JEANS', 'SHORTS', 'SKIRT'],
  OUTER: ['OUTER', 'JACKET', 'COAT', 'PADDING'],
  SHOES: ['SHOES'],
  ETC: ['ETC', 'ACCESSORIES', 'BAG', 'UNCATEGORIZED', 'UNKNOWN'],
};

const CATEGORY_CODES = Object.keys(CATEGORY_GROUPS) as Category[];

/**
 * GENDER_ALIASES - 백엔드/외부 데이터의 다양한 성별 표기를 프론트 표준 코드로 변환하는 맵
 *
 * 왜 필요한가요?
 * 실제 백엔드(Heroku)는 성별을 'MEN'/'WOMEN'으로 내려주는데,
 * 프론트의 Gender 타입은 'MAN'/'WOMAN'/'UNISEX'입니다.
 * 이 매핑이 없으면 모든 상품이 기본값 'UNISEX(공용)'로 잘못 표시되고,
 * 성별 필터도 아무 상품과 매칭되지 않습니다. (실제로 발생했던 버그)
 */
const GENDER_ALIASES: Record<string, Gender> = {
  MAN: 'MAN',
  MEN: 'MAN',       // 백엔드 실제 값
  MALE: 'MAN',
  M: 'MAN',
  WOMAN: 'WOMAN',
  WOMEN: 'WOMAN',   // 백엔드 실제 값
  FEMALE: 'WOMAN',
  W: 'WOMAN',
  F: 'WOMAN',
  UNISEX: 'UNISEX',
  COMMON: 'UNISEX',
  ALL: 'UNISEX',
};

const BRAND_ALIASES: Record<string, Brand> = {
  'H&M': 'HM',
  HNM: 'HM',
  'CHARLES & KEITH': 'CHARLESKEITH',
  'CHARLES_&_KEITH': 'CHARLESKEITH',
  'CHARLES&KEITH': 'CHARLESKEITH',
  CHARLES_AND_KEITH: 'CHARLESKEITH',
  CHARLESKEITH: 'CHARLESKEITH',
  'MASSIMO DUTTI': 'MASSIMODUTTI',
  MASSIMO_DUTTI: 'MASSIMODUTTI',
  MUSINSA_STANDARD: 'MUSINSASTANDARD',
  'MUSINSA STANDARD': 'MUSINSASTANDARD',
};

const normalizeCode = (value: unknown): string => {
  if (typeof value !== 'string' && typeof value !== 'number') {
    return '';
  }

  return String(value).trim().toUpperCase().replace(/[\s-]+/g, '_');
};

export const coerceNumber = (value: unknown): number => {
  if (typeof value === 'number' && !Number.isNaN(value)) {
    return value;
  }

  if (typeof value === 'string') {
    const parsed = Number(value.replace(/[,\s원%]/g, ''));
    return Number.isNaN(parsed) ? 0 : parsed;
  }

  return 0;
};

export const normalizeStringArray = (value: unknown): string[] => {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .filter((item): item is string => typeof item === 'string')
    .map((item) => item.trim())
    .filter(Boolean);
};

export const resolveImageUrl = (rawUrl: unknown): string => {
  if (typeof rawUrl !== 'string' || rawUrl.trim() === '') {
    return FALLBACK_IMAGE;
  }

  const trimmed = rawUrl.trim();

  if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith('/')) {
    return trimmed;
  }

  return FALLBACK_IMAGE;
};

export const normalizeBrand = (product: ApiProduct): Brand => {
  const rawBrand = product.brandType ?? product.brand ?? product.brandName;
  const normalized = normalizeCode(rawBrand).replace(/_/g, '');
  const alias = BRAND_ALIASES[normalizeCode(rawBrand)] ?? BRAND_ALIASES[normalized];

  if (alias) {
    return alias;
  }

  return isBrand(normalized) ? normalized : 'UNKNOWN';
};

export const normalizeGender = (value: unknown): Gender => {
  // 'women ' → 'WOMEN' 처럼 공백 제거·대문자화 후 별칭 맵에서 표준 코드를 찾습니다.
  const normalized = normalizeCode(value).replace(/_/g, '');
  // 별칭 맵에 없는 값(빈 문자열, 알 수 없는 코드)은 안전하게 'UNISEX'로 처리합니다.
  return GENDER_ALIASES[normalized] ?? 'UNISEX';
};

export const normalizeCategory = (product: ApiProduct): {
  category: Category;
  subCategory?: string;
} => {
  const rawMainCategory = normalizeCode(product.mainCategory);
  const rawSubCategory = normalizeCode(product.category ?? product.subCategory);
  const categoryKey = rawMainCategory || rawSubCategory || 'UNCATEGORIZED';
  // 이름으로 알 수 있으면 이름을 따르고, 모를 때만 백엔드 분류를 씁니다(이유는 productWords.ts 참고).
  const named = categoryFromName(product.name ?? '');

  if ((CATEGORY_CODES as readonly string[]).includes(categoryKey)) {
    return {
      category: named ?? categoryKey as Category,
      subCategory: rawSubCategory || undefined,
    };
  }

  const match = Object.entries(CATEGORY_GROUPS).find(([, items]) => items.includes(categoryKey));

  return {
    category: named ?? (match ? match[0] as Category : 'ETC'),
    subCategory: rawSubCategory || categoryKey,
  };
};

export const normalizeProduct = (product: ApiProduct = {}): NormalizedProduct => {
  const brand = normalizeBrand(product);
  const { category, subCategory } = normalizeCategory(product);
  const originalPrice = coerceNumber(product.originalPrice);
  const salePriceSource = product.currentPrice !== undefined ? product.currentPrice : product.salePrice;
  const salePrice = coerceNumber(salePriceSource);
  const rawDiscountRate = coerceNumber(product.discountRate);
  const discountRate = rawDiscountRate > 0
    ? rawDiscountRate
    : (originalPrice
      ? Math.round(((originalPrice - salePrice) / originalPrice) * 100)
      : 0);
  const rawImageUrls = normalizeStringArray(product.imageUrls);
  const imageUrls = rawImageUrls.map(resolveImageUrl).filter(Boolean);
  const imageUrl = imageUrls[0] || resolveImageUrl(product.imageUrl);
  const rawId = product.id ?? product.productCode ?? `${brand}-${product.name ?? 'unknown'}`;
  const id = String(rawId);
  const tags = normalizeStringArray(product.tags);
  const colors = normalizeStringArray(product.colors);
  const sizes = normalizeStringArray(product.sizes);

  // 저장해 둔 옛 찜·비교 상품처럼 onSale이 없으면 할인율로 봅니다.
  const onSale = product.onSale ?? discountRate > 0;

  return {
    id,
    brand,
    brandCode: brand,
    // 브랜드 메뉴와 같은 이름을 씁니다. 서버는 'CHARLES & KEITH', 메뉴는 '찰스앤키스'라 섞어 쓰면 다른 브랜드처럼 보입니다.
    brandName: BRAND_METADATA[brand].name,
    productCode: String(product.productCode ?? id),
    name: product.name || '이름 미정',
    description: product.description || undefined,
    gender: normalizeGender(product.gender),
    category,
    mainCategory: category,
    categoryGroup: category,
    subCategory,
    originalPrice,
    salePrice,
    price: salePrice,
    currentPrice: salePrice,
    discountRate,
    onSale,
    saleEnded: isSaleEnded({ onSale, discountRate, saleEndDate: product.saleEndDate, updatedAt: product.updatedAt }),
    imageUrl,
    imageUrls: imageUrls.length > 0 ? imageUrls : [imageUrl],
    productUrl: product.productUrl || '#',
    colors,
    sizes,
    inStock: typeof product.inStock === 'boolean' ? product.inStock : undefined,
    material: product.material || undefined,
    tags,
    saleStartDate: product.saleStartDate || undefined,
    saleEndDate: product.saleEndDate || undefined,
    viewCount: coerceNumber(product.viewCount),
    likeCount: coerceNumber(product.likeCount),
    createdAt: product.createdAt || undefined,
    updatedAt: product.updatedAt || undefined,
  };
};

export const normalizeProducts = (products: ApiProduct[] = []): NormalizedProduct[] => {
  return products.map((product) => normalizeProduct(product));
};
