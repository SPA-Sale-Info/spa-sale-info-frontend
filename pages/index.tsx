/**
 * pages/index.tsx - 메인 페이지 (TypeScript 버전)
 *
 * ═══════════════════════════════════════════════════════════════
 * 📌 이 파일이 하는 일
 * ═══════════════════════════════════════════════════════════════
 * DUPE 앱의 메인 화면입니다. URL "/" 에 해당합니다.
 * 상품 목록 표시, 필터(브랜드/성별/카테고리), 검색, 무한 스크롤을 담당합니다.
 *
 * ═══════════════════════════════════════════════════════════════
 * Next.js 페이지 파일이란?
 * ═══════════════════════════════════════════════════════════════
 * pages/ 폴더 안의 파일은 자동으로 URL 경로가 됩니다 (파일 기반 라우팅).
 * pages/index.tsx → http://localhost:3000/ (루트 경로)
 * pages/about.tsx → http://localhost:3000/about
 * 별도 라우터 설정 없이 파일 위치만으로 URL이 결정됩니다.
 *
 * Java/Spring 비유:
 * @Controller 클래스에서 @GetMapping("/")으로 루트 경로 처리하는 것과 같습니다.
 *
 * ═══════════════════════════════════════════════════════════════
 * 핵심 React 훅 정리
 * ═══════════════════════════════════════════════════════════════
 * useState<T>   : 변하는 값(상태)을 관리합니다. 값이 바뀌면 자동으로 화면이 재렌더됩니다.
 * useEffect     : 사이드 이펙트(API 호출, 이벤트 등록 등)를 처리합니다.
 * useMemo       : 비싼 계산 결과를 캐싱합니다. 의존성이 바뀔 때만 재계산합니다.
 * useRef        : DOM 요소 참조 또는 렌더 없이 값을 저장하는 "변경 가능한 상자"입니다.
 * useCallback   : 함수를 캐싱합니다. 의존성이 바뀔 때만 재생성합니다.
 *
 * Java/Spring 비유:
 * useState  ≈ @Getter/@Setter 필드 (단, 변경 시 View가 자동 갱신)
 * useEffect ≈ @PostConstruct, @EventListener
 * useMemo   ≈ @Cacheable
 * useRef    ≈ ThreadLocal 또는 instance 변수 (렌더와 무관하게 유지)
 * useCallback ≈ @Cacheable 메서드 (함수 자체를 캐싱)
 */

// React의 내장 훅들을 가져옵니다.
// useState, useEffect 등은 react 패키지에 포함된 함수들입니다.
import { Fragment, useState, useEffect, useMemo, useRef, useCallback } from 'react'
import Link from 'next/link'
import Router, { useRouter } from 'next/router'
import BrandFilter from '../components/BrandFilter'
import GenderFilter from '../components/GenderFilter'
import CategoryFilter from '../components/CategoryFilter'
import DetailedFilters from '../components/DetailedFilters'
import SortDropdown from '../components/SortDropdown'
import ThemeToggle from '../components/ThemeToggle'
import ProductCard from '../components/ProductCard'
import CompareTray from '../components/CompareTray'
import SEO from '../components/SEO'
import styles from '../styles/Home.module.css'
import { ApiRequestError, fetchSaleCatalog, fetchSaleProducts, getBrandSales, type BrandSale, type SaleProductsResult } from '../utils/api'
import { visibleCollections } from '../utils/collections'
import { normalizeProducts } from '../utils/productNormalization'
import { parseSearchQuery } from '../utils/parseSearchQuery'
import { NO_FILTERS, activeConditions, readFilters, toQuery, type ListFilters } from '../utils/listFilters'
import { navigation } from '../utils/navigation'
import useFavorites from '../hooks/useFavorites'
import useCompare from '../hooks/useCompare'
import useIsomorphicLayoutEffect from '../hooks/useIsomorphicLayoutEffect'
import { SORT_OPTIONS, BRAND_METADATA } from '../types'
import type { NormalizedProduct } from '../types'
import { checkedLabel, countByBrand, describeBrandSale, emptyBrandCopy, sortBrandSales } from '../utils/brandSale'
import NotificationToast from '../components/NotificationToast'
import NotificationBell from '../components/NotificationBell'

/**
 * PAGE_SIZE - 한 번에 불러올 상품 수
 *
 * 값이 너무 작으면(예: 4) 스크롤을 조금만 내려도 계속 API를 호출합니다.
 * 값이 너무 크면(예: 100) 첫 로딩이 느립니다.
 *
 * Java 비유: private static final int PAGE_SIZE = 12;
 */
const PAGE_SIZE = 12

/**
 * AUTO_PAGES - 스크롤만으로 이어 붙이는 페이지 수(4페이지 = 48개)
 *
 * 끝없이 이어 붙이면 맨 아래의 이용약관·개인정보처리방침·문의 링크에 영영 닿을 수 없습니다.
 * 그래서 48개마다 멈추고 "상품 더 보기" 버튼을 보여 줍니다.
 */
const AUTO_PAGES = 4

/** 조건이 하나도 없을 때의 비교용 문자열. 첫 HTML에 담긴 목록이 이 조건의 결과입니다. */
const NO_FILTERS_KEY = JSON.stringify(NO_FILTERS)

/**
 * 상품을 눌러 화면을 떠날 때 목록을 잠시 맡겨 두는 상자
 *
 * 컴포넌트는 화면을 떠나면 사라지므로, 60번째 상품을 보고 뒤로 가면 첫 12개부터 다시 시작했습니다.
 * 모듈 변수는 새로고침 전까지 남아 있어 그대로 되살릴 수 있습니다.
 */
interface SavedList {
  key: string
  products: NormalizedProduct[]
  page: number
  hasMore: boolean
  resultCount: number | null
  autoUntil: number
  searchInput: string
  searched: Partial<ListFilters>
  scrollY: number
}
let savedList: SavedList | null = null

