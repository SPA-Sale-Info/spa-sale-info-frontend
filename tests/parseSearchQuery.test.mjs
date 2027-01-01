// 검색창에 적은 문장을 조건으로 바꾸는 규칙을 확인합니다.
import test from 'node:test'
import assert from 'node:assert/strict'
import { parseSearchQuery } from '../utils/parseSearchQuery.ts'

const cases = {
  '니트 5만원 이하': { keyword: '니트', category: 'TOP', maxPrice: 50000 },
  '니트 5만원 미만': { keyword: '니트', category: 'TOP', maxPrice: 50000 },
  '10만원 코트': { keyword: '코트', category: 'OUTER', maxPrice: 100000 },
  '3만원대 셔츠': { keyword: '셔츠', category: 'TOP', maxPrice: 39999 },
  '3만5천원까지 니트': { keyword: '니트', category: 'TOP', maxPrice: 35000 },
  '50,000원 이하 니트': { keyword: '니트', category: 'TOP', maxPrice: 50000 },
  '50000 이하 니트': { keyword: '니트', category: 'TOP', maxPrice: 50000 },
  '50% 세일 코트': { keyword: '코트', category: 'OUTER', minDiscount: 50 },
  '자라 할인': { keyword: '', brand: 'ZARA' },
  '유니클로니트': { keyword: '니트', brand: 'UNIQLO', category: 'TOP' },
  '유니클로바지': { keyword: '', brand: 'UNIQLO', category: 'BOTTOM' },
  '여성 검정 니트': { keyword: '검정 니트', gender: 'WOMAN', category: 'TOP' },
  '5만원 ~ 10만원 코트': { keyword: '코트', category: 'OUTER', maxPrice: 100000 },
  '5~10만원 코트': { keyword: '코트', category: 'OUTER', maxPrice: 100000 },
  '5만5000원 이하 니트': { keyword: '니트', category: 'TOP', maxPrice: 55000 },
  '50000원대 니트': { keyword: '니트', category: 'TOP', maxPrice: 59999 },
  '9천원 티셔츠': { keyword: '티셔츠', category: 'TOP', maxPrice: 9000 },
  '5만 원피스': { keyword: '원피스', category: 'TOP', maxPrice: 50000 },
  '무지티': { keyword: '무지티', category: 'TOP' },
  '반바지': { keyword: '반바지', category: 'BOTTOM' },
}
for (const [text, expected] of Object.entries(cases)) {
  test(text, () => assert.deepEqual(parseSearchQuery(text), expected))
}

test('최소 가격은 최대 가격으로 잘못 읽지 않는다', () => {
  for (const text of ['5만원 이상 코트', '3만5천원 이상 코트', '50000원 이상 코트', '5만원 초과 코트', '5만원~ 코트']) {
    assert.deepEqual(parseSearchQuery(text), { keyword: '코트', category: 'OUTER', ignoredMinPrice: true }, text)
  }
})

test('브랜드로 시작하지만 다른 단어인 말은 나누지 않는다', () => {
  assert.deepEqual(parseSearchQuery('코스튬'), { keyword: '코스튬' })
})
