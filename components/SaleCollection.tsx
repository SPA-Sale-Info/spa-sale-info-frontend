import Link from 'next/link'
import type { GetServerSideProps } from 'next'
import { fetchSaleProducts, getBrandSales, type SaleProductsResult } from '../utils/api'
import { checkedLabel, describeBrandSale, emptyBrandCopy } from '../utils/brandSale'
import { collections } from '../utils/collections'
import { normalizeProducts } from '../utils/productNormalization'
import useFavorites from '../hooks/useFavorites'
import SEO from './SEO'
import ProductCard from './ProductCard'
import TopBar from './TopBar'
import styles from '../styles/Sale.module.css'

// 페이지마다 독립 URL을 제공해 스크롤 없이도 다음 상품으로 이동할 수 있습니다.
export const collectionProps: GetServerSideProps = async ({ resolvedUrl, query, res }) => {
  const path = resolvedUrl.split('?')[0]
  const group = collections.find(item => item.path === path)
  const raw = query.page ?? '1'
  if (!group || typeof raw !== 'string' || !/^[1-9]\d{0,4}$/.test(raw)) return { notFound: true }
  const page = Number(raw)
  const data = await fetchSaleProducts({ ...group, page: page - 1, size: 24 })
  const isEmpty = !data.products.length
  // 상품이 있으면 현황은 덧붙이는 정보라서, 현황을 못 받아도 목록은 보여 줍니다.
  const sale = 'brands' in group
    ? (await getBrandSales().catch((error) => { if (isEmpty) throw error; return [] })).find(row => row.brandType === group.brands[0])
    : undefined
  // 수집하는 브랜드의 세일이 끝났으면 404 대신 현재 상태를 알려 줍니다. 검색엔진에는 noindex로 남깁니다.
  if (isEmpty && (!sale || page > 1)) return { notFound: true }
  const empty = isEmpty
    ? emptyBrandCopy(group.label, sale) ?? { title: '현재 표시할 할인 상품이 없어요', detail: '할인이 시작되면 여기에 상품이 나타나요.' } : null
  const delayed = !isEmpty && describeBrandSale(sale).state === 'unknown'
    ? `최근 할인 정보를 확인하지 못했습니다. ${checkedLabel(sale) ?? '확인 기록이 없어요'}` : null
  // 5분이 지나면 저장해 둔 화면을 먼저 보여 주고 뒤에서 새로 만듭니다(홈의 revalidate와 같은 방식).
  res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=86400')
  return { props: { path, label: group.label, page, products: data.products, total: data.totalElements, more: data.hasMore, empty, delayed } }
}

type Props = { path: string; label: string; page: number; products: SaleProductsResult['products']; total: number; more: boolean; empty: { title: string; detail: string } | null; delayed: string | null }
export default function SaleCollection({ path, label, page, products, total, more, empty, delayed }: Props) {
  const { isFavorite, toggleFavorite } = useFavorites()
  const href = (n: number) => n === 1 ? path : path + '?page=' + n
  const canonical = 'https://spa-sale-info.com' + href(page)
  // 이 화면에는 조건이 없으므로, 같은 상품을 성별·종류·가격으로 추릴 수 있는 세일 목록으로 이어 줍니다.
  const [, kind, code] = path.split('/')
  const filterHref = `/sale?${kind === 'brands' ? 'brand' : 'category'}=${code.toUpperCase()}`
  const title = label + ' 세일 상품' + (page > 1 ? ' ' + page + '페이지' : '')
  return (
    <main className={styles.mainContent}>
      <SEO title={title + ' | DUPE'} canonical={canonical} robots={empty ? 'noindex, follow' : undefined}
        description={empty ? `${label}, ${empty.title}. ${empty.detail}`
          : `${label} 할인 상품 ${total.toLocaleString('ko-KR')}개를 할인율 순으로 비교하고 공식몰 가격과 재고를 확인하세요.`}
        structuredData={{ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'DUPE', item: 'https://spa-sale-info.com/' },
          { '@type': 'ListItem', position: 2, name: title, item: canonical },
        ] }} />
      <TopBar backHref="/sale" backLabel="전체 상품" />
      <h1 className={styles.introTitle}>{title}</h1>
      {empty ? (
        <div className={styles.emptyState}>
          <h2 className={styles.emptyTitle}>{empty.title}</h2>
          <p className={styles.emptyDescription}>{empty.detail}</p>
          <Link href="/sale" className={styles.emptyActionButton}>할인 중인 브랜드 보기</Link>
        </div>
      ) : (
        <>
          <p className={styles.introText}>총 {total.toLocaleString('ko-KR')}개 상품, 할인율 높은 순</p>
          <p className={styles.filterLink}><Link href={filterHref} prefetch={false}>성별, 종류, 가격으로 골라 보기</Link></p>
          {delayed && <p className={styles.listNotice}>{delayed}</p>}
          <div className={styles.collectionGrid}>
            {normalizeProducts(products).map((p, index) => <ProductCard key={p.id} product={p} {...p} eager={index < 4}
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
