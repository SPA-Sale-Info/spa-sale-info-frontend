/**
 * [id].tsx - 동적 상품 상세 페이지 (TypeScript)
 *
 * Next.js 동적 라우팅을 사용한 상품 상세 페이지
 * URL: /product/{productId}
 *
 * 주요 기능:
 * - 상품 이미지 갤러리
 * - 가격 분석 그래프
 * - 상품 정보 표시
 * - 찜하기 기능
 * - 구매 링크
 *
 * TypeScript 문법 포인트:
 * - interface로 데이터 구조를 선언합니다.
 * - useState<타입>으로 상태 타입을 명시합니다.
 * - union 타입(예: string | null)로 "없을 수도 있음"을 표현합니다.
 */

// 컴포넌트 및 훅 임포트
import type { GetServerSideProps } from 'next'
import { useEffect } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import FavoriteButton from '../../components/FavoriteButton'
import SEO from '../../components/SEO'
import useFavorites from '../../hooks/useFavorites'
import { fetchProductDetail } from '../../utils/api'
import RecentlyViewed from '../../components/RecentlyViewed'
import useRecentlyViewed from '../../hooks/useRecentlyViewed'
import ShareButton from '../../components/ShareButton'
import styles from '../../styles/ProductDetail.module.css'
import { BRAND_METADATA } from '../../types'
import type { Brand, Category, Gender, Product } from '../../types'
import NotificationToast from '../../components/NotificationToast'
import BuySignal from '../../components/BuySignal'
import PriceForecastSignal from '../../components/PriceForecastSignal'
import NotificationBell from '../../components/NotificationBell'
import { Price, useCheckedAgo } from '../../components/ProductCard'
import TopBar from '../../components/TopBar'
import PriceAlertPanel from '../../components/PriceAlertPanel'
import SimilarProducts from '../../components/SimilarProducts'

/**
 * 성별 메타 정보
 */
interface GenderMeta {
  label: string;
  emoji: string;
}

/**
 * 확장된 상품 정보 (상세 페이지용)
 * - 기본 Product 타입에 상세 페이지에서 필요한 필드를 추가합니다.
 */
interface ProductDetail extends Product {
  brandCode: Brand;
  brandName: string;
  productCode: string;
  description?: string;
  mainCategory: Category;
  categoryGroup: Category;
  subCategory?: string;
  price: number;
  currentPrice: number;
  onSale: boolean;
  imageUrls: string[];
  colors?: string[];
  sizes?: string[];
  inStock?: boolean;
  material?: string;
  tags?: string[];
  saleStartDate?: string;
  saleEndDate?: string;
  viewCount?: number;
  likeCount?: number;
  createdAt?: string;
  updatedAt?: string;
}

/**
 * 브랜드 코드를 표시용 이름으로 변환
 */
function getBrandDisplayName(brandCode: Brand): string {
  return BRAND_METADATA[brandCode]?.name || brandCode
}

/**
 * 성별 표시 메타 정보
 * 에디토리얼 톤 유지를 위해 이모지 없이 텍스트 라벨만 사용합니다.
 * (메인 페이지 상품 카드의 성별 배지와 동일한 문법)
 */
function getGenderDisplayMeta(genderCode: Gender): GenderMeta | null {
  const genderMap: Record<Gender, GenderMeta> = {
    MAN: { label: '남성', emoji: '' },
    WOMAN: { label: '여성', emoji: '' },
    UNISEX: { label: '공용', emoji: '' },
  }
  return genderMap[genderCode] || null
}

// 숫자 값을 "₩1,000" 형태의 문자열로 변환
// 메인 페이지 상품 카드(ProductCard)의 가격 표기(₩19,900)와 통일했습니다.
function formatPriceValue(value: number | null | undefined): string {
  if (typeof value !== 'number' || Number.isNaN(value)) {
    return '가격 정보 없음'
  }

  return `${value.toLocaleString('ko-KR')}원`
}

