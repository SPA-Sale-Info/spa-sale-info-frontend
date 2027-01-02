/**
 * pages/404.tsx - 없는 주소로 들어왔을 때의 화면
 *
 * 이 파일이 없으면 Next.js 기본 영어 화면이 나옵니다.
 * 세일이 끝나 내려간 상품의 옛 링크로 들어오는 경우가 많아, 그 이유와 갈 곳을 함께 알려 줍니다.
 */
import Link from 'next/link';
import SEO from '../components/SEO';
import TopBar from '../components/TopBar';
import styles from '../styles/Sale.module.css';

export default function NotFound() {
  return (
    <div className={styles.mainContent}>
      <SEO title="페이지를 찾을 수 없어요 | DUPE" robots="noindex, follow" />
      <TopBar />
      <main className={styles.emptyState}>
        <h1 className={styles.emptyTitle}>페이지를 찾을 수 없어요</h1>
        <p className={styles.emptyDescription}>판매가 끝난 상품이거나 주소가 바뀌었을 수 있어요.</p>
        <Link href="/sale" className={styles.emptyActionButton}>세일 상품 보러 가기</Link>
      </main>
    </div>
  );
}
