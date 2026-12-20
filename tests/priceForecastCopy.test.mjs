// 추가 인하 확률을 화면 문구로 바꾸는 규칙을 검증합니다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { describePriceForecast } from '../utils/priceForecastCopy.ts';

const base = {
  productId: 'p1', verdict: 'FORECAST', lastDropDate: '2026-12-08', daysSinceLastDrop: 7, horizonDays: 14,
  dropProbability: 0.33, medianDaysToNextDrop: null, typicalDropPercent: 20, sampleSize: 1120,
};

test('확률과 보통 인하 폭을 한 줄로 보여준다', () => {
  assert.equal(describePriceForecast(base), '2주 안에 추가 인하 가능성 33% · 내릴 때는 보통 20%씩 내려요');
});

test('5% 미만은 숫자 대신 "낮음"', () => {
  assert.equal(describePriceForecast({ ...base, dropProbability: 0, typicalDropPercent: null }),
    '2주 안에 추가 인하 가능성은 낮아요');
});

test('주 단위가 아니면 일 단위로 쓴다', () => {
  assert.equal(describePriceForecast({ ...base, horizonDays: 10, typicalDropPercent: null }),
    '10일 안에 추가 인하 가능성 33%');
});

test('예측이 아닌 판정과 모르는 값은 아무것도 보여주지 않는다', () => {
  for (const verdict of ['UNSUPPORTED_BRAND', 'NOT_ON_SALE', 'NO_OPEN_MARKDOWN', 'INSUFFICIENT_DATA', 'NEW']) {
    assert.equal(describePriceForecast({ ...base, verdict }), null);
  }
  assert.equal(describePriceForecast({ ...base, dropProbability: null }), null);
});
