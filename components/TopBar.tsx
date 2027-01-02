/**
 * TopBar.tsx - 하위 화면 공통 상단 바
 *
 * 왼쪽에 뒤로 가기와 로고, 그 옆에 화면 제목, 오른쪽에 동작 버튼을 둡니다.
 * 검색이나 공유 링크로 바로 들어온 사람도 어느 사이트인지 알도록 로고를 항상 보여 줍니다.
 * 스크롤해도 화면 위에 붙어 있도록 position: sticky를 씁니다.
 *
 * 홈 화면은 자체 헤더(로고·검색)가 있어서 이 컴포넌트를 쓰지 않습니다.
 *
 * props
 * - title: 화면 제목. 비우면 로고만 보입니다.
 * - backHref: 뒤로 가기 링크 주소(기본 '/'). 브라우저 기록 대신 고정 주소를 써서
 *   외부 링크로 바로 들어온 사람도 항상 홈으로 돌아갈 수 있게 했습니다.
 * - children: 오른쪽 동작 영역(알림 종, 공유, 찜 버튼 등)
 */
import Link from 'next/link';
import { useRouter } from 'next/router';
import type { ReactNode } from 'react';
import styles from '../styles/TopBar.module.css';
import { navigation } from '../utils/navigation';
import SiteNav from './SiteNav';

interface TopBarProps {
  title?: string;
  backHref?: string;
  backLabel?: string;
  children?: ReactNode;
}

export default function TopBar({ title, backHref, backLabel = '뒤로 가기', children }: TopBarProps) {
  const router = useRouter();

  // 갈 곳을 정해 두지 않은 화면은 바로 전 화면으로 돌아갑니다(보던 목록 위치가 유지됩니다).
  // 검색 결과나 공유 링크로 바로 들어왔다면 이전 화면이 다른 사이트이므로 링크 주소인 홈으로 갑니다.
  const handleBack = (event: React.MouseEvent) => {
    if (backHref || navigation.depth === 0 || event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    router.back();
  };

  return (
    <header className={styles.bar}>
      <Link href={backHref ?? '/'} onClick={handleBack} className={styles.back} aria-label={backLabel}>
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M15 5l-7 7 7 7" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </Link>
      <Link href="/" className={styles.logo} aria-label="DUPE 홈">DUPE</Link>
      {title && <h1 className={styles.title}>{title}</h1>}
      <div className={styles.actions}><SiteNav />{children}</div>
    </header>
  );
}
