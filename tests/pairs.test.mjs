// 첫 화면 예시에 나오면 안 되는 옷이 빠지는지 확인합니다.
import assert from 'node:assert/strict'
import test from 'node:test'
import { livePairs, PICKS, startFrom } from '../utils/pairs.ts'

const product = (id, salePrice, more = {}) => ({ id, name: id, brandName: 'B', salePrice, imageUrl: 'x.jpg', onSale: true, ...more })
const pick = (color, ...to) => ({ shape: 'coat', color, to })

test('첫 번째 대안의 세일이 끝나면 다음 대안을 쓰고, 남은 것이 없으면 짝을 뺀다', () => {
  const products = [product('a', 50000), product('품절', 40000, { inStock: false }), product('끝남', 30000, { onSale: false })]
  const pairs = livePairs([pick('1', 'a'), pick('2', '품절', '끝남', 'a'), pick('3', '끝남', '없음')], products)
  const to = { id: 'a', name: 'a', brand: 'B', price: 50000, imageUrl: 'x.jpg' }
  assert.deepEqual(pairs, [{ shape: 'coat', color: '1', to }, { shape: 'coat', color: '2', to }])
})

test('날마다 다른 짝부터 시작하고 빠지는 짝은 없다', () => {
  assert.deepEqual(startFrom([0, 1, 2], 20820), [0, 1, 2])
  assert.deepEqual(startFrom([0, 1, 2], 20821), [1, 2, 0])
  assert.deepEqual(startFrom([], 4), [])
})

test('같은 세일 옷을 두 짝에 적지 않는다', () => {
  const ids = PICKS.flatMap(pick => pick.to)
  assert.equal(new Set(ids).size, ids.length)
  assert.ok(ids.every(id => /^[0-9a-f]{24}$/.test(id)) && PICKS.every(pick => pick.to.length))
})
