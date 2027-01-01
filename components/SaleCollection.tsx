import Link from 'next/link'
import type { GetServerSideProps } from 'next'
import { fetchSaleProducts, getBrandSales, type SaleProductsResult } from '../utils/api'
import { checkedLabel, describeBrandSale } from '../utils/brandSale'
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
  // 수집하는 브랜드의 세일이 끝났으면 404 대신 현재 상태를 알려 줍니다. 검색엔진에는 noindex로 남깁니다.
  let notice: { message: string; checked: string | null } | null = null
  if (!data.products.length) {
    const sale = 'brands' in group && page === 1
      ? (await getBrandSales()).find(row => row.brandType === group.brands[0]) : undefined
    if (!sale) return { notFound: true }
    notice = { message: describeBrandSale(sale).message ?? '현재 표시할 할인 상품이 없어요', checked: checkedLabel(sale.saleCheckedAt) }
  }
  res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=300')
  return { props: { path, label: group.label, page, products: data.products, total: data.totalElements, more: data.hasMore, notice } }
}

type Props = { path: string; label: string; page: number; products: SaleProductsResult['products']; total: number; more: boolean; notice: { message: string; checked: string | null } | null }
export default function SaleCollection({ path, label, page, products, total, more, notice }: Props) {
  const { isFavorite, toggleFavorite } = useFavorites()
  const href = (n: number) => n === 1 ? path : path + '?page=' + n
  const canonical = 'https://spa-sale-info.com' + href(page)
  const title = label + ' 세일 상품' + (page > 1 ? ' ' + page + '페이지' : '')
  return (
    <main className={styles.mainContent}>
      <SEO title={title + ' | DUPE'} canonical={canonical} robots={notice ? 'noindex, follow' : undefined}
        description={`${label} 할인 상품 ${total.toLocaleString('ko-KR')}개를 할인율 순으로 비교하고 공식몰 가격과 재고를 확인하세요.`}
        structuredData={{ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'DUPE', item: 'https://spa-sale-info.com/' },
          { '@type': 'ListItem', position: 2, name: title, item: canonical },
        ] }} />
      <TopBar backHref="/" backLabel="전체 상품" />
      <h1 className={styles.introTitle}>{title}</h1>
      {notice ? (
        <div className={styles.emptyState}>
          <h2 className={styles.emptyTitle}>{notice.message}</h2>
          <p className={styles.emptyDescription}>
            {notice.checked && `${notice.checked}. `}할인이 시작되면 여기에 상품이 나타나요.
          </p>
          <Link href="/" className={styles.emptyActionButton}>세일 중인 브랜드 보기</Link>
        </div>
      ) : (
        <>
          <p className={styles.introText}>총 {total.toLocaleString('ko-KR')}개 상품, 할인율 높은 순</p>
          <div className={styles.collectionGrid}>
            {normalizeProducts(products).map(p => <ProductCard key={p.id} product={p} {...p}
              isFavorite={isFavorite(p.id)} onFavoriteToggle={toggleFavorite} />)}
          </div>
          <nav aria-label="상품 페이지" className={styles.pager}>
            {page > 1 && <Link href={href(page - 1)}>이전 페이지</Link>}
            <span>{page}페이지</span>
            {more && <Link href={href(page + 1)}>다음 페이지</Link>}
          </nav>
        </>
      )}
    </main>
  )
}