// 첫 HTML부터 상품과 총수를 함께 표시하고, 재생성 실패 시 기존 페이지를 유지합니다.
// (여기서 예외가 나면 Next.js가 마지막으로 성공한 페이지를 계속 보여 줍니다)
export async function getStaticProps() {
  const catalog = await fetchSaleCatalog()
  const initial = await fetchSaleProducts({ page: 0, size: PAGE_SIZE, sortBy: 'mixed' })
  // 세일 여부와 확인 시각은 서버가, 개수와 최대 할인율은 화면에 나오는 목록이 기준입니다.
  const counts = countByBrand(catalog)
  const sales: BrandSale[] = (await getBrandSales())
    .filter(row => Object.hasOwn(BRAND_METADATA, row.brandType))
    .map(({ brandType, saleStatus = null, saleCheckedAt = null }) => ({
      brandType, saleCheckedAt, ...(saleStatus && { saleStatus }), ...(counts[brandType] ?? { saleCount: 0, maxDiscount: null }),
    }))
  const links = visibleCollections(catalog).map(({ path, label }) => ({ path, label }))
  return { props: { initial, links, sales }, revalidate: 300 }
}

/**
 * Home - 메인 페이지 컴포넌트
 *
 * `export default function Home()`:
 * - export default: Next.js가 이 파일을 페이지로 사용하려면 반드시 기본 내보내기가 있어야 합니다.
 * - 이 함수가 반환하는 JSX가 화면에 그려집니다.
 */
