/**
 * SiteNav.tsx - 넓은 화면의 상단 메뉴
 *
 * 768px 이하에서는 숨기고 하단 탭바(BottomTabBar)가 같은 일을 맡습니다.
 */
import Link from 'next/link';
import { useRouter } from 'next/router';
import styles from '../styles/SiteNav.module.css';

const LINKS = [
  { href: '/sale', label: '세일' },
  { href: '/search-by-image', label: '사진 검색' },
  { href: '/favorites', label: '찜' },
];

export default function SiteNav() {
  const { pathname } = useRouter();
  return (
    <nav className={styles.nav} aria-label="상단 메뉴">
      {LINKS.map(link => (
        <Link key={link.href} href={link.href} aria-current={pathname === link.href ? 'page' : undefined}>
          {link.label}
        </Link>
      ))}
    </nav>
  );
}
