// 세일 종료와 확인 실패를 섞지 않는지 확인합니다.
import test from 'node:test'
import assert from 'node:assert/strict'
import { checkedLabel, describeBrandSale, sortBrandSales } from '../utils/brandSale.ts'

test('서버가 종료를 확인한 브랜드만 할인 종료로 안내한다', () => {
  assert.equal(describeBrandSale({ brandType: 'MUJI', saleStatus: 'ENDED' }).message, '현재 할인 중이지 않습니다')
  assert.notEqual(describeBrandSale({ brandType: 'MUJI', saleStatus: 'UNKNOWN' }).state, 'ended')
})

test('saleStatus가 없는 구버전 응답은 종료로 오해하지 않는다', () => {
  assert.equal(describeBrandSale({ brandType: 'HM' }).state, 'sale')
  assert.equal(describeBrandSale(undefined).state, 'sale')
})

test('확인 날짜는 한국 날짜로 표시한다', () => {
  assert.equal(checkedLabel('2026-12-31T20:00:00'), '1월 1일 확인')
  assert.equal(checkedLabel('2027-01-01T05:00:00+09:00'), '1월 1일 확인')
  assert.equal(checkedLabel('잘못된 값'), null)
  assert.equal(checkedLabel(null), null)
})

test('세일 중인 브랜드를 많은 순으로 먼저 보여 준다', () => {
  const rows = [
    { brandType: 'MUJI', saleStatus: 'ENDED', saleCount: 0 },
    { brandType: 'ARKET', saleStatus: 'ON_SALE', saleCount: 600 },
    { brandType: 'COS', saleStatus: 'UNKNOWN', saleCount: 900 },
    { brandType: 'ZARA', saleStatus: 'ON_SALE', saleCount: 3000 },
  ]
  assert.deepEqual(sortBrandSales(rows).map(row => row.brandType), ['ZARA', 'ARKET', 'COS', 'MUJI'])
})
