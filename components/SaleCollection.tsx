import Link from 'next/link'
import type { GetServerSideProps } from 'next'
import { fetchSaleProducts, type SaleProductsResult } from '../utils/api'
import { collections } from '../utils/collections'
import { normalizeProducts } from '../utils/productNormalization'
import useFavorites from '../hooks/useFavorites'
import SEO from './SEO'
import ProductCard from './ProductCard'
import TopBar from './TopBar'
import styles from '../styles/Home.module.css'

// 페이지마다 독립 URL을 제공해 스크롤 없이도 다음 상품으로 이동할 수 있습니다.
export const collectionProps: GetServerSideProps = async ({ resolvedUrl, query, res }) => {
  const path = resolvedUrl.split('?')[0]
  const group = collections.find(item => item.path === path)
  const raw = query.page ?? '1'
  if (!group || typeof raw !== 'string' || !/^[1-9]\d{0,4}$/.test(raw)) return { notFound: true }
  const page = Number(raw)
  const data = await fetchSaleProducts({ ...group, page: page - 1, size: 24 })
  if (!data.products.length) return { notFound: true }
  res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=300')
  return { props: { path, label: group.label, page, products: data.products, total: data.totalElements, more: data.hasMore } }
}

type Props = { path: string; label: string; page: number; products: SaleProductsResult['products']; total: number; more: boolean }
export default function SaleCollection({ path, label, page, products, total, more }: Props) {
  const { isFavorite, toggleFavorite } = useFavorites()
  const href = (n: number) => n === 1 ? path : path + '?page=' + n
  const canonical = 'https://spa-sale-info.com' + href(page)
  const title = label + ' 세일 상품' + (page > 1 ? ' · ' + page + '페이지' : '')
  return (
    <main className={styles.mainContent}>
      <SEO title={title + ' | DUPE'} canonical={canonical}
        description={`${label} 할인 상품 ${total.toLocaleString('ko-KR')}개를 할인율 순으로 비교하고 공식몰 가격과 재고를 확인하세요.`}
        structuredData={{ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'DUPE', item: 'https://spa-sale-info.com/' },
          { '@type': 'ListItem', position: 2, name: title, item: canonical },
        ] }} />
      <TopBar backHref="/" backLabel="전체 상품" />
      <h1>{title}</h1>
      <p className={styles.listEnd}>총 {total.toLocaleString('ko-KR')}개 상품 · 할인율 높은순</p>
      <div className={styles.productsGrid}>
        {normalizeProducts(products).map((p, i) => <ProductCard key={p.id} product={p} {...p}
          cardIndex={i} isFavorite={isFavorite(p.id)} onFavoriteToggle={toggleFavorite} />)}
      </div>
      <nav aria-label="상품 페이지" className={styles.listEnd}>
        {page > 1 && <Link href={href(page - 1)}>← 이전 페이지</Link>}
        {' · '}{page}페이지{' · '}
        {more && <Link href={href(page + 1)}>다음 페이지 →</Link>}
      </nav>
    </main>
  )
}
