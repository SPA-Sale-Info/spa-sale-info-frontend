// 세일 종료와 확인 실패를 섞지 않는지 확인합니다.
import test from 'node:test'
import assert from 'node:assert/strict'
import { brandPhotos, checkedLabel, countByBrand, describeBrandSale, emptyBrandCopy, mixBrands, sortBrandSales, isSaleEnded } from '../utils/brandSale.ts'

test('서버가 종료를 확인한 브랜드만 할인 종료로 안내한다', () => {
  assert.equal(describeBrandSale({ brandType: 'MUJI', saleStatus: 'ENDED' }).message, '현재 할인 중이지 않습니다')
  assert.notEqual(describeBrandSale({ brandType: 'MUJI', saleStatus: 'UNKNOWN' }).state, 'ended')
})

test('saleStatus가 없는 구버전 응답은 종료로 오해하지 않는다', () => {
  assert.equal(describeBrandSale({ brandType: 'HM' }).state, 'sale')
  assert.equal(describeBrandSale(undefined).state, 'sale')
})

test('확인 날짜는 한국 날짜로 표시한다', () => {
  const label = (saleCheckedAt, saleStatus = 'ON_SALE') => checkedLabel({ brandType: 'HM', saleStatus, saleCheckedAt })
  assert.equal(label('2026-12-31T20:00:00'), '1월 1일 확인')
  assert.equal(label('2027-01-01T05:00:00+09:00'), '1월 1일 확인')
  assert.equal(label('2026-12-28T03:00:00', 'UNKNOWN'), '마지막 확인 12월 28일')
  assert.equal(label('잘못된 값'), null)
  assert.equal(label(null), null)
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

test('세일 중인 브랜드에는 종료 안내를 만들지 않는다', () => {
  assert.equal(emptyBrandCopy('ZARA', { brandType: 'ZARA', saleStatus: 'ON_SALE' }), null)
  assert.equal(emptyBrandCopy('무인양품', { brandType: 'MUJI', saleStatus: 'ENDED' }).title, '현재 할인 중이지 않습니다')
})

const item = (id, brand, discountRate, category = 'TOPS') => ({ norm: { id, brand, discountRate, category } })

test('브랜드를 번갈아 보여 주고 종류를 모르는 상품은 뒤로 보낸다', () => {
  const rows = [
    item('z1', 'ZARA', 80), item('z2', 'ZARA', 70), item('z3', 'ZARA', 60),
    item('h1', 'HM', 50), item('h2', 'HM', 90, 'ETC'),
  ]
  assert.deepEqual(mixBrands(rows).map(row => row.norm.id), ['z1', 'h1', 'z2', 'h2', 'z3'])
})

test('브랜드별 개수와 최대 할인율을 목록에서 센다', () => {
  assert.deepEqual(countByBrand([item('a', 'HM', 30), item('b', 'HM', 50), item('c', 'ZARA', 20)]), {
    HM: { saleCount: 2, maxDiscount: 50 },
    ZARA: { saleCount: 1, maxDiscount: 20 },
  })
})

test('브랜드 사진은 겉옷, 상의, 가방 순서로 그중 가장 많이 내린 상품으로 고른다', () => {
  const row = (id, brand, category, discountRate, imageUrl = `https://img.example/${id}.jpg`) => ({ norm: { id, name: id, brand, category, discountRate, imageUrl } })
  assert.deepEqual(brandPhotos([
    row('a', 'ZARA', 'TOP', 80), row('b', 'ZARA', 'OUTER', 30), row('c', 'ZARA', 'OUTER', 50), row('d', 'ZARA', 'OUTER', 70, '/placeholder.jpg'),
    row('e', 'CHARLESKEITH', 'SHOES', 50), row('토트백', 'CHARLESKEITH', 'ETC', 40),
  ]), { ZARA: 'https://img.example/c.jpg', CHARLESKEITH: 'https://img.example/토트백.jpg' })
})

test('세일이 끝나 마지막 할인 가격만 남은 상품을 안다', () => {
  const ended = '2027-01-01T07:00:00'
  assert.equal(isSaleEnded({ onSale: true, discountRate: 40 }), false)
  assert.equal(isSaleEnded({ onSale: false, discountRate: 40 }), true)
  // 할인율이 없는 UNIQLO
  assert.equal(isSaleEnded({ onSale: false, discountRate: 0, saleEndDate: ended, updatedAt: ended }), true)
  // 종료 뒤 정가를 다시 확인했거나, 세일한 적이 없는 정가 상품
  assert.equal(isSaleEnded({ onSale: false, discountRate: 0, saleEndDate: ended, updatedAt: '2027-01-04T07:00:00' }), false)
  assert.equal(isSaleEnded({ onSale: false, discountRate: 0, updatedAt: ended }), false)
})
