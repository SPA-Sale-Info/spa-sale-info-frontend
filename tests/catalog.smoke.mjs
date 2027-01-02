// 실행 중인 Next 서버에서 첫 HTML과 같은 조건의 페이지별 총수를 비교합니다.
import assert from 'node:assert/strict'
const base = process.env.SMOKE_URL || 'http://localhost:3327'
async function page(query) {
  const res = await fetch(base + '/api/catalog?' + query)
  assert.equal(res.status, 200)
  return (await res.json()).data
}
const first = await page('page=0')
const html = await (await fetch(base + '/sale')).text()
assert.ok(html.includes(first.totalElements.toLocaleString('ko-KR') + '</strong>개 상품'))
assert.equal(first.catalogTotal, first.totalElements)
assert.equal(first.products.length, 12)
const second = await page('page=1')
assert.equal(second.totalElements, first.totalElements)
assert.equal(new Set([...first.products, ...second.products].map(p => p.id)).size, 24)
const brand = await page('brands=ZARA')
assert.ok(brand.totalElements > 0 && brand.totalElements < first.totalElements)
assert.equal(brand.catalogTotal, first.totalElements)
assert.equal((await page('brands=ZARA&sortBy=price&sortDirection=asc')).totalElements, brand.totalElements)
assert.equal((await page('keyword=__no_such_product_50237__')).totalElements, 0)
assert.equal((await fetch(base + '/api/catalog?page=-1')).status, 400)
console.log({ total: first.totalElements, zara: brand.totalElements })
