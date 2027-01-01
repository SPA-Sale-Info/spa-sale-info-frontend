/**
 * GenderFilter.tsx - 성별 선택
 *
 * 선택 상태는 부모(index.tsx)가 관리합니다. 모양은 종류 필터와 같아 스타일을 함께 씁니다.
 */
import styles from '../styles/FacetFilter.module.css';
import type { Gender } from '../types';

const GENDERS: { code: Gender | 'all'; name: string }[] = [
  { code: 'all', name: '전체' },
  { code: 'WOMAN', name: '여성' },
  { code: 'MAN', name: '남성' },
];

interface GenderFilterProps {
  selectedGender: Gender | 'all';
  onGenderChange: (genderCode: Gender | 'all') => void;
}

export default function GenderFilter({ selectedGender, onGenderChange }: GenderFilterProps) {
  return (
    <div className={styles.group} role="group" aria-labelledby="gender-filter">
      <h2 id="gender-filter" className={styles.title}>성별</h2>
      {GENDERS.map(gender => (
        <button
          key={gender.code}
          type="button"
          className={styles.button}
          aria-pressed={selectedGender === gender.code}
          onClick={() => onGenderChange(gender.code)}
        >
          {gender.name}
        </button>
      ))}
    </div>
  );
}
