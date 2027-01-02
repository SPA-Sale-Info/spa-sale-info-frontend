/**
 * favorites.tsx - 찜한 상품 목록 페이지 (TypeScript 버전)
 *
 * 로컬 저장된 찜 목록을 보여주고, 전체 삭제 기능을 제공합니다.
 * TypeScript 문법 포인트:
 * - useState<boolean>으로 상태 타입을 명시할 수 있습니다.
 */

import { useRef, useState } from 'react';
import Link from 'next/link';
import TopBar from '../components/TopBar';
import SEO from '../components/SEO';
import ProductCard from '../components/ProductCard';
import useFavorites from '../hooks/useFavorites';
import NotificationToast from '../components/NotificationToast';
import NotificationBell from '../components/NotificationBell';
import BuySignal from '../components/BuySignal';
import styles from '../styles/Favorites.module.css';

export default function Favorites() {
  // 커스텀 훅에서 찜 데이터와 함수들을 가져옵니다.
  const {
    favorites, toggleFavorite, isFavorite, getFavoriteCount,
    lastError: favoriteNotice, clearError: clearFavoriteNotice,
  } = useFavorites();
  // "전체 삭제 확인" UI를 보여줄지 여부
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  // 전체 삭제를 누르면 그 버튼이 사라지므로, 다음에 읽을 곳으로 포커스를 옮길 때 씁니다.
  const mainRef = useRef<HTMLElement>(null);

  // 페이지 타이틀은 찜 개수에 따라 동적으로 표시 (리브랜딩: 맛 프로젝트 → DUPE)
  const pageTitle = `찜한 상품 (${getFavoriteCount()}개) | DUPE`;

  // 전체 삭제 버튼 클릭 시 동작
  const handleClearAll = () => {
    if (showClearConfirm) {
      // clearFavorites 함수가 useFavorites 훅에 없으므로 모든 항목을 개별적으로 제거
      favorites.forEach((product) => toggleFavorite(product));
      setShowClearConfirm(false);
      mainRef.current?.focus();
    } else {
      setShowClearConfirm(true);
    }
  };

  // 삭제 취소 버튼
  const handleCancelClear = () => {
    setShowClearConfirm(false);
  };

  return (
    <>
      <SEO
        robots="noindex, follow"
        title={pageTitle}
        description="찜한 할인 상품을 모아 보고 가격을 비교하세요."
        canonical="https://spa-sale-info.com/favorites"
      />

      <div className={styles.container}>
        {/* 상단 바 — 뒤로 가기 + 제목 + 오른쪽 동작(알림 종, 전체 삭제) */}
        <TopBar title="찜한 상품">
          <NotificationBell />
          {favorites.length > 0 && (
            showClearConfirm ? (
              // 되돌릴 수 없는 동작이라 한 번 더 확인받는 단계를 그대로 둡니다.
              <div className={styles.confirmActions}>
                <button
                  onClick={handleClearAll}
                  className={`${styles.actionButton} ${styles.confirmButton}`}
                >
                  전체 삭제
                </button>
                <button
                  onClick={handleCancelClear}
                  className={`${styles.actionButton} ${styles.cancelButton}`}
                  // 실수로 Enter를 한 번 더 눌러도 지워지지 않도록 취소 쪽에 포커스를 둡니다.
                  autoFocus
                >
                  취소
                </button>
              </div>
            ) : (
              <button onClick={handleClearAll} className={styles.clearButton}>
                전체 삭제
              </button>
            )
          )}
        </TopBar>

        {/* 메인 콘텐츠 */}
        <main className={styles.main} ref={mainRef} tabIndex={-1}>
          {favorites.length === 0 ? (
            /* 찜 목록이 비어있을 때 */
            <div className={styles.emptyState}>
              <h2 className={styles.emptyTitle}>아직 찜한 상품이 없어요</h2>
              <p className={styles.emptyDescription}>마음에 드는 상품을 찜해 두면 가격이 내려갈 때 여기서 다시 볼 수 있어요.</p>
              <Link href="/sale" className={styles.emptyButton}>
                세일 상품 보러 가기
              </Link>
            </div>
          ) : (
            /* 찜 목록이 있을 때 */
            <>
              <p className={styles.summaryText}>
                <strong>{getFavoriteCount()}개</strong>의 상품을 찜했어요
              </p>

              <div className={styles.grid}>
                {favorites.map((product) => (
                  <div key={product.id}>
                  <ProductCard
                    product={product}
                    brand={product.brand}
                    name={product.name}
                    salePrice={product.salePrice}
                    originalPrice={product.originalPrice}
                    discountRate={product.discountRate}
                    imageUrl={product.imageUrl}
                    isFavorite={isFavorite(product.id)}
                    onFavoriteToggle={toggleFavorite}
                  />
                  {/* 추적 기간 기준 가격 위치 (보여줄 것이 없으면 아무것도 그리지 않음) */}
                  <BuySignal productId={product.id} />
                  </div>
                ))}
              </div>
            </>
          )}
        </main>

        {/* 푸터 */}
        <footer className={styles.footer}>
          <p className={styles.footerText}>
            찜한 상품은 이 브라우저에 연결해 저장해요. 브라우저 데이터를 지우면 찜 목록과 가격 알림을 다시 찾을 수 없어요.
          </p>
        </footer>
      </div>

      {/* 찜을 서버에 저장하지 못했거나 정리한 상품이 있을 때 알려줍니다. */}
      <NotificationToast message={favoriteNotice ?? ''} isVisible={Boolean(favoriteNotice)} onClose={clearFavoriteNotice} />
    </>
  );
}
