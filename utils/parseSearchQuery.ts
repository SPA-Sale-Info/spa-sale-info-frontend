/**
 * utils/parseSearchQuery.ts - 자연어 검색 파서 (규칙 기반)
 *
 * ═══════════════════════════════════════════════════════════════
 * 📌 이 파일이 하는 일
 * ═══════════════════════════════════════════════════════════════
 * "5만원 이하 30% 할인 유니클로 니트" 같은 한국어 문장을
 * 실제 필터 조건(브랜드/성별/카테고리/최대가격/최소할인율)으로 변환합니다.
 * 매칭되지 않은 나머지 단어는 일반 검색 키워드로 남깁니다.
 *
 * ⚠️ 정직한 설명:
 * 이것은 LLM이 아니라 "규칙 기반(정규식/사전 매칭)" 파서입니다.
 * 외부 API 키 없이 100% 클라이언트에서 동작하므로 비용/지연이 없고,
 * 데모/오프라인에서 항상 같은 결과를 냅니다. 더 유연한 해석이 필요하면
 * 이 함수를 LLM 호출(문장 → 필터 JSON)로 교체할 수 있도록 반환 형태를
 * 동일하게 설계했습니다.
 *
 * Java/Spring 비유:
 * 검색어를 받아 Specification/QueryDSL 조건으로 변환하는 파서 컴포넌트와 유사합니다.
 */

import { BRAND_CODES, BRAND_METADATA } from '../types/index.ts';
import { categoryFromName } from './productWords.ts';
import type { Brand, Gender, Category } from '../types';

/**
 * ParsedQuery - 파싱 결과 구조
 * 각 필드는 "해석에 성공한 경우에만" 채워집니다(없으면 undefined).
 * keyword에는 필터로 해석되지 않은 나머지 텍스트가 들어갑니다.
 */
export interface ParsedQuery {
  keyword: string;          // 필터로 소비되고 남은 일반 검색어
  brand?: Brand | 'all';
  gender?: Gender | 'all';
  category?: Category | 'all';
  maxPrice?: number;        // "N원 이하" → 최대 가격
  minDiscount?: number;     // "N% 이상" → 최소 할인율
  ignoredMinPrice?: boolean; // "N원 이상"처럼 지원하지 않는 최소 가격을 뺐으면 true
}

/**
 * 브랜드 별칭 사전 — 한글/영문 표기를 브랜드 코드로 매핑합니다.
 * (정규화: 소문자 + 공백/기호 제거 후 비교)
 */
const BRAND_KEYWORDS: Record<string, Brand> = {
  '망고': 'MANGO', 'mango': 'MANGO',
  '마시모두띠': 'MASSIMODUTTI', '마시모두티': 'MASSIMODUTTI', 'massimodutti': 'MASSIMODUTTI',
  '유니클로': 'UNIQLO', 'uniqlo': 'UNIQLO',
  '자라': 'ZARA', 'zara': 'ZARA',
  '에이치엔엠': 'HM', 'hm': 'HM', 'h&m': 'HM', '에이치앤엠': 'HM',
  '무지': 'MUJI', 'muji': 'MUJI', '무인양품': 'MUJI',
  '찰스앤키스': 'CHARLESKEITH', '찰스앤키스즈': 'CHARLESKEITH',
  'charleskeith': 'CHARLESKEITH', 'charles&keith': 'CHARLESKEITH',
  '아르켓': 'ARKET', '코스': 'COS', '에잇세컨즈': 'EIGHTSECONDS', '8세컨즈': 'EIGHTSECONDS',
  '무신사스탠다드': 'MUSINSASTANDARD', '무탠다드': 'MUSINSASTANDARD',
  // 화면에 쓰는 이름(ARKET, 탑텐, 미쏘 등)은 브랜드 목록에서 그대로 가져옵니다.
  ...Object.fromEntries(BRAND_CODES.filter(code => code !== 'UNKNOWN')
    .map(code => [BRAND_METADATA[code].name.toLowerCase().replace(/[\s\-&]/g, ''), code])),
};

/**
 * 성별 키워드 사전
 */
const GENDER_KEYWORDS: Record<string, Gender> = {
  '남성': 'MAN', '남자': 'MAN', '맨즈': 'MAN', 'men': 'MAN', 'man': 'MAN',
  '여성': 'WOMAN', '여자': 'WOMAN', '우먼': 'WOMAN', 'women': 'WOMAN', 'woman': 'WOMAN',
  '공용': 'UNISEX', '유니섹스': 'UNISEX', 'unisex': 'UNISEX',
};

/**
 * 종류만 뜻하는 말. 상품명에는 거의 쓰이지 않아 검색어로 남기면 결과가 0개가 됩니다.
 * 그래서 종류 조건으로만 바꾸고 검색어에서는 뺍니다.
 */
const GENERIC_WORDS = ['상의', '하의', '바지', '아우터', '겉옷', '외투', '신발', '구두'];

/** 모든 상품이 할인 상품이라 뜻이 없는 말. 남겨 두면 상품명에 없어 결과가 0개가 됩니다. */
const FILLER_WORDS = ['세일', '할인', '할인중', '세일중', '특가', 'sale', '세일상품', '할인상품', '상품', '추천'];

/** 몰마다 상의·아우터로 나뉘어 있어, 종류를 정하면 오히려 상품이 빠지는 말. 검색어로만 씁니다. */
const AMBIGUOUS = /가디건|카디건|베스트|조끼|집업/;

/**
 * 문자열 정규화: 소문자 + 공백/기호 제거 (별칭 매칭용)
 */
