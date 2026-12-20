/**
 * components/PriceForecastSignal.tsx - 2주 안에 추가 인하될 가능성을 한 줄로 보여줍니다.
 *
 * 예: "2주 안에 추가 인하 가능성 33% · 내릴 때는 보통 20%씩 내려요"
 *
 * 지원하지 않는 브랜드이거나 호출이 실패하면 아무것도 그리지 않습니다(BuySignal과 같은 규칙).
 */

import { useEffect, useState } from 'react';
import styles from '../styles/BuySignal.module.css';
import { describePriceForecast } from '../utils/priceForecastCopy';
import { getPriceForecast } from '../utils/userApi';

interface PriceForecastSignalProps {
  productId: string;
}

export default function PriceForecastSignal({ productId }: PriceForecastSignalProps) {
  const [text, setText] = useState<string | null>(null);

  useEffect(() => {
    // 상품이 바뀌면 이전 요청의 늦은 응답이 화면을 덮어쓰지 않도록 막습니다.
    let cancelled = false;
    setText(null);
    getPriceForecast(productId)
      .then((forecast) => {
        if (!cancelled) {
          setText(describePriceForecast(forecast));
        }
      })
      .catch(() => {
        // 예측이 없는 서버이거나 일시 오류: 조용히 생략합니다.
      });
    return () => {
      cancelled = true;
    };
  }, [productId]);

  if (!text) {
    return null;
  }
  return (
    <p className={styles.signal}>
      {/* 왼쪽 동그라미 아이콘: 내려가는 그래프 모양 */}
      <span className={styles.icon} aria-hidden="true">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="m3 7 6 6 4-4 8 8" />
          <path d="M21 11v6h-6" />
        </svg>
      </span>
      <span className={styles.text}>{text}</span>
    </p>
  );
}
