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
import { useRouter } from 'next/router'
import { useState, useEffect, useRef } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import PriceHistoryChart from '../../components/PriceHistoryChart'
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
  vibeTags?: string[];
  vibe?: string | null;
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
export default function ProductDetail() {
  const router = useRouter()
  const { id } = router.query

  // 상태: 상품 정보, 로딩, 에러 메시지
  const [product, setProduct] = useState<ProductDetail | null>(null)
  const [loading, setLoading] = useState<boolean>(true)
  const [error, setError] = useState<string | null>(null)

  // 커스텀 훅 사용 (찜/최근 본 상품)
  const {
    isFavorite, toggleFavorite, getWatchlistItem, refresh: refreshFavorites, applyWatchlistItem,
    lastError: favoriteNotice, clearError: clearFavoriteNotice,
  } = useFavorites()
  const { addRecentItem, recentItems } = useRecentlyViewed()

  // API 호출 중복 방지를 위한 ref (상품 ID별로 관리)
  // useRef는 값이 바뀌어도 리렌더가 발생하지 않습니다.
  const lastFetchedIdRef = useRef<string | null>(null)

  /**
   * 상품 정보 로드
   * API를 통해 상품 상세 정보를 가져옵니다
   */
  useEffect(() => {
    const productId = Array.isArray(id) ? id[0] : id
    // id가 준비되지 않았거나 문자열이 아니면 요청하지 않습니다.
    if (!productId || typeof productId !== 'string') return

    // React Strict Mode의 이중 실행 방지
    // 같은 ID로 이미 호출했으면 스킵
    if (lastFetchedIdRef.current === productId) return
    lastFetchedIdRef.current = productId

    const loadProduct = async () => {
      try {
        setLoading(true)
        setError(null)

        // API를 통해 상품 정보 가져오기
        const productData = await fetchProductDetail(productId)

        if (!productData) {
          throw new Error('상품 정보를 불러오지 못했어요.')
        }

        /**
         * ⚠️ 변경 이력(버그 수정):
         * 이전에는 여기서 product를 다시 만들면서 colors/sizes/inStock/tags/vibeTags/
         * viewCount/likeCount/updatedAt 등을 전부 빈 값으로 덮어썼습니다.
         * 그 결과 "상품 정보(색상/사이즈/소재/재고)"와 "조회수/좋아요" 영역이
         * 데이터가 있어도 절대 표시되지 않는 버그가 있었습니다.
         *
         * fetchProductDetail()은 이미 normalizeProduct()로 모든 필드를 정리해서
         * 내려주므로(NormalizedProduct), 여기서는 그대로 사용하면 됩니다.
         * NormalizedProduct는 ProductDetail이 요구하는 모든 필드를 포함합니다.
         */
        const normalizedProduct = productData.product as ProductDetail

        setProduct(normalizedProduct)

      } catch (err) {
        setError((err as Error).message || '상품 정보를 불러오다 문제가 생겼어요.')
      } finally {
        setLoading(false)
      }
    }

    loadProduct()
  }, [id])

  // 최근 본 상품 추가 효과
  // 상품 데이터가 로드되면 addRecentItem을 호출하여 로컬 스토리지에 저장합니다.
  useEffect(() => {
    if (product) {
      addRecentItem(product)
    }
  }, [product, addRecentItem])

  /**
   * 로딩 상태
   */
  if (loading) {
    return (
      <div className={styles.container}>
        <TopBar backHref="/" backLabel="목록으로" />
        <div className={styles.loadingContainer}>
          <div className={styles.loadingSpinner}></div>
          <p>상품 정보를 불러오고 있어요</p>
        </div>
      </div>
    )
  }

  /**
   * 에러 상태
   */
  if (error || !product) {
    return (
      <div className={styles.container}>
        <TopBar backHref="/" backLabel="목록으로" />
        <div className={styles.errorContainer}>
          <h2>{error || '상품을 찾을 수 없어요'}</h2>
          <Link href="/" className={styles.backButton}>
            홈으로 돌아가기
          </Link>
        </div>
      </div>
    )
  }

  const genderMeta = getGenderDisplayMeta(product.gender)
  const brandName = getBrandDisplayName(product.brand)

  return (
    <>
      {/* 
        동적 SEO 메타 태그 설정 
        상품 정보를 기반으로 Open Graph 태그를 생성하여 SNS 공유 시 미리보기를 최적화합니다.
      */}
      <SEO
        title={`${brandName} ${product.name} - DUPE`}
        description={`${brandName} ${product.name} ${product.discountRate}% 할인 중! 현재 가격: ${formatPriceValue(product.salePrice)}`}
        canonical={`https://mion-spa-info.vercel.app/product/${product.id}`}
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
          offers: {
            '@type': 'Offer',
            price: product.salePrice,
            priceCurrency: 'KRW',
            availability: product.inStock === false
              ? 'https://schema.org/OutOfStock'
              : 'https://schema.org/InStock',
            url: product.productUrl,
          },
        }}
      />

      <div className={styles.container}>
        {/* 공통 상단 바: 뒤로 가기(목록으로) + 알림/공유/찜. 제목은 아래 정보 영역에 크게 보여 줍니다. */}
        <TopBar backHref="/" backLabel="목록으로">
          <NotificationBell />
          <ShareButton
            title={`${product.name} - ${brandName}`}
            text={`${product.discountRate}% 할인! ${product.name} 확인해보세요.`}
          />
          <FavoriteButton
            product={product}
            isFavorite={isFavorite(product.id)}
            onToggle={toggleFavorite}
            size="large"
          />
        </TopBar>

        <div className={styles.content}>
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
            {/* 브랜드·상품명·가격 — 토스 송금 화면처럼 숫자(가격)가 주인공입니다. */}
            <div className={styles.summary}>
              <div className={styles.meta}>
                <span className={styles.brandBadge}>{brandName}</span>
                {genderMeta && (
                  <span className={styles.genderBadge}>{genderMeta.label}</span>
                )}
              </div>

              <h1 className={styles.productName}>{product.name}</h1>

              {/* Vibe 태그 */}
              {product.vibe && (
                <div className={styles.vibeTags}>
                  <span className={styles.vibeTag}>#{product.vibe}</span>
                </div>
              )}

              {/* 할인율(빨강) + 현재가 한 줄, 그 아래 원가 취소선 */}
              <div className={styles.priceSection}>
                <div className={styles.priceRow}>
                  {product.discountRate > 0 && (
                    <span className={styles.discountRate} aria-label={`${product.discountRate}퍼센트 할인`}>
                      {product.discountRate}%
                    </span>
                  )}
                  <span className={styles.currentPrice}>
                    {formatPriceValue(product.salePrice)}
                  </span>
                </div>
                {product.originalPrice && product.originalPrice > product.salePrice && (
                  <div className={styles.originalPrice}>
                    {formatPriceValue(product.originalPrice)}
                  </div>
                )}
              </div>
            </div>

            {/* 가격 정보 카드: 추적 기간 기준 현재 가격의 위치 + 추가 인하 확률.
                둘 다 보여줄 것이 없으면 카드가 비어 :empty 규칙으로 숨겨집니다. */}
            <div className={styles.signals}>
              <BuySignal productId={String(product.id)} />
              {/* 같은 브랜드의 인하 간격으로 추정한 추가 인하 확률 (지원 브랜드만, 아니면 그리지 않음) */}
              <PriceForecastSignal productId={String(product.id)} />
            </div>

            {/* 구매 버튼: 데스크톱은 이 자리의 큰 버튼, 모바일은 탭바 위에 고정된 하단 바로 바뀝니다(CSS). */}
            <div className={styles.actions}>
              <a
                href={product.productUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={styles.purchaseButton}
              >
                {brandName}에서 구매하기
              </a>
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

            {/* 가격 분석 카드 */}
            {product.originalPrice && product.originalPrice > product.salePrice && (
              <PriceHistoryChart
                originalPrice={product.originalPrice}
                salePrice={product.salePrice}
                discountRate={product.discountRate}
              />
            )}

            {/* 상품 상세 정보 */}
            {((product.colors?.length ?? 0) > 0 || (product.sizes?.length ?? 0) > 0 || product.material) && (
              <div className={styles.card}>
                <h3 className={styles.cardTitle}>상품 정보</h3>

                {/* 라벨(좌)·값(우) 행 — 구분선 없이 간격으로 나눕니다. */}
                {(product.colors?.length ?? 0) > 0 && (
                  <div className={styles.specItem}>
                    <div className={styles.specLabel}>색상</div>
                    <div className={styles.specValue}>
                      {product.colors?.join(' · ')}
                    </div>
                  </div>
                )}

                {(product.sizes?.length ?? 0) > 0 && (
                  <div className={styles.specItem}>
                    <div className={styles.specLabel}>사이즈</div>
                    <div className={styles.specValue}>
                      {product.sizes?.join(' · ')}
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
                      {product.inStock ? '재고 있음' : '품절'}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* 상품 설명 */}
            {product.description && (
              <div className={styles.card}>
                <h3 className={styles.cardTitle}>상품 설명</h3>
                <p className={styles.descriptionText}>{product.description}</p>
              </div>
            )}

            {/* 구매 안내 */}
            <div className={styles.card}>
              <h3 className={styles.cardTitle}>구매 안내</h3>
              <ul className={styles.infoList}>
                <li>실시간 가격은 브랜드 사이트에서 확인해 주세요</li>
                <li>재고와 사이즈는 공식 사이트에서 확인할 수 있어요</li>
                <li>할인율은 시간에 따라 바뀔 수 있어요</li>
              </ul>
            </div>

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
        </div>

        {/* 이미지가 비슷한 상품. 이미지 검색을 쓸 수 없으면 같은 카테고리의 세일 상품으로 대체됩니다. */}
        <SimilarProducts
          productId={String(product.id)}
          isFavorite={isFavorite}
          onFavoriteToggle={toggleFavorite}
        />

        <RecentlyViewed products={recentItems} />

        {/* 찜을 서버에 저장하지 못했거나 정리한 상품이 있을 때 알려줍니다.
            컨테이너 안에 두어, 모바일에서 컨테이너가 정한 --toast-offset만큼 구매 버튼 바 위로 뜨게 합니다. */}
        <NotificationToast message={favoriteNotice ?? ''} isVisible={Boolean(favoriteNotice)} onClose={clearFavoriteNotice} />
      </div>
    </>
  )
}
