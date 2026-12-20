/**
 * BottomTabBar.tsx — 모바일 하단 탭바 (홈 / 사진 검색 / 찜 / 알림)
 *
 * 768px 이하에서만 보입니다(CSS로 처리). 데스크톱에서는 각 화면의 헤더가
 * 같은 이동을 맡습니다.
 *
 * 현재 화면은 router.pathname으로 판단합니다. 상품 상세(/product/[id])는
 * 홈에서 들어가는 화면이라 '홈' 탭을 켜 둡니다.
 *
 * 알림 탭의 숫자는 useUnreadCount()를 그대로 씁니다. 저장소를 쓸 수 없어
 * available이 false이면 숫자를 그리지 않습니다(탭 자체는 남깁니다).
 */
import Link from 'next/link';
import { useRouter } from 'next/router';
import useUnreadCount from '../hooks/useUnreadCount';
import styles from '../styles/BottomTabBar.module.css';

const TABS = [
  { href: '/', label: '홈', match: (p: string) => p === '/' || p.startsWith('/product'), icon: 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z' },
  { href: '/search-by-image', label: '사진 검색', match: (p: string) => p === '/search-by-image', icon: 'M4 8a2 2 0 0 1 2-2h2l1.5-2h5L16 6h2a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z' },
  { href: '/favorites', label: '찜', match: (p: string) => p === '/favorites', icon: 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z' },
  { href: '/notifications', label: '알림', match: (p: string) => p === '/notifications', icon: 'M6 9a6 6 0 1 1 12 0c0 6 2 7 2 7H4s2-1 2-7zM10 20a2 2 0 0 0 4 0' },
];

export default function BottomTabBar() {
  const { pathname } = useRouter();
  const { count, available } = useUnreadCount();

  return (
    <nav className={styles.bar} aria-label="주요 메뉴">
      {TABS.map((tab) => {
        const active = tab.match(pathname);
        const badge = tab.href === '/notifications' && available && count > 0;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            className={`${styles.tab} ${active ? styles.active : ''}`}
            aria-current={active ? 'page' : undefined}
          >
            <span className={styles.iconWrap}>
              <svg width="24" height="24" viewBox="0 0 24 24" fill={active ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">
                <path d={tab.icon} />
              </svg>
              {badge && <span className={styles.badge}>{count > 99 ? '99+' : count}</span>}
            </span>
            <span className={styles.label}>{tab.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
