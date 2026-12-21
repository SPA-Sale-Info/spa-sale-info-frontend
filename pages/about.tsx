/**
 * about.tsx - 서비스 소개 페이지 (TypeScript 버전)
 *
 * 정적인 설명 텍스트를 렌더링하는 페이지입니다.
 * 공통 SEO 컴포넌트로 검색 엔진용 메타를 설정합니다.
 */

import Link from 'next/link';
import SEO from '../components/SEO';
import TopBar from '../components/TopBar';
import styles from '../styles/Legal.module.css';

export default function About() {
  // JSX를 반환하는 함수형 컴포넌트
  return (
    <div className={styles.container}>
      <SEO
        title="DUPE 소개 - SPA 세일 큐레이션"
        description="DUPE의 서비스 목적, 운영 원칙, 데이터 수집·검증 방식, 광고 고지 및 연락처를 확인하세요."
        canonical="https://spa-sale-info.com/about"
      />

      <div className={styles.content}>
        <TopBar title="DUPE 소개" />
        <main className={styles.main}>
          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>공식몰의 할인 상품을 한곳에서 비교하세요</h2>
            <p className={styles.text}>DUPE는 독립적인 상품 정보 서비스입니다. 브랜드 공식몰에서 상품 정보를 수집해 가격과 할인율을 비교할 수 있도록 정리합니다. 주문, 결제, 배송, 교환과 환불은 판매처에서 진행합니다.</p>
            <p className={styles.text}>브랜드마다 수집 시점이 달라 판매가와 재고가 바뀔 수 있습니다. 구매 전 공식몰에서 색상과 사이즈별 재고를 확인하세요.</p>
          </section>
          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>사진으로 비슷한 옷 찾기</h2>
            <p className={styles.text}>사진 속 옷을 선택하면 할인 목록과 공식몰의 상품을 찾아 보여드립니다. 공식몰 결과에는 정가 상품도 포함됩니다. 사진이 비슷해도 상품의 소재와 핏은 다를 수 있습니다.</p>
            <p className={styles.text}>광고가 포함될 수 있습니다. 상품 정보 수정이나 권리 관련 안내는 <Link href="/contact">문의하기</Link>에서 확인하세요.</p>
          </section>
        </main>
      </div>
    </div>
  );
}
