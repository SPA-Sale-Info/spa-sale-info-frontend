import styles from '../styles/FacetFilter.module.css';

/**
 * DetailedFilters.tsx - 할인율 / 가격대 상세 필터 (TypeScript 버전)
 *
 * ═══════════════════════════════════════════════════════════════
 * 📌 이 파일이 하는 일
 * ═══════════════════════════════════════════════════════════════
 * "할인율 N% 이상", "가격 N원 이하" 같은 세부 조건으로 상품을 좁혀줍니다.
 * 할인 정보 서비스의 핵심 필터이므로(싼 것/많이 깎인 것 찾기) UI를 활성화합니다.
 *
 * 상태는 부모(sale.tsx)가 소유하고(Lifting State Up), 이 컴포넌트는
 * 현재 선택값(selectedDiscount/selectedPrice)과 변경 콜백만 props로 받습니다.
 */

// 할인율 옵션 — value는 "이 값 이상"을 의미하는 최소 할인율(%)입니다.
const DISCOUNT_OPTIONS = [
  { label: '30% 이상', value: 30 },
  { label: '50% 이상', value: 50 },
  { label: '70% 이상', value: 70 },
];

// 가격대 옵션 — value는 "이 값 이하"를 의미하는 최대 가격(원)입니다.
const PRICE_OPTIONS = [
  { label: '3만원 이하', value: 30000 },
  { label: '5만원 이하', value: 50000 },
  { label: '10만원 이하', value: 100000 },
];

// 상세 필터에서 사용할 props 타입
interface DetailedFiltersProps {
  selectedDiscount: number;                    // 현재 선택된 최소 할인율 (0 = 전체)
  onDiscountChange: (discount: number) => void; // 할인율 변경 콜백
  selectedPrice: number;                        // 현재 선택된 최대 가격 (Infinity = 전체)
  onPriceChange: (price: number) => void;       // 가격 변경 콜백
}

/**
 * 상세 필터 컴포넌트
 */
export default function DetailedFilters({
  selectedDiscount,
  onDiscountChange,
  selectedPrice,
  onPriceChange,
}: DetailedFiltersProps) {
  return (
    <>
      <div className={styles.group} role="group" aria-labelledby="discount-filter">
        <h2 id="discount-filter" className={styles.title}>할인율</h2>
        {[{ label: '전체', value: 0 }, ...DISCOUNT_OPTIONS].map(option => (
          <button
            key={option.value}
            type="button"
            className={styles.button}
            aria-pressed={selectedDiscount === option.value}
            onClick={() => onDiscountChange(option.value)}
          >
            {option.label}
          </button>
        ))}
      </div>
      <div className={styles.group} role="group" aria-labelledby="price-filter">
        <h2 id="price-filter" className={styles.title}>가격</h2>
        {[{ label: '전체', value: Infinity }, ...PRICE_OPTIONS].map(option => (
          <button
            key={option.value}
            type="button"
            className={styles.button}
            aria-pressed={selectedPrice === option.value}
            onClick={() => onPriceChange(option.value)}
          >
            {option.label}
          </button>
        ))}
      </div>
    </>
  );
}
