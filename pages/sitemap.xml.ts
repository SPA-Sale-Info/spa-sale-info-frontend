import type { GetServerSideProps } from 'next'
import { fetchSaleCatalog } from '../utils/api'
import { visibleCollections } from '../utils/collections'

// 임의 검색어와 빈 분류는 제외하고 실제 상품 갱신일만 사용합니다.
export const getServerSideProps: GetServerSideProps = async ({ res }) => {
  const entries = await fetchSaleCatalog()
  const urls = ['/', '/sale', '/about', '/contact', '/privacy', '/terms', '/search-by-image',
    ...visibleCollections(entries).map(item => item.path)]
  const locations = urls.map(path => `<url><loc>https://spa-sale-info.com${path}</loc></url>`)
  for (const { norm } of entries) {
    if (!/^[a-zA-Z0-9_-]{1,100}$/.test(norm.id)) continue
    const updated = Date.parse(norm.updatedAt ?? '')
    const date = Number.isFinite(updated) ? `<lastmod>${new Date(updated).toISOString()}</lastmod>` : ''
    locations.push(`<url><loc>https://spa-sale-info.com/product/${norm.id}</loc>${date}</url>`)
  }
  res.setHeader('Content-Type', 'application/xml; charset=utf-8')
  res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=600')
  res.end(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${locations.join('\n')}</urlset>`)
  return { props: {} }
}

export default function Sitemap() { return null }