const normalize = (s: string): string => s.toLowerCase().replace(/[\s\-&]/g, '');

/** 여러 가지로 적은 금액을 "숫자+원" 한 가지로 바꿉니다. "3만5천" → "35000원", "5~10만원" → "100000원"(범위는 뒤쪽 금액) */
const plainPrices = (text: string): string => text
  .replace(/(\d),(?=\d{3})/g, '$1')
  // "5만 원피스"의 '원'은 금액이 아닙니다.
  .replace(/(\d+(?:\.\d+)?)\s*만(?:\s*(\d)\s*천|\s*(\d{4})(?!\d))?(?:\s*원(?!피스))?/g, (_, man, thousand = 0, rest = 0) =>
    `${Math.round(Number(man) * 10000) + Number(thousand) * 1000 + Number(rest)}원 `)
  .replace(/(\d)\s*천\s*원/g, (_, thousand) => `${thousand}000원 `)
  .replace(/(\d{4,})\s*원(?!피스)/g, '$1원 ')
  .replace(/\d+\s*원?\s*[~-]\s*(?=\d{4,}원)/g, '');

/**
 * parseSearchQuery - 자연어 검색어를 필터 조건으로 변환합니다.
 *
 * @param raw - 사용자가 입력한 원문 (예: "5만원 이하 검정 니트 유니클로")
 * @returns ParsedQuery
 */
export function parseSearchQuery(raw: string): ParsedQuery {
  const result: ParsedQuery = { keyword: '' };
  // 남은 텍스트(여기서 필터로 인식된 부분을 점점 제거해 나갑니다)
  let remaining = ` ${plainPrices(raw)} `;

  // ── 1) 가격 ── "5만원 이하", "50,000원까지", "3만원대", 그리고 "10만원 코트"처럼 금액만 적은 경우
  // 최소 가격 조건은 없어서 "5만원 이상"은 빼고, 화면이 그렇게 알려 줍니다.
  const minimum = /\d{4,}원\s*(?:이상|부터|초과|넘는|넘게|~)/;
  if (minimum.test(remaining)) {
    result.ignoredMinPrice = true;
    remaining = remaining.replace(minimum, ' ');
  }
  const limit = remaining.match(/(\d{4,})(?:원|(?=\s*(?:이하|이내|미만|까지|아래|밑|under)))(?:\s*(이하|이내|미만|까지|아래|밑|짜리|under|대(?![가-힣])))?/i);
  if (limit) {
    const price = Number(limit[1]);
    // "3만원대"는 39,999원까지, "5천원대"는 5,999원까지입니다.
    result.maxPrice = limit[2] === '대' ? price + (price % 10000 === 0 ? 9999 : 999) : price;
    remaining = remaining.replace(limit[0], ' ');
  }

  // ── 2) 할인율: "30% 이상", "30프로 이상", "반값" ──
  if (/반\s*값|반\s*가/.test(remaining)) {
    result.minDiscount = 50;
    remaining = remaining.replace(/반\s*값|반\s*가/g, ' ');
  } else {
    const discountMatch = remaining.match(/(\d{1,2})\s*(%|프로|퍼센트|퍼)\s*(이상|넘는|over)?/i);
    if (discountMatch) {
      result.minDiscount = Number(discountMatch[1]);
      remaining = remaining.replace(discountMatch[0], ' ');
    }
  }

  // ── 3) 브랜드 ── (정규화 비교로 토큰을 찾고 제거)
  remaining = remaining.replace(/massimo\s+dutti/gi, 'massimodutti').replace(/마시모\s+두띠/g, '마시모두띠');
  for (const token of remaining.trim().split(/\s+/)) {
    if (!token) continue;
    const brand = BRAND_KEYWORDS[normalize(token)];
    if (brand) {
      result.brand = brand;
      remaining = remaining.replace(token, ' ');
      break;
    }
    // "유니클로니트"처럼 붙여 쓴 경우. 뒤가 옷 이름일 때만 나눕니다("코스튬"은 COS가 아닙니다).
    // "무지티"는 무늬 없는 티라는 뜻으로 더 많이 쓰므로 나누지 않습니다.
    const prefix = Object.keys(BRAND_KEYWORDS).find(name => /^[가-힣]/.test(name) && name !== '무지' && token.startsWith(name)
      && (GENERIC_WORDS.includes(token.slice(name.length)) || categoryFromName(token.slice(name.length))));
    if (prefix) {
      result.brand = BRAND_KEYWORDS[prefix];
      remaining = remaining.replace(token, token.slice(prefix.length));
      break;
    }
  }

  // ── 4) 성별 ──
  for (const token of remaining.trim().split(/\s+/)) {
    if (!token) continue;
    const gender = GENDER_KEYWORDS[normalize(token)];
    if (gender) {
      result.gender = gender;
      remaining = remaining.replace(token, ' ');
      break;
    }
  }

  // ── 5) 카테고리 ── 상품명과 같은 규칙으로 읽습니다("니트 팬츠"는 하의).
  // 겉옷·외투는 상품명 사전에 없는 말이라 여기서만 아우터로 봅니다.
  const words = remaining.trim().replace(/겉옷|외투/g, '아우터');
  const category = AMBIGUOUS.test(words) ? null : categoryFromName(words);
  if (category) {
    result.category = category;
    remaining = remaining.split(/\s+/).filter(word => !GENERIC_WORDS.includes(word)).join(' ');
  }

  // 남은 텍스트를 정리해 일반 검색어로 사용합니다.
  result.keyword = remaining.split(/\s+/).filter(word => word && !FILLER_WORDS.includes(word.toLowerCase())).join(' ');

  return result;
}
