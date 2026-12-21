// 렌더링 전 HTML에 검색엔진이 따라갈 수 있는 실제 URL이 있는지 확인합니다.
import assert from 'node:assert/strict'
const base = process.env.SMOKE_URL || 'http://localhost:3327'
const site = 'https://spa-sale-info.com'
async function get(path, status = 200) {
  const res = await fetch(base + path)
  assert.equal(res.status, status, path)
  return res.text()
}
const robots = await get('/robots.txt')
assert.ok(robots.includes('Sitemap: ' + site + '/sitemap.xml') && !robots.includes('/_next/'))
const home = await get('/')
assert.ok(home.includes('href="/brands/zara"') && home.includes('rel="canonical" href="' + site + '/"'))
const xml = await get('/sitemap.xml')
const urls = [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map(m => m[1])
assert.ok(urls.every(url => url.startsWith(site + '/')))
assert.equal(new Set(urls).size, urls.length)
const detail = urls.find(url => url.startsWith(site + '/product/'))
assert.ok(detail)
const html = await get(detail.slice(site.length))
assert.ok(html.includes('rel="canonical" href="' + detail + '"'))
assert.ok(html.includes('"@type":"Product"') && html.includes('<h1'))
const brand = await get('/brands/zara')
assert.ok(brand.includes('href="/brands/zara?page=2"'))
assert.ok((await get('/brands/zara?page=2')).includes('href="' + site + '/brands/zara?page=2"'))
assert.ok((await get('/categories/outer')).includes('아우터'))
await get('/brands/not-a-brand', 404)
await get('/product/000000000000000000000000', 404)
console.log({ urls: urls.length, detail })