export default function Home({ initial, links, sales }: { initial: SaleProductsResult; links: { path: string; label: string }[]; sales: BrandSale[] }) {
  const router = useRouter()

  /**
   * filters - 지금 걸린 조건
   *
   * 주소(router.query)에서 계산한 값이며 따로 저장하지 않습니다. 조건을 바꾸는 방법은 주소를 바꾸는 것 하나입니다.
   * 로고나 홈 탭을 누르면 주소가 "/"가 되므로 조건도 함께 풀립니다.
   */
  const filters = useMemo(() => readFilters(router.query), [router.query])
  const filterKey = JSON.stringify(filters)

  // 뒤로 가기로 돌아왔고 조건이 떠날 때와 같으면 맡겨 둔 목록을 꺼냅니다.
  const [restored] = useState(() => (navigation.isPop && savedList?.key === filterKey ? savedList : null))

  /**
   * ═══════════════════════════════════════════════════════════════
   * 상태(State) 변수 선언 — useState
   * ═══════════════════════════════════════════════════════════════
   * const [현재값, 변경함수] = useState<타입>(초기값)
   * 변경함수를 호출하면 값이 바뀌고 컴포넌트가 다시 렌더됩니다.
   *
   * Java 비유: private 필드 + setter. 단, setter를 부르면 화면도 다시 그려집니다.
   */
  const [products, setProducts] = useState(() => restored?.products ?? normalizeProducts(initial.products))

  // isInitialLoading: 조건이 바뀌어 목록 전체를 새로 받는 중 / isFetchingMore: 아래에 이어 붙이는 중
  const [isInitialLoading, setIsInitialLoading] = useState(false)
  const [isFetchingMore, setIsFetchingMore] = useState<boolean>(false)
  // error: null이면 에러 없음, 문자열이면 에러 메시지
  const [error, setError] = useState<string | null>(null)

  // 페이지네이션: page는 0부터 시작합니다(Spring Pageable과 동일).
  const [hasMore, setHasMore] = useState(restored?.hasMore ?? initial.hasMore)
  const [page, setPage] = useState<number>(restored?.page ?? 0)
  // 이 페이지 수까지는 스크롤만으로 불러오고, 그다음은 버튼을 눌러야 이어집니다.
  const [autoUntil, setAutoUntil] = useState(restored?.autoUntil ?? AUTO_PAGES)

  // searchInput: 입력창에 적는 중인 글자. 실제 검색 조건은 제출할 때 주소에 반영됩니다.
  const [searchInput, setSearchInput] = useState<string>(restored?.searchInput ?? '')
  // 검색한 브랜드를 아직 수집하지 않을 때의 안내
  const [searchNotice, setSearchNotice] = useState<string | null>(null)

  const [showScrollTop, setShowScrollTop] = useState<boolean>(false)  // "맨 위로" 버튼 표시
  const [showFilters, setShowFilters] = useState<boolean>(false)      // 할인율·가격 조건 창 표시

  const [totalSaleCount, setTotalSaleCount] = useState(initial.catalogTotal)
  const [resultCount, setResultCount] = useState<number | null>(restored ? restored.resultCount : initial.totalElements)

  /**
   * useRef — 렌더링 없이 값을 유지하는 "변경 가능한 상자"
   * ─────────────────────────────────────────────────────────
   * useState와 달리 값이 바뀌어도 화면을 다시 그리지 않습니다.
   * 1. DOM 요소 참조: ref.current로 실제 HTML 요소에 접근
   * 2. 렌더와 무관한 값 저장: 요청 번호, 마지막 검색 조건 등
   */
  // 빠르게 조건을 바꾸면 이전 응답이 뒤늦게 도착할 수 있어 요청마다 번호를 매깁니다.
  const generation = useRef(0)
  // 지금 화면의 목록이 어떤 조건의 결과인지
  const loadedKey = useRef(restored ? filterKey : NO_FILTERS_KEY)
  // 마지막 검색이 바꾼 조건. 다음 검색 때 먼저 풀어야 이전 검색의 브랜드·가격이 남지 않습니다.
  const searched = useRef<Partial<ListFilters>>(restored?.searched ?? {})
  // 조건마다 그때의 searched를 적어 둡니다. 뒤로 가기로 돌아왔을 때 다시 꺼냅니다.
  const searchedAt = useRef<Record<string, Partial<ListFilters>>>({})
  // "상품 더 보기"를 눌렀을 때, 새로 붙은 첫 상품으로 포커스를 옮기기 위한 순번
  const focusAt = useRef<number | null>(null)
  const loadMoreRef = useRef<HTMLDivElement | null>(null)   // 화면 아래에 닿았는지 감지하는 요소
  const filterDialogRef = useRef<HTMLDialogElement | null>(null)
  const shopRef = useRef<HTMLDivElement | null>(null)       // 브랜드 현황 + 상품 목록 영역
  const gridRef = useRef<HTMLDivElement | null>(null)
  const resultsRef = useRef<HTMLParagraphElement | null>(null)
  const searchRef = useRef<HTMLInputElement | null>(null)

  // 찜 기능 훅
  const { toggleFavorite, isFavorite, getFavoriteCount, lastError: favoriteNotice, clearError: clearFavoriteNotice } = useFavorites()

  // 상품 비교 훅 (최대 4개, localStorage 저장)
  const {
    compareItems,
    toggleCompare,
    removeCompare,
    clearCompare,
    isComparing,
    isFull: isCompareFull,
  } = useCompare()

  const [isCompareNoticeVisible, setIsCompareNoticeVisible] = useState(false)
  // 함수가 바뀌면 토스트의 4초 타이머가 다시 시작하므로 고정해 둡니다.
  const hideCompareNotice = useCallback(() => setIsCompareNoticeVisible(false), [])
  const handleCompareToggle = (product: Parameters<typeof toggleCompare>[0]) => {
    if (isCompareFull && !isComparing(product.id)) setIsCompareNoticeVisible(true)
    else toggleCompare(product)
  }

  // 브랜드 세일 현황. 첫 화면 HTML에 이미 들어 있고, 정적 페이지가 5분마다 다시 만들어지며 갱신됩니다.
  const brandSales = useMemo(() => sortBrandSales(sales), [sales])
  const selectedSale = brandSales.find(row => row.brandType === filters.brand)

  // 제목에는 지금 실제로 할인 상품이 있는 브랜드만 적습니다. 세일이 끝난 브랜드 이름이 남지 않게 합니다.
  const leadBrands = brandSales
    .filter(row => describeBrandSale(row).state === 'sale' && !!row.saleCount)
    .slice(0, 3)
    .map(row => BRAND_METADATA[row.brandType].name)
  const leadText = leadBrands.join(', ') || 'SPA 브랜드'

  /**
   * mergeUniqueProducts - 상품 목록 병합 + 중복 제거
   *
   * 두 종류의 중복을 모두 걸러냅니다 (2026-07-19 백엔드 데이터 감사에서 발견):
   * 1) 같은 id가 두 번 내려오는 경우 — 백엔드에 완전히 동일한 문서가 중복 저장됨
   *    → React "duplicate key" 경고와 카드 2장 표시의 원인
   * 2) id는 다른데 같은 상품인 경우 — 같은 상품이 별도 문서로 여러 번 크롤링됨
   *    (예: "칼라 케이블 니트 탑"이 3장 연속 표시)
   *    → 브랜드+상품명+가격 시그니처로 대표 1장만 남깁니다
   *
   * replace=true(필터 변경)일 때도 배치 내부 중복은 제거해야 하므로
   * 기존처럼 incoming을 그대로 반환하지 않고 항상 dedupe를 거칩니다.
   */
  const mergeUniqueProducts = useCallback((prevProducts: NormalizedProduct[], incomingProducts: NormalizedProduct[], replace: boolean) => {
    // 시그니처: 브랜드|상품명|판매가 — 같은 상품의 중복 문서를 하나로 묶는 키
    const signatureOf = (product: NormalizedProduct) =>
      `${product.brand}|${product.name}|${product.salePrice}`

    const base = replace ? [] : prevProducts
    const seenIds = new Set(base.map(product => product.id))
    const seenSignatures = new Set(base.map(signatureOf))
    const merged = [...base]

    incomingProducts.forEach((product) => {
      const signature = signatureOf(product)
      if (product.id && !seenIds.has(product.id) && !seenSignatures.has(signature)) {
        seenIds.add(product.id)
        seenSignatures.add(signature)
        merged.push(product)
      }
    })

    return merged
  }, [])

  /**
   * 실질적으로 데이터를 가져오는 함수입니다.
   * - replace가 true면 기존 목록을 갈아끼우고(조건 변경),
   * - false면 목록 뒤에 이어 붙입니다.
   */
  const loadProducts = useCallback(async ({ pageToLoad, replace }: { pageToLoad: number; replace: boolean }) => {
    const current = replace ? ++generation.current : generation.current
    if (replace) {
      focusAt.current = null
      setProducts([])
      setPage(0)
      setHasMore(true)
      setAutoUntil(AUTO_PAGES)
      setResultCount(null)
      setIsFetchingMore(false)
      setIsInitialLoading(true)
      setError(null)
    } else {
      setIsFetchingMore(true)
    }

    try {
      const currentSort = SORT_OPTIONS.find(option => option.value === filters.sort) ?? SORT_OPTIONS[0]
      const response = await fetchSaleProducts({
        page: pageToLoad,
        size: PAGE_SIZE,
        brands: filters.brand !== 'all' ? [filters.brand] : undefined,
        genders: filters.gender !== 'all' ? [filters.gender] : undefined,
        categories: filters.category !== 'all' ? [filters.category] : undefined,
        keyword: filters.keyword || undefined,
        maxPrice: Number.isFinite(filters.price) ? filters.price : undefined,
        minDiscountRate: filters.discount > 0 ? filters.discount : undefined,
        // 정렬 기준/방향을 서버에 전달합니다 (전체 데이터 기준 정렬).
        sortBy: currentSort.sortBy,
        sortDirection: currentSort.sortDirection,
      })

      // 응답을 기다리는 사이 조건이 또 바뀌었으면 이 응답은 버립니다.
      if (current !== generation.current) return
      if (replace) {
        setResultCount(response.totalElements)
        setTotalSaleCount(response.catalogTotal)
      }
      const normalized = normalizeProducts(response.products ?? [])
      setProducts(prev => mergeUniqueProducts(prev, normalized, replace))
      setPage(pageToLoad)
      setHasMore(response.hasMore)
    } catch (err) {
      if (current !== generation.current) return
      const message = (err as Error)?.message || ''
      const isNotFoundError =
        (err instanceof ApiRequestError && err.status === 404) ||
        message.includes('status: 404') ||
        /not\s+found/i.test(message)

      if (replace && isNotFoundError) {
        setResultCount(0)
        setError('NO_RESULTS')
      } else {
        setError(replace
          ? '상품 정보를 가져오지 못했어요. 잠시 후 다시 시도해 주세요.'
          : '상품을 더 불러오지 못했어요. 잠시 후 다시 시도해 주세요.',
        )
      }
      setHasMore(false)
    } finally {
      if (current === generation.current) {
        if (replace) setIsInitialLoading(false)
        else setIsFetchingMore(false)
      }
    }
  }, [filters, mergeUniqueProducts])

  // 조건이 바뀌면 첫 페이지부터 다시 불러옵니다. 첫 HTML이나 맡겨 둔 목록과 같은 조건이면 다시 받지 않습니다.
  useEffect(() => {
    if (loadedKey.current === filterKey) return
    loadedKey.current = filterKey
    // 뒤로 가기 때는 아래 popstate보다 여기가 먼저 실행되므로, 이미 적어 둔 기록은 덮지 않습니다.
    searchedAt.current[filterKey] ??= searched.current
    // 공유받은 주소로 들어왔을 때 검색창에도 검색어를 보여 줍니다.
    if (filters.keyword) setSearchInput(previous => previous || filters.keyword)
    // 목록 아래쪽에서 조건을 바꿨다면 새 결과의 첫 상품이 보이도록 올려 줍니다.
    if ((shopRef.current?.getBoundingClientRect().top ?? 0) < 0) shopRef.current?.scrollIntoView({ block: 'start' })
    void loadProducts({ pageToLoad: 0, replace: true })
  }, [filterKey, filters.keyword, loadProducts])

  // 화면을 떠날 때 목록을 맡겨 둡니다. shallow는 같은 화면에서 조건만 바뀐 경우입니다.
  useEffect(() => {
    const onLeave = (url: string, { shallow }: { shallow: boolean }) => {
      if (shallow) return
      // 받는 중이거나 비어 있는 목록은 맡기지 않습니다. 맡기면 돌아왔을 때 "상품이 없어요"로 굳습니다.
      // 이어 붙이기가 실패한 목록은 hasMore가 꺼져 있으므로, 돌아와서 다시 이어 볼 수 있게 켜서 맡깁니다.
      savedList = isInitialLoading || products.length === 0 ? null : {
        key: filterKey, products, page, hasMore: hasMore || Boolean(error), resultCount, autoUntil,
        searchInput, searched: searched.current, scrollY: window.scrollY,
      }
      // 로고나 홈 탭은 처음 화면으로 돌아가는 버튼이라 검색창도 비웁니다.
      if (url === '/') {
        setSearchInput('')
        setSearchNotice(null)
        searched.current = {}
      }
    }
    Router.events.on('routeChangeStart', onLeave)
    return () => Router.events.off('routeChangeStart', onLeave)
  }, [filterKey, products, page, hasMore, resultCount, autoUntil, searchInput, isInitialLoading, error])

  // 되살린 목록의 스크롤 위치. Next.js가 이동을 마치며 맨 위로 올리므로, 끝난 직후 한 번 더 맞춥니다.
  useIsomorphicLayoutEffect(() => {
    if (!restored) return undefined
    const restore = () => {
      window.scrollTo(0, restored.scrollY)
      Router.events.off('routeChangeComplete', restore)
    }
    window.scrollTo(0, restored.scrollY)
    Router.events.on('routeChangeComplete', restore)
    return () => Router.events.off('routeChangeComplete', restore)
  }, [restored])

  /**
   * loadNextPage - 다음 페이지를 이어 붙입니다.
   * 이미 불러오는 중이거나, 더 없거나, 목록이 비어 있으면 아무것도 하지 않습니다.
   */
  const loadNextPage = useCallback(() => {
    if (isInitialLoading || isFetchingMore || !hasMore || products.length === 0) return
    void loadProducts({ pageToLoad: page + 1, replace: false })
  }, [hasMore, isFetchingMore, isInitialLoading, loadProducts, page, products.length])

  // 스크롤만으로 이어 붙일 차례인지. 아니면 "상품 더 보기" 버튼을 보여 줍니다.
  const isAutoLoading = page + 1 < autoUntil

  /**
   * IntersectionObserver 설정 — 무한 스크롤 구현
   * ─────────────────────────────────────────────────────────
   * IntersectionObserver란?
   * 특정 DOM 요소가 뷰포트(사용자 화면)에 들어오거나 나가는 것을 감지하는 브라우저 API입니다.
   * scroll 이벤트와 달리 성능이 좋습니다:
   * - scroll 이벤트: 스크롤할 때마다 계속 호출 (초당 수십~수백 번)
   * - IntersectionObserver: 요소가 뷰포트와 교차하는 순간만 콜백 호출
   *
   * Java 비유: Observer 패턴 — loadMoreRef 요소가 보이면 이벤트 발생
   *
   * 동작 방식:
   * 1. 상품 목록 맨 아래에 보이지 않는 div(loadMoreRef)를 배치합니다.
   * 2. IntersectionObserver가 이 div를 감시합니다.
   * 3. 사용자가 스크롤하여 이 div가 화면에 들어오면 → loadNextPage() 호출
   * 4. 다음 페이지 데이터를 로드하여 목록에 추가합니다.
   *
   * useEffect 의존성: [loadNextPage]
   * → loadNextPage 함수가 바뀔 때마다 Observer를 새로 설정합니다.
   *
   * cleanup 함수: return () => observer.unobserve(target)
   * → 컴포넌트가 사라지거나 의존성이 바뀌면 이전 Observer를 해제합니다.
   * → 메모리 누수 방지를 위해 필수입니다.
   * → Java의 @PreDestroy 또는 try-with-resources와 유사합니다.
   *
   * rootMargin: '400px 0px':
   * - 상하로 400px의 여유를 두고 미리 트리거합니다.
   * - 요소가 실제로 보이기 400px 전에 이미 다음 페이지를 로드합니다.
   * - 사용자가 스크롤 하단에 도달하기 전에 미리 데이터를 불러와 자연스러운 무한 스크롤을 만듭니다.
   *
   * threshold: 0.1:
   * - 요소의 10%가 뷰포트에 들어오면 콜백을 실행합니다.
   * - 0이면 1px만 보여도, 1이면 100% 다 보여야 실행됩니다.
   */
  useEffect(() => {
    const target = loadMoreRef.current
    if (!target || !isAutoLoading) return undefined

    const observer = new IntersectionObserver(
      ([entry]) => { if (entry.isIntersecting) loadNextPage() },
      { rootMargin: '400px 0px', threshold: 0.1 },
    )
    observer.observe(target)
    return () => observer.disconnect()
  }, [isAutoLoading, loadNextPage])

  // 버튼을 누르면 버튼이 사라지므로, 키보드·스크린리더 사용자가 이어서 볼 수 있게 새 상품으로 포커스를 옮깁니다.
  const handleLoadMore = () => {
    focusAt.current = products.length
    setAutoUntil(page + 1 + AUTO_PAGES)
    loadNextPage()
  }
  useEffect(() => {
    if (focusAt.current === null || products.length <= focusAt.current) return
    gridRef.current?.children[focusAt.current]?.querySelector('a')?.focus({ preventScroll: true })
    focusAt.current = null
  }, [products.length])

  /**
   * changeFilters - 조건 일부를 바꿔 주소에 반영합니다.
   *
   * Router.query(가장 최근 주소)에서 읽어야, 연달아 누른 두 조건이 서로를 지우지 않습니다.
   * push → 조건을 바꿀 때마다 방문 기록이 남아, 뒤로 가기를 누르면 사이트를 나가지 않고 바로 전 조건으로 돌아갑니다.
   * shallow: true → 서버에 페이지를 다시 요청하지 않고 주소만 바꿉니다.
   */
  const changeFilters = (change: Partial<ListFilters>) => {
    setSearchNotice(null)
    void router.push({ pathname: '/', query: toQuery({ ...readFilters(Router.query), ...change }) }, undefined, { shallow: true })
  }

  // 뒤로/앞으로 가기로 조건이 바뀌면 검색창도 그 주소의 검색어로 맞춥니다.
  useEffect(() => {
    const onPopState = () => {
      if (window.location.pathname !== '/') return
      const popped = readFilters(Object.fromEntries(new URLSearchParams(window.location.search)))
      setSearchInput(popped.keyword)
      setSearchNotice(null)
      searched.current = searchedAt.current[JSON.stringify(popped)] ?? {}
    }
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  /** 누른 버튼이 사라지는 동작 뒤에 포커스를 결과 수로 옮깁니다. 그러지 않으면 포커스가 페이지 맨 앞으로 돌아갑니다. */
  const focusResults = () => resultsRef.current?.focus({ preventScroll: true })

  /** 마지막 검색이 걸어 둔 조건 중 아직 그대로인 것만 풀기 위한 변경값. 그 뒤에 직접 바꾼 조건은 건드리지 않습니다. */
  const undoSearch = (): Partial<ListFilters> => {
    const current = readFilters(Router.query)
    const keys = (Object.keys(searched.current) as (keyof ListFilters)[]).filter(key => current[key] === searched.current[key])
    searched.current = {}
    return { ...Object.fromEntries(keys.map(key => [key, NO_FILTERS[key]])), keyword: '' }
  }

  /**
   * 검색 폼 제출 — 자연어 검색 파싱 적용
   *
   * 입력 문장을 parseSearchQuery로 분석해 브랜드/성별/종류/최대가격/최소할인율 조건으로 바꾸고,
   * 나머지 글자만 상품명 검색어로 씁니다.
   * 예) "5만원 이하 30% 유니클로 니트" → 5만원 이하, 30% 이상, UNIQLO, 상의, 검색어 "니트"
   */
  const handleSearchSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const { keyword, brand, gender, category, maxPrice, minDiscount, ignoredMinPrice } = parseSearchQuery(searchInput.trim())
    const isCollected = brandSales.some(row => row.brandType === brand)
    const found: Partial<ListFilters> = {
      keyword,
      ...(brand && isCollected && { brand }),
      ...(gender && { gender }),
      ...(category && { category }),
      ...(maxPrice && { price: maxPrice }),
      ...(minDiscount && { discount: minDiscount }),
    }
    changeFilters({ ...undoSearch(), ...found })
    searched.current = found
    if (brand && brand !== 'all' && !isCollected) {
      setSearchNotice(`${BRAND_METADATA[brand].name} 상품은 아직 모으지 않아요. 수집을 준비하고 있어요.`)
    } else if (ignoredMinPrice) {
      setSearchNotice('가격은 “5만원 이하”처럼 최대 금액으로만 찾을 수 있어요. 최소 금액은 빼고 찾았어요.')
    }
    // 모바일에서는 입력창에서 포커스가 빠져야 키보드가 내려가고 결과가 보입니다.
    focusResults()
  }

  const handleClearSearch = () => {
    setSearchInput('')
    changeFilters(undoSearch())
    searchRef.current?.focus()
  }

  /** 모든 조건을 풉니다. 정렬은 "조건"이 아니라 "보는 순서"라서 그대로 둡니다. */
  const handleResetFilters = () => {
    searched.current = {}
    setSearchInput('')
    changeFilters({ ...NO_FILTERS, sort: filters.sort })
    focusResults()
  }

  useEffect(() => {
    const onScroll = () => setShowScrollTop(window.scrollY > 800)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const scrollToTop = () => {
    // 움직임을 줄이도록 설정한 사용자에게는 미끄러지는 효과 없이 바로 올립니다.
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' })
    focusResults()
  }

  /**
   * 할인율·가격 조건 창 (<dialog>)
   *
   * 브라우저가 제공하는 <dialog>를 쓰면 열고 닫을 때의 포커스 이동을 직접 만들 필요가 없습니다.
   * - 데스크톱: show() → 목록 위에 펼쳐지고 나머지 화면도 계속 쓸 수 있습니다.
   * - 모바일: showModal() → 바텀시트로 뜨고, Tab 키가 창 안에서만 돌며, 뒤 화면은 눌리지 않습니다.
   */
  const toggleFilters = () => {
    const dialog = filterDialogRef.current
    if (!dialog) return
    if (dialog.open) return dialog.close()
    if (window.matchMedia('(max-width: 768px)').matches) dialog.showModal()
    else dialog.show()
    setShowFilters(true)
  }

  /**
   * 실패를 두 갈래로 구분합니다.
   * - initialLoadFailed : 목록이 비어 있는 상태에서의 실패 → 화면 전체를 에러로 대체
   * - loadMoreFailed    : 이미 목록이 있는 상태에서의 실패 → 목록은 유지하고 배너만 추가
   */
  const hasBlockingError = Boolean(error && error !== 'NO_RESULTS')
  const initialLoadFailed = hasBlockingError && products.length === 0
  const loadMoreFailed = hasBlockingError && products.length > 0
  const isEmpty = !isInitialLoading && products.length === 0 && !hasBlockingError

  // 걸린 조건 칩. 할인율·가격은 접힌 창 안에 있어 버튼에 개수도 함께 보여 줍니다.
  const conditions = activeConditions(filters)
  const panelFilterCount = conditions.filter(item => item.key === 'discount' || item.key === 'price').length

  /**
   * 빈 목록 문구 — "왜 비었는지"에 따라 다르게 안내합니다.
   * - 세일이 끝난 브랜드: 다른 조건이 있어도 브랜드가 이유입니다.
   * - 확인하지 못한 브랜드: 다른 조건이 없을 때만 브랜드가 이유입니다.
   * - 정가 정보가 없는 브랜드: 할인율 조건에 걸릴 상품이 없습니다.
   * - 검색어가 있을 때: 무엇으로 찾을 수 있는지 알려 줍니다("여름"처럼 상품 정보에 없는 말이 흔합니다).
   * - 그 밖: 걸린 조건이 이유입니다.
   */
  const brandState = describeBrandSale(selectedSale).state
  const brandCopy = selectedSale && (brandState === 'ended' || conditions.length === 1)
    ? emptyBrandCopy(BRAND_METADATA[selectedSale.brandType].name, selectedSale) : null
  // UNIQLO처럼 몰이 정가를 알려 주지 않으면 모든 상품의 할인율이 비어 있습니다.
  const noRateBrand = selectedSale && brandState === 'sale' && selectedSale.saleCount && !selectedSale.maxDiscount
    ? BRAND_METADATA[selectedSale.brandType].name : null
  const emptyCopy = brandCopy ?? (noRateBrand && filters.discount > 0
    ? { title: `${noRateBrand} 상품은 할인율로 찾을 수 없어요`, detail: '정가 정보가 없어 할인율을 알 수 없어요. 할인율 조건을 풀면 상품이 보여요.' }
    : filters.keyword
    ? { title: `“${filters.keyword}” 검색 결과가 없어요`, detail: '옷 이름, 색, 브랜드, 가격으로 찾을 수 있어요. 예: 검정 니트 5만원 이하' }
    : conditions.length > 0
    ? { title: '조건에 맞는 상품이 없어요', detail: '조건을 하나씩 풀면 더 많은 상품을 볼 수 있어요.' }
    : { title: '지금은 할인 중인 상품이 없어요', detail: '브랜드마다 확인하는 시각이 달라요. 잠시 후 다시 봐 주세요.' })

  // 목록 위 한 줄 안내: 수집 전인 브랜드를 검색했거나, 고른 브랜드의 확인이 밀렸거나, 할인율을 알 수 없을 때
  const listNotice = searchNotice ?? (isEmpty ? null
    : brandState === 'unknown' ? `최근 할인 정보를 확인하지 못했습니다. ${checkedLabel(selectedSale) ?? '확인 기록이 없어요'}`
    : noRateBrand ? `${noRateBrand} 상품은 정가 정보가 없어 할인율을 표시하지 못해요.` : null)

  return (
    <div className={styles.container}>
      <div className={styles.leftAd}>
        {/* 광고 영역 */}
      </div>
      <div className={styles.mainContent}>
        <SEO
          title={`${leadText} 세일 비교 | DUPE`}
          description={`${leadText} 공식몰의 할인 상품 ${totalSaleCount.toLocaleString('ko-KR')}개를 할인율과 가격으로 비교하세요. 구매는 각 공식몰에서 해요.`}
          robots={filterKey !== NO_FILTERS_KEY ? 'noindex, follow' : undefined}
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
                target: 'https://spa-sale-info.com/?q={search_term_string}',
                'query-input': 'required name=search_term_string',
              },
            },
            {
              '@context': 'https://schema.org',
              '@type': 'ItemList',
              name: '할인 중인 SPA 브랜드 상품',
              description: `${leadText} 세일 상품 모음`,
              numberOfItems: resultCount ?? 0,
              itemListElement: products.slice(0, 10).map((product, index) => ({
                '@type': 'ListItem',
                position: index + 1,
                item: {
                  '@type': 'Product',
                  name: product.name,
                  brand: {
                    '@type': 'Brand',
                    name: product.brandName,
                  },
                  offers: {
                    '@type': 'Offer',
                    price: product.salePrice,
                    priceCurrency: 'KRW',
                    availability: 'https://schema.org/InStock',
                    url: product.productUrl,
                  },
                },
              })),
            },
            {
              '@context': 'https://schema.org',
              '@type': 'Organization',
              name: 'DUPE',
              url: 'https://spa-sale-info.com',
              logo: 'https://spa-sale-info.com/icons/icon-512x512.png',
              description: 'DUPE - SPA 브랜드 할인 상품 정보를 제공하는 큐레이션 서비스',
              sameAs: [],
            },
          ]}
        />

        {/* 머리글: 로고, 검색, 사진 검색, 찜, 알림.
            모바일에서는 두 줄이고, 내리면 로고 줄만 올라가고 검색 줄이 위에 남습니다. */}
        <header className={styles.masthead}>
          {/* 키보드로 들어온 사람이 메뉴를 건너뛰고 상품으로 갈 수 있는 링크. Tab을 누르면 나타납니다. */}
          <a
            href="#products"
            className={styles.skipLink}
            onClick={(event) => {
              event.preventDefault()
              document.getElementById('products')?.focus()
            }}
          >
            상품 목록으로 건너뛰기
          </a>
          <Link href="/" className={styles.logo}>DUPE</Link>

          <form className={styles.searchForm} onSubmit={handleSearchSubmit} role="search">
            <svg
              className={styles.searchIcon}
              viewBox="0 0 24 24"
              width="20"
              height="20"
              aria-hidden="true"
              focusable="false"
            >
              <circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" strokeWidth="2" />
              <line x1="16.5" y1="16.5" x2="21" y2="21" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
            <input
              ref={searchRef}
              type="search"
              name="keyword"
              value={searchInput}
              onChange={event => setSearchInput(event.target.value)}
              className={styles.searchInput}
              placeholder="니트 5만원 이하"
              aria-label="상품 검색"
              enterKeyHint="search"
            />
            {searchInput && (
              <button
                type="button"
                className={styles.searchClear}
                onClick={handleClearSearch}
                aria-label="검색어 지우기"
              >
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            )}
            <Link href="/search-by-image" className={styles.photoSearch}>
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">
                <path d="M4 8a2 2 0 0 1 2-2h2l1.5-2h5L16 6h2a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z" />
                <circle cx="12" cy="13" r="3.5" />
              </svg>
              <span className={styles.photoSearchText}>사진으로 찾기</span>
            </Link>
          </form>

          <div className={styles.mastheadActions}>
            {/* 찜은 모바일에서 하단 탭바가 대신하므로 데스크톱에서만 보입니다. */}
            <Link href="/favorites" className={`${styles.iconLink} ${styles.desktopOnly}`}>
              찜
              {getFavoriteCount() > 0 && (
                <span className={styles.iconLinkCount}>{getFavoriteCount()}</span>
              )}
            </Link>
            <NotificationBell />
            <ThemeToggle />
          </div>
        </header>

        {/* 무엇을 하는 곳인지 한 문장으로 알리고 바로 상품을 보여 줍니다. */}
        <div className={styles.intro}>
          <h1 className={styles.introTitle}>
            {leadBrands.length === 0 && 'SPA 브랜드'}
            {leadBrands.map((name, index) => (
              <Fragment key={name}>{index > 0 && ', '}<span>{name}</span></Fragment>
            ))} 세일을 한 번에 비교해요
          </h1>
          <p className={styles.introText}>공식몰 할인 상품을 모았어요. 구매도 공식몰에서 해요.</p>
        </div>

        <div className={styles.shop} ref={shopRef}>
          {/* 왼쪽(모바일은 위쪽): 브랜드 세일 현황과 성별·종류. 가장 자주 바꾸는 조건이라 접지 않습니다. */}
          <div className={styles.rail}>
            <BrandFilter
              sales={brandSales}
              total={totalSaleCount}
              selectedBrand={filters.brand}
              onBrandChange={brand => changeFilters({ brand })}
            />
            <div className={styles.facets}>
              <GenderFilter selectedGender={filters.gender} onGenderChange={gender => changeFilters({ gender })} />
              <CategoryFilter selectedCategory={filters.category} onCategoryChange={category => changeFilters({ category })} />
            </div>
          </div>

        <main className={styles.index} id="products" tabIndex={-1}>
          {/* 결과/정렬 툴바 — 좌: 조건별 전체 개수, 우: 할인율·가격 + 정렬 */}
          <div className={styles.resultsToolbar}>
            <p className={styles.resultsCount} aria-live="polite" tabIndex={-1} ref={resultsRef}>
              {isInitialLoading
                ? '불러오는 중…'
                : resultCount === null ? '상품 수 확인 불가' : <>총 <strong>{resultCount.toLocaleString('ko-KR')}</strong>개 상품</>}
              {/* 빈 목록의 이유도 함께 읽어 줍니다. 화면에는 아래쪽에 크게 보입니다. */}
              {isEmpty && <span className={styles.srOnly}>. {emptyCopy.title}</span>}
            </p>

            <div className={styles.toolbarActions}>
              {/* 상세 필터 토글
                  aria-expanded/aria-controls로 "이 버튼이 아래 영역을 여닫는다"는 관계를
                  스크린리더에 명시합니다. 활성 필터 수는 배지로 함께 보여줍니다. */}
              <button
                type="button"
                className={`${styles.toolbarButton} ${showFilters ? styles.toolbarButtonActive : ''}`}
                onClick={toggleFilters}
                aria-expanded={showFilters}
                aria-controls="detail-filters"
              >
                할인율과 가격
                {panelFilterCount > 0 && (
                  <span className={styles.toolbarCount}>{panelFilterCount}</span>
                )}
              </button>

              {/* 정렬 드롭다운 */}
              <SortDropdown value={filters.sort} onChange={sort => changeFilters({ sort })} />
            </div>
          </div>

          {/* 할인율·가격 조건. 여닫는 방식은 위 toggleFilters 설명을 참고하세요.
              바깥 <dialog>에는 여백이 없어서, 안쪽이 아닌 곳을 누르면 곧 배경을 누른 것입니다. */}
          <dialog
            id="detail-filters"
            className={styles.detailFilters}
            ref={filterDialogRef}
            aria-label="할인율과 가격"
            onClose={() => setShowFilters(false)}
            onClick={(event) => { if (event.target === event.currentTarget) event.currentTarget.close() }}
            onKeyDown={(event) => { if (event.key === 'Escape') event.currentTarget.close() }}
          >
            <div className={styles.sheet}>
              <strong className={styles.sheetTitle}>할인율과 가격</strong>
              <DetailedFilters
                selectedDiscount={filters.discount}
                onDiscountChange={discount => changeFilters({ discount })}
                selectedPrice={filters.price}
                onPriceChange={price => changeFilters({ price })}
              />
              {/* 모바일 바텀시트를 닫는 버튼 — 데스크톱에서는 CSS로 숨깁니다. */}
              {/* 시트가 떠 있는 동안에는 뒤쪽의 결과 수를 스크린리더가 읽지 못해 여기서 알려 줍니다. */}
              <p role="status" className={`${styles.srOnly} ${styles.sheetStatus}`}>
                {resultCount === null ? '' : `총 ${resultCount.toLocaleString('ko-KR')}개 상품`}
              </p>
              <button type="button" className={styles.sheetDone} onClick={() => filterDialogRef.current?.close()}>
                {resultCount === null ? '결과 보기' : `${resultCount.toLocaleString('ko-KR')}개 상품 보기`}
              </button>
            </div>
          </dialog>

          {/* 걸려 있는 조건을 모두 한 줄로. 칩을 누르면 그 조건만 풀립니다. */}
          {conditions.length > 0 && (
            <div className={styles.activeFilters}>
              <ul className={styles.activeFiltersList} aria-label="걸린 조건">
                {conditions.map(condition => (
                  <li key={condition.key}>
                    <button
                      type="button"
                      className={styles.activeFilterChip}
                      onClick={() => {
                        if (condition.key === 'keyword') setSearchInput('')
                        changeFilters(condition.reset)
                        focusResults()
                      }}
                      aria-label={`${condition.label} 조건 풀기`}
                    >
                      {condition.label}
                      <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
                        <path d="M6 6l12 12M18 6L6 18" />
                      </svg>
                    </button>
                  </li>
                ))}
              </ul>
              <button type="button" className={styles.resetButton} onClick={handleResetFilters}>
                조건 모두 풀기
              </button>
            </div>
          )}

          {listNotice && <p className={styles.listNotice} role="status">{listNotice}</p>}

          {/* 초기 로딩 — shimmer 스켈레톤 카드 8개
              스피너 대신 shimmer 애니메이션으로 콘텐츠 영역을 미리 채웁니다.
              Array.from으로 길이 8짜리 배열을 만들어 map으로 렌더링합니다. */}
          {isInitialLoading && (
            <div className={styles.skeletonGrid}>
              {Array.from({ length: 8 }, (_, i) => (
                <div key={i} className={styles.skeletonCard}>
                  <div className={styles.skeletonImage} />
                  <div className={styles.skeletonBody}>
                    <div className={styles.skeletonLine} style={{ width: '35%' }} />
                    <div className={styles.skeletonLine} style={{ width: '75%' }} />
                    <div className={styles.skeletonLine} style={{ width: '50%' }} />
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* ═══════════════════════════════════════════════════════════
              최초 로딩 실패 — 보여줄 상품이 하나도 없는 상태
              ═══════════════════════════════════════════════════════════
              role="alert"는 화면이 바뀌는 즉시 스크린리더가 읽어줍니다.
              (role="status"는 "여유 있을 때" 읽으므로 실패 알림에는 alert가 맞습니다) */}
          {!isInitialLoading && initialLoadFailed && (
            <div className={styles.errorState} role="alert">
              <h2 className={styles.errorTitle}>상품을 불러오지 못했어요</h2>
              <p className={styles.errorDescription}>{error}</p>
              <button
                type="button"
                className={styles.errorRetryButton}
                onClick={() => loadProducts({ pageToLoad: 0, replace: true })}
              >
                다시 시도
              </button>
            </div>
          )}

          {/* 상품 그리드. 이어 붙이기가 실패해도(loadMoreFailed) 이미 보던 목록은 그대로 둡니다. */}
          {!isInitialLoading && !initialLoadFailed && (
            <>
              <div className={styles.productsGrid} ref={gridRef}>
                {isEmpty
                  ? (
                    /* 빈 목록 — 이유와 다음에 할 일을 함께 보여 줍니다. */
                    <div className={styles.emptyState}>
                      <h2 className={styles.emptyTitle}>{emptyCopy.title}</h2>
                      <p className={styles.emptyDescription}>{emptyCopy.detail}</p>
                      {conditions.length > 0 && (
                        <button
                          type="button"
                          className={styles.emptyActionButton}
                          onClick={handleResetFilters}
                        >
                          {brandCopy ? '할인 중인 브랜드 보기' : '조건 모두 풀기'}
                        </button>
                      )}
                    </div>
                  )
                  : (
                    products.map((product, index) => (
                      <ProductCard
                        key={product.id}
                        product={product}
                        {...product}
                        eager={index < 4}
                        isFavorite={isFavorite(product.id)}
                        onFavoriteToggle={toggleFavorite}
                        isComparing={isComparing(product.id)}
                        onCompareToggle={handleCompareToggle}
                        compareDisabled={isCompareFull}
                      />
                    ))
                  )}
              </div>

              {/* 추가 로딩 — shimmer 스켈레톤 카드 4개 (무한 스크롤 시 하단에 표시) */}
              {isFetchingMore && (
                <div className={styles.skeletonGrid} aria-hidden="true">
                  {Array.from({ length: 4 }, (_, i) => (
                    <div key={i} className={styles.skeletonCard}>
                      <div className={styles.skeletonImage} />
                      <div className={styles.skeletonBody}>
                        <div className={styles.skeletonLine} style={{ width: '40%' }} />
                        <div className={styles.skeletonLine} style={{ width: '65%' }} />
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* 추가 로딩 실패 — 지금까지 본 목록은 유지한 채 재시도만 제안합니다. */}
              {loadMoreFailed && (
                <div className={styles.loadMoreError} role="alert">
                  <p className={styles.loadMoreErrorText}>{error}</p>
                  <button
                    type="button"
                    className={styles.errorRetryButton}
                    onClick={() => {
                      setError(null)
                      setHasMore(true)
                      loadProducts({ pageToLoad: page + 1, replace: false })
                    }}
                  >
                    다시 시도
                  </button>
                </div>
              )}

              {/* 마지막 페이지까지 다 본 경우 — 무한 스크롤이 왜 멈췄는지 알려줍니다. */}
              {!hasMore && !loadMoreFailed && products.length > 0 && (
                <p className={styles.listEnd}>마지막 상품까지 다 봤어요</p>
              )}

              {/* 이 div는 화면에 보이지 않지만, 관찰 대상이 되어 다음 페이지를 로드합니다. */}
              {hasMore && isAutoLoading && <div ref={loadMoreRef} className={styles.loadMoreSentinel} aria-hidden="true" />}

              {/* 48개마다 멈춰 맨 아래 약관·문의 링크에 닿을 수 있게 합니다. */}
              {hasMore && !isAutoLoading && !isFetchingMore && !loadMoreFailed && products.length > 0 && (
                <div className={styles.loadMore}>
                  <p>{resultCount?.toLocaleString('ko-KR')}개 중 {products.length.toLocaleString('ko-KR')}개를 봤어요</p>
                  <button type="button" className={styles.loadMoreButton} onClick={handleLoadMore}>상품 더 보기</button>
                </div>
              )}
            </>
          )}
        </main>
        </div>
        <nav aria-label="브랜드 및 카테고리별 세일" className={styles.saleLinks}>
          {links.map(link => <Link key={link.path} href={link.path} prefetch={false}>{link.label}</Link>)}
        </nav>
      </div>
      <div className={styles.rightAd}>
        {/* 광고 영역 */}
      </div>
      {
        showScrollTop && (
          <button
            type="button"
            className={styles.scrollTopButton}
            onClick={scrollToTop}
            aria-label="맨 위로 이동"
          >
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 19V5M5 12l7-7 7 7" />
            </svg>
          </button>
        )
      }

      {/* 상품 비교 트레이 — 비교함에 담긴 상품이 있을 때만 하단에 고정 표시됩니다. */}
      <CompareTray
        items={compareItems}
        onRemove={removeCompare}
        onClear={clearCompare}
      />

      {/* 찜을 서버에 저장하지 못했거나 정리한 상품이 있을 때 알려줍니다. */}
      <NotificationToast message={favoriteNotice ?? ''} isVisible={Boolean(favoriteNotice)} onClose={clearFavoriteNotice} />
      <NotificationToast message="비교는 4개까지 담을 수 있어요. 하나를 빼고 담아 주세요." isVisible={isCompareNoticeVisible} onClose={hideCompareNotice} />
    </div >
  )
}
