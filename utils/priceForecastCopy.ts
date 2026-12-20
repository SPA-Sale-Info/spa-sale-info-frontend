/**
 * utils/priceForecastCopy.ts - 추가 인하 확률을 화면 문구로 바꿉니다 (순수 함수)
 *
 * 같은 브랜드 상품들의 인하 간격으로 추정한 확률이라 날짜를 약속하지 않습니다.
 * "기다리세요/지금 사세요" 같은 권유 없이 수치만 적습니다.
 *
 * 이 파일은 Node 내장 테스트 러너가 그대로 실행하므로 타입 외에는 import 하지 않습니다.
 */

import type { PriceForecast } from '../types';

/** 0%로 나와도 실제로는 몇 % 남아 있어(백테스트 2~3%) 이 아래는 "낮음"으로만 씁니다. */
const LOW_PROBABILITY = 0.05;

/** 보여줄 것이 없으면 null을 돌려주고, 화면은 아무것도 그리지 않습니다. */
export function describePriceForecast(forecast: PriceForecast): string | null {
  const { verdict, dropProbability, horizonDays, typicalDropPercent } = forecast;
  if (verdict !== 'FORECAST' || dropProbability === null) {
    return null;
  }
  const period = horizonDays % 7 === 0 ? `${horizonDays / 7}주` : `${horizonDays}일`;
  const chance =
    dropProbability < LOW_PROBABILITY
      ? `${period} 안에 추가 인하 가능성은 낮아요`
      : `${period} 안에 추가 인하 가능성 ${Math.round(dropProbability * 100)}%`;
  return typicalDropPercent ? `${chance} · 내릴 때는 보통 ${typicalDropPercent}%씩 내려요` : chance;
}