/**
 * 상품 상세 페이지 컴포넌트
 * 
 * @description
 * 개별 상품의 상세 정보를 보여주는 페이지입니다.
 * - 상품 이미지, 가격, 상세 설명 표시
 * - 가격 변동 그래프 제공
 * - 찜하기, 공유하기 기능
 * - 최근 본 상품 목록 표시
 * - 동적 SEO 메타 태그 생성 (Open Graph)
 */
export const getServerSideProps: GetServerSideProps = async ({ params, res }) => {
  const id = params?.id
  if (typeof id !== 'string' || !/^[a-zA-Z0-9_-]{1,100}$/.test(id)) return { notFound: true }
  const detail = await fetchProductDetail(id)
  if (!detail) return { notFound: true }
  res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=120')
  // 정규화된 선택 필드의 undefined를 Next 직렬화 전에 제거합니다.
  return { props: { product: JSON.parse(JSON.stringify(detail.product)) } }
}

export default function ProductDetail({ product }: { product: ProductDetail }) {
  // 커스텀 훅 사용 (찜/최근 본 상품)
  const {
    isFavorite, toggleFavorite, getWatchlistItem, refresh: refreshFavorites, applyWatchlistItem,
    lastError: favoriteNotice, clearError: clearFavoriteNotice,
  } = useFavorites()
  const { addRecentItem, recentItems } = useRecentlyViewed()

  // 실제 상세 화면이 열린 뒤에만 기존 조회 API를 호출합니다.
  useEffect(() => {
    void fetch('/api/v1/products/' + encodeURIComponent(product.id) + '/view', { method: 'POST' }).catch(() => {})
  }, [product.id])

  // 최근 본 상품 추가 효과
  // 상품 데이터가 로드되면 addRecentItem을 호출하여 로컬 스토리지에 저장합니다.
  useEffect(() => {
    if (product) {
      addRecentItem(product)
    }
  }, [product, addRecentItem])

  const genderMeta = getGenderDisplayMeta(product.gender)
  const brandName = getBrandDisplayName(product.brand)
  const checkedAgo = useCheckedAgo(product.updatedAt)
  // 세일이 끝나면 서버에는 마지막 할인 가격만 남습니다. 지금 살 수 있는 가격처럼 보이지 않게 합니다.
  const isSaleEnded = Boolean(product.saleEnded)

  return (
    <>
      {/* 
        동적 SEO 메타 태그 설정 
        상품 정보를 기반으로 Open Graph 태그를 생성하여 SNS 공유 시 미리보기를 최적화합니다.
      */}
      <SEO
        title={`${brandName} ${product.name} - DUPE`}
        description={`${brandName} ${product.name} · ${product.inStock === false ? "품절" : formatPriceValue(product.salePrice)} · 공식몰 가격과 재고를 확인하세요.`}
        canonical={`https://spa-sale-info.com/product/${product.id}`}
        ogImage={product.imageUrl}
        ogType="product"
        structuredData={{
          '@context': 'https://schema.org',
          '@type': 'Product',
          name: product.name,
          image: product.imageUrl,
          brand: {
            '@type': 'Brand',
            name: brandName,
          },
          offers: isSaleEnded ? undefined : {
            '@type': 'Offer',
            price: product.salePrice,
            priceCurrency: 'KRW',
            availability: product.inStock === undefined ? undefined : product.inStock === false
              ? 'https://schema.org/OutOfStock'
              : 'https://schema.org/InStock',
            url: product.productUrl,
          },
        }}
      />

      <div className={styles.container}>
        {/* 공통 상단 바: 뒤로 가기(보던 목록으로) + 알림/공유/찜. 제목은 아래 정보 영역에 크게 보여 줍니다. */}
        <TopBar>
          <NotificationBell />
          <ShareButton
            title={`${product.name} - ${brandName}`}
            text={`${product.discountRate > 0 && !isSaleEnded ? `${product.discountRate}% 할인! ` : ''}${product.name} 확인해보세요.`}
          />
          <FavoriteButton
            product={product}
            isFavorite={isFavorite(product.id)}
            onToggle={toggleFavorite}
            size="large"
          />
        </TopBar>

        <main className={styles.content}>
          {/* 왼쪽: 이미지 영역 (모바일에서는 화면 폭을 가득 채웁니다) */}
          <div className={styles.imageSection}>
            <div className={styles.imageContainer}>
              <Image
                src={product.imageUrl}
                alt={product.name}
                fill
                className={styles.productImage}
                sizes="(max-width: 768px) 100vw, 50vw"
                priority
              />
            </div>
          </div>

          {/* 오른쪽: 상품 정보 영역 */}
          <div className={styles.infoSection}>
            {/* 브랜드·상품명·가격 — 가격이 가장 크게 보입니다. */}
            <div className={styles.summary}>
              <div className={styles.meta}>
                <span className={styles.brandBadge}>{brandName}</span>
                {genderMeta && (
                  <span className={styles.genderBadge}>{genderMeta.label}</span>
                )}
              </div>

              <h1 className={styles.productName}>{product.name}</h1>

              {/* 정가(취소선) 아래에 할인율과 할인가. 숫자는 목록 카드와 같은 가격표 서체입니다. */}
              <div className={styles.priceSection}>
                {isSaleEnded && (
                  <p className={styles.saleEnded}>
                    <strong>할인이 끝났어요.</strong> 아래는 마지막으로 확인한 할인 가격이에요. 지금 가격은 공식몰에서 확인해 주세요.
                  </p>
                )}
                {!product.originalPrice && <span className={styles.originalPrice}>{product.onSale ? '공식몰 할인가 (할인 전 가격은 확인하지 못했어요)' : '정가 정보 없음'}</span>}
                {product.originalPrice > product.salePrice && (
                  <s className={styles.originalPrice}><Price value={product.originalPrice} /></s>
                )}
                <div className={styles.priceRow}>
                  {product.discountRate > 0 && !isSaleEnded && (
                    <span className={styles.discountRate} aria-label={`${product.discountRate}퍼센트 할인`}>
                      {product.discountRate}%
                    </span>
                  )}
                  <span>
                    <Price value={product.salePrice} />
                  </span>
                </div>
                {checkedAgo && <p className={styles.checkedAt}>공식몰 가격 {checkedAgo}</p>}
                {/* UNIQLO 몰은 할인 전 가격을 주지 않아, 수집기가 공식몰에서 본 가장 높은 가격을 정가로 저장합니다. */}
                {product.brand === 'UNIQLO' && product.originalPrice > product.salePrice && (
                  <p className={styles.checkedAt}>할인 전 가격은 공식몰에서 확인한 가장 높은 가격이에요</p>
                )}
              </div>
            </div>

            {/* 가격 정보: 추적 기간 기준 현재 가격의 위치 + 추가 인하 확률.
                둘 다 보여줄 것이 없으면 :empty 규칙으로 숨겨집니다. */}
            {!isSaleEnded && (
              <div className={styles.signals}>
                <BuySignal productId={String(product.id)} />
                {/* 같은 브랜드의 인하 간격으로 추정한 추가 인하 확률 (지원 브랜드만, 아니면 그리지 않음) */}
                <PriceForecastSignal productId={String(product.id)} />
              </div>
            )}

            {/* 구매 버튼: 데스크톱은 이 자리의 큰 버튼, 모바일은 탭바 위에 고정된 하단 바로 바뀝니다(CSS). */}
            <div className={styles.actions} data-bottom-bar="buy">
              {product.inStock === false ? <span>품절</span> : <a
                href={product.productUrl}
                target="_blank"
                rel="noopener noreferrer nofollow"
                className={styles.purchaseButton}
              >
                {brandName}에서 구매하기
              </a>}
            </div>

            {/* 가격 알림: 관심상품으로 등록하고 목표 가격·알림 종류를 설정합니다. */}
            <PriceAlertPanel
              product={product}
              watchlistItem={getWatchlistItem(product.id)}
              subscribed={isFavorite(product.id)}
              onSubscribe={() => {
                // 아직 찜하지 않았으면 등록하고, 이미 찜했는데 서버 항목이 없으면 서버와 다시 맞춥니다.
                if (!isFavorite(product.id)) {
                  toggleFavorite(product)
                } else {
                  void refreshFavorites()
                }
              }}
              onSaved={applyWatchlistItem}
            />

            {/* 상품 상세 정보 */}
            {((product.colors?.length ?? 0) > 0 || (product.sizes?.length ?? 0) > 0 || product.material) && (
              <div className={styles.card}>
                <h2 className={styles.cardTitle}>상품 정보</h2>

                {/* 라벨(좌)·값(우) 행 — 구분선 없이 간격으로 나눕니다. */}
                {(product.colors?.length ?? 0) > 0 && (
                  <div className={styles.specItem}>
                    <div className={styles.specLabel}>색상</div>
                    <div className={styles.specValue}>
                      {product.colors?.join(', ')}
                    </div>
                  </div>
                )}

                {(product.sizes?.length ?? 0) > 0 && (
                  <div className={styles.specItem}>
                    <div className={styles.specLabel}>사이즈</div>
                    <div className={styles.specValue}>
                      {product.sizes?.join(', ')}
                    </div>
                  </div>
                )}

                {product.material && (
                  <div className={styles.specItem}>
                    <div className={styles.specLabel}>소재</div>
                    <div className={styles.specValue}>
                      {product.material}
                    </div>
                  </div>
                )}

                {product.inStock !== undefined && (
                  <div className={styles.specItem}>
                    <div className={styles.specLabel}>재고</div>
                    <div className={styles.specValue}>
                      {isSaleEnded ? '공식몰에서 확인' : product.inStock ? '재고 있음' : '품절'}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* 상품 설명 */}
            {product.description && (
              <div className={styles.card}>
                <h2 className={styles.cardTitle}>상품 설명</h2>
                <p className={styles.descriptionText}>{product.description}</p>
              </div>
            )}

            {/* 구매 안내 */}
            <div className={styles.card}>
              <h2 className={styles.cardTitle}>구매 안내</h2>
              <ul className={styles.infoList}>
                <li>최종 가격과 재고는 공식몰에서 확인해 주세요</li>
                <li>주문, 배송, 교환과 환불은 {brandName} 공식몰에서 해요</li>
              </ul>
            </div>

            <p className={styles.moreLink}>
              <Link href={`/sale?brand=${product.brand}`} prefetch={false}>{brandName} 세일 상품 더 보기</Link>
            </p>

            {/* 조회수 & 좋아요 */}
            {((product.viewCount ?? 0) > 0 || (product.likeCount ?? 0) > 0) && (
              <div className={`${styles.card} ${styles.statsCard}`}>
                {(product.viewCount ?? 0) > 0 && (
                  <div className={styles.statItem}>
                    <span className={styles.statLabel}>조회수</span>
                    <span className={styles.statValue}>{(product.viewCount ?? 0).toLocaleString()}</span>
                  </div>
                )}
                {(product.likeCount ?? 0) > 0 && (
                  <div className={styles.statItem}>
                    <span className={styles.statLabel}>좋아요</span>
                    <span className={styles.statValue}>{(product.likeCount ?? 0).toLocaleString()}</span>
                  </div>
                )}
              </div>
            )}
          </div>
        </main>

        {/* 이미지가 비슷한 상품. 이미지 검색을 쓸 수 없으면 같은 카테고리의 세일 상품으로 대체됩니다. */}
        <SimilarProducts
          category={product.category}
          productId={String(product.id)}
          isFavorite={isFavorite}
          onFavoriteToggle={toggleFavorite}
        />

        <RecentlyViewed products={recentItems.filter(item => item.id !== product.id)} />

        {/* 찜을 서버에 저장하지 못했거나 정리한 상품이 있을 때 알려줍니다.
            컨테이너 안에 두어, 모바일에서 컨테이너가 정한 --toast-offset만큼 구매 버튼 바 위로 뜨게 합니다. */}
        <NotificationToast message={favoriteNotice ?? ''} isVisible={Boolean(favoriteNotice)} onClose={clearFavoriteNotice} />
      </div>
    </>
  )
}
