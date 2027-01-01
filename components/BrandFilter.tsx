/**
 * BrandFilter.tsx - 브랜드 세일 현황판
 *
 * 브랜드를 고르는 필터이면서, 지금 어느 브랜드가 세일 중인지 알려 주는 목록입니다.
 * - 세일 중: 상품 수와 최대 할인율
 * - 세일 종료: 이름을 흐리게 하고 "할인 종료"를 항상 표시.
 *   마우스를 올리거나 키보드로 이동하면 "현재 할인 중이지 않습니다"와 확인 날짜가 나옵니다.
 * - 터치 기기: 누르면 상품 목록 자리에 같은 문장이 나옵니다(pages/index.tsx의 빈 상태).
 *
 * 상태는 부모(index.tsx)가 관리하고 props로 받습니다.
 */
import { useEffect, useRef, useState } from 'react';
import styles from '../styles/BrandFilter.module.css';
import { ACTIVE_BRAND_CODES, BRAND_METADATA, PLANNED_BRAND_CODES, type Brand } from '../types';
import type { BrandSale } from '../utils/api';
import { checkedLabel, describeBrandSale } from '../utils/brandSale';

interface BrandFilterProps {
  sales: BrandSale[];
  total: number;
  selectedBrand: Brand | 'all';
  onBrandChange: (brandCode: Brand | 'all') => void;
}

export default function BrandFilter({ sales, total, selectedBrand, onBrandChange }: BrandFilterProps) {
  // 현황을 받지 못했을 때도 브랜드를 고를 수 있도록 지원 브랜드 목록으로 대신합니다.
  const rows: BrandSale[] = sales.length ? sales : ACTIVE_BRAND_CODES.map(brandType => ({ brandType }));

  // 서버에 수집 기록이 없는 브랜드는 세일 여부를 모릅니다. "세일 없음"이라고 쓰지 않습니다.
  const notCollected = sales.length
    ? [...ACTIVE_BRAND_CODES, ...PLANNED_BRAND_CODES].filter(code => !sales.some(row => row.brandType === code))
    : [...PLANNED_BRAND_CODES];

  // 모바일 가로 목록에서 고른 브랜드가 화면 밖에 있으면 보이는 곳으로 옮깁니다. 세로 위치는 건드리지 않습니다.
  const listRef = useRef<HTMLUListElement>(null);
  useEffect(() => {
    const list = listRef.current;
    const item = list?.querySelector('[aria-pressed="true"]')?.parentElement;
    if (list && item) list.scrollTo({ left: item.offsetLeft - list.clientWidth / 2 + item.offsetWidth / 2 });
  }, [selectedBrand]);

  /**
   * 세일이 끝났거나 확인하지 못한 브랜드의 안내 상자
   *
   * 마우스를 올리거나 키보드로 옮겨 가면 이름 오른쪽에 뜹니다. 아래에 띄우면 다음 브랜드를 가립니다.
   * 목록이 세로 스크롤 영역 안에 있어 밖으로 나가면 잘리므로, 화면 기준 좌표(position: fixed)로 그립니다.
   */
  const [note, setNote] = useState<{ brand: Brand; item: HTMLElement; top: number; left: number } | null>(null);
  const openNote = (brand: Brand, item: HTMLElement) => {
    const { top, right } = item.getBoundingClientRect();
    setNote({ brand, item, top, left: right });
  };

  // 화면 기준 좌표라 스크롤하면 항목과 떨어집니다. 스크롤하거나 Esc를 누르면 닫습니다.
  // 키보드로 옮겨 와 있으면 닫지 않고 따라갑니다. Tab을 누르면 브라우저가 항목이 보이게 스크롤하기 때문입니다.
  // 세 번째 값 true(capture)가 있어야 목록 안쪽만 스크롤할 때도 알 수 있습니다.
  useEffect(() => {
    if (!note) return undefined;
    const dismiss = (event: Event) => {
      if (event.type === 'scroll' && note.item.querySelector(':focus-visible')) openNote(note.brand, note.item);
      else if (!(event instanceof KeyboardEvent) || event.key === 'Escape') setNote(null);
    };
    window.addEventListener('scroll', dismiss, true);
    window.addEventListener('keydown', dismiss);
    return () => {
      window.removeEventListener('scroll', dismiss, true);
      window.removeEventListener('keydown', dismiss);
    };
  }, [note]);

  return (
    <section className={styles.board} aria-labelledby="brand-board">
      <h2 id="brand-board" className={styles.title}>브랜드</h2>
      <ul className={styles.list} ref={listRef}>
        <li className={styles.item}>
          <button
            type="button"
            className={styles.button}
            aria-pressed={selectedBrand === 'all'}
            onClick={() => onBrandChange('all')}
          >
            <span className={styles.name}>전체</span>
            <span className={styles.count}>{total.toLocaleString('ko-KR')}</span>
          </button>
        </li>
        {rows.map((row) => {
          const view = describeBrandSale(row);
          const noteId = `brand-note-${row.brandType}`;
          const checked = checkedLabel(row);
          return (
            <li
              key={row.brandType}
              className={styles.item}
              onMouseEnter={view.message ? event => openNote(row.brandType, event.currentTarget) : undefined}
              onMouseLeave={() => setNote(null)}
              onFocus={view.message ? event => openNote(row.brandType, event.currentTarget) : undefined}
              onBlur={() => setNote(null)}
            >
              <button
                type="button"
                className={`${styles.button} ${view.state === 'sale' ? '' : styles.inactive}`}
                aria-pressed={selectedBrand === row.brandType}
                aria-describedby={view.message ? noteId : undefined}
                onClick={() => onBrandChange(row.brandType)}
              >
                <span className={styles.name}>{BRAND_METADATA[row.brandType].name}</span>
                {view.label && <span className={styles.label}>{view.label}</span>}
                {view.state === 'sale' && !!row.maxDiscount && (
                  <span className={styles.discount}>최대 <b>{row.maxDiscount}%</b></span>
                )}
                {view.state === 'sale' && row.saleCount != null && (
                  <span className={styles.count}>{row.saleCount.toLocaleString('ko-KR')}</span>
                )}
              </button>
              {view.message && (
                <span
                  id={noteId}
                  role="tooltip"
                  className={styles.note}
                  style={note?.brand === row.brandType ? { top: note.top, left: note.left, visibility: 'visible' } : undefined}
                >
                  {view.message}
                  {checked && <small>{checked}</small>}
                </span>
              )}
            </li>
          );
        })}
      </ul>
      {notCollected.length > 0 && (
        <p className={styles.planned}>
          수집 준비 중: {notCollected.map(code => BRAND_METADATA[code].name).join(', ')}
        </p>
      )}
    </section>
  );
}
