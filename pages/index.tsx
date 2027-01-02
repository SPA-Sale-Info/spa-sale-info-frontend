/**
 * pages/index.tsx - 첫 화면 (URL "/")
 *
 * 맨 위에서 옷 사진을 올리면 비슷하고 저렴한 옷이 나오는 모습을 보여 주고, 그 자리에서 바로 사진을 받습니다.
 * 아래에는 브랜드별 세일이 이어집니다. 세일 목록은 pages/sale.tsx입니다.
 */
import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/router'
import SEO from '../components/SEO'
import SiteNav from '../components/SiteNav'
import NotificationBell from '../components/NotificationBell'
import ThemeToggle from '../components/ThemeToggle'
import PhotoDrop from '../components/PhotoDrop'
import ProductPhoto from '../components/ProductPhoto'
import { fetchSaleCatalog, fetchSaleProductsByIds, loadBrandSales, type BrandSale } from '../utils/api'
import { visibleCollections } from '../utils/collections'
import { brandPhotos, describeBrandSale } from '../utils/brandSale'
import { NO_FILTERS, readFilters, readSearch, searchHandoff, toQuery } from '../utils/listFilters'
import { livePairs, PICKS, startFrom, type Pair } from '../utils/pairs'
import { BRAND_METADATA } from '../types'
import styles from '../styles/Home.module.css'

interface HomeProps {
  pairs: Pair[]
  sales: BrandSale[]
  photos: Record<string, string>
  total: number
  links: { path: string; label: string }[]
}

// 5분마다 새로 만듭니다. 여기서 예외가 나면 Next.js가 마지막으로 성공한 화면을 계속 보여 줍니다.
export async function getStaticProps() {
  const catalog = await fetchSaleCatalog()
  const today = Math.floor((Date.now() + 9 * 3600_000) / 86_400_000) // 한국 시간 기준 날짜
  const props: HomeProps = {
    pairs: startFrom(livePairs(PICKS, await fetchSaleProductsByIds(PICKS.flatMap(pick => pick.to))), today),
    sales: await loadBrandSales(catalog),
    photos: brandPhotos(catalog),
    total: catalog.length,
    links: visibleCollections(catalog).map(({ path, label }) => ({ path, label })),
  }
  return { props, revalidate: 300 }
}

export default function Home({ pairs, sales, photos, total, links }: HomeProps) {
  const router = useRouter()
  const [input, setInput] = useState('')

  // 자바스크립트가 아직 안 떴으면 <form>이 /sale?q=…로 그대로 이동합니다.
  const handleSearch = (event: React.FormEvent) => {
    event.preventDefault()
    const { found, notice } = readSearch(input, sales.map(row => row.brandType))
    const query = toQuery({ ...NO_FILTERS, ...found })
    searchHandoff.current = { key: JSON.stringify(readFilters(query)), input: input.trim(), found, notice }
    router.push({ pathname: '/sale', query })
  }

  return (
    <div className={styles.page}>
      <SEO
        title="DUPE | 비슷한데 더 싼 옷 찾기"
        description={`옷 사진을 올리면 비슷하고 저렴한 세일 옷을 찾아드려요. SPA 브랜드 공식몰의 할인 상품 ${total.toLocaleString('ko-KR')}개를 모았어요.`}
        canonical="https://spa-sale-info.com/"
        googleSiteVerification="Jq8ncQ8slNfWXuqPL_ZZv8f10qrXEApKFkjkwDsy56k"
        structuredData={[
          {
            '@context': 'https://schema.org',
            '@type': 'WebSite',
            name: 'DUPE',
            description: 'SPA 브랜드 세일 정보 큐레이션 서비스 - DUPE',
            url: 'https://spa-sale-info.com',
            potentialAction: {
              '@type': 'SearchAction',
              target: 'https://spa-sale-info.com/sale?q={search_term_string}',
              'query-input': 'required name=search_term_string',
            },
          },
        ]}
      />

      <div className={styles.inner}>
        <header className={styles.header}>
          <Link href="/" className={styles.logo}>DUPE</Link>
          <SiteNav />
          <div className={styles.headerActions}><NotificationBell /><ThemeToggle /></div>
        </header>

        <main className={styles.stack}>
          <PhotoDrop pairs={pairs} />

          <section className={styles.card} aria-labelledby="sale-title">
            <h2 id="sale-title" className={styles.cardTitle}>지금 세일하는 브랜드</h2>
            <ul className={styles.brands}>
              {sales.map((row) => {
                const view = describeBrandSale(row)
                const photo = photos[row.brandType]
                return (
                  <li key={row.brandType}>
                    <Link href={`/sale?brand=${row.brandType}`} className={styles.brand}>
                      <span className={styles.brandPhoto}>
                        {photo && <ProductPhoto src={photo} alt="" className={styles.photoImage} sizes="(max-width: 768px) 45vw, 240px" />}
                      </span>
                      <span className={styles.brandName}>{BRAND_METADATA[row.brandType].name}</span>
                      {view.state === 'sale'
                        ? <>
                            {!!row.maxDiscount && <span className={styles.brandDiscount}>최대 {row.maxDiscount}%</span>}
                            {row.saleCount != null && <span className={styles.brandCount}>{row.saleCount.toLocaleString('ko-KR')}개 세일 중</span>}
                          </>
                        : <span className={styles.brandCount}>{view.label}</span>}
                    </Link>
                  </li>
                )
              })}
              <li>
                <Link href="/sale" className={styles.all}>
                  <span>세일 상품</span>
                  <strong>{total.toLocaleString('ko-KR')}개</strong>
                  <span>모두 보기</span>
                </Link>
              </li>
            </ul>
            <form action="/sale" onSubmit={handleSearch} role="search" className={styles.search}>
              <input
                type="search"
                name="q"
                value={input}
                onChange={event => setInput(event.target.value)}
                placeholder="니트 5만원 이하"
                aria-label="상품 검색"
                enterKeyHint="search"
              />
              <button type="submit">찾기</button>
            </form>
          </section>

          {/* 검색엔진이 브랜드·종류별 목록으로 따라갈 수 있는 링크 */}
          <nav aria-label="브랜드 및 종류별 세일" className={styles.links}>
            {links.map(link => <Link key={link.path} href={link.path} prefetch={false}>{link.label}</Link>)}
          </nav>
        </main>
      </div>
    </div>
  )
}
