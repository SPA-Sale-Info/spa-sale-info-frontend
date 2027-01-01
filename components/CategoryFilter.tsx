/**
 * CategoryFilter.tsx - 옷 종류 선택
 *
 * 선택 상태는 부모(index.tsx)가 관리합니다. 모양은 성별 필터와 같아 스타일을 함께 씁니다.
 */
import styles from '../styles/FacetFilter.module.css';
import type { Category } from '../types';

const CATEGORIES: { code: Category | 'all'; label: string }[] = [
  { code: 'all', label: '전체' },
  { code: 'OUTER', label: '아우터' },
  { code: 'TOP', label: '상의·원피스' },
  { code: 'BOTTOM', label: '하의' },
  { code: 'SHOES', label: '신발' },
  { code: 'ETC', label: '기타' },
];

interface CategoryFilterProps {
  selectedCategory: Category | 'all';
  onCategoryChange: (categoryCode: Category | 'all') => void;
}

export default function CategoryFilter({ selectedCategory, onCategoryChange }: CategoryFilterProps) {
  return (
    <div className={styles.group} role="group" aria-labelledby="category-filter">
      <h2 id="category-filter" className={styles.title}>종류</h2>
      {CATEGORIES.map(category => (
        <button
          key={category.code}
          type="button"
          className={styles.button}
          aria-pressed={selectedCategory === category.code}
          onClick={() => onCategoryChange(category.code)}
        >
          {category.label}
        </button>
      ))}
    </div>
  );
}
