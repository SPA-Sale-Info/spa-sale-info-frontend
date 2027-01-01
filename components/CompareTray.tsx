/**
 * CompareTray.tsx - 상품 비교 트레이 & 비교 표 모달
 *
 * ═══════════════════════════════════════════════════════════════
 * 📌 이 파일이 하는 일
 * ═══════════════════════════════════════════════════════════════
 * 1) 비교함에 담긴 상품이 있으면 화면 하단에 고정 트레이(bar)를 보여줍니다.
 *    - 담긴 상품 썸네일 + 개별 제거(✕)
 *    - "전체 비교" 버튼 → 비교 표 모달 열기
 *    - "비우기" 버튼
 * 2) "전체 비교"를 누르면 상품들을 항목별로 나란히 비교하는 표를 모달로 띄웁니다.
 *    - 브랜드 / 할인가 / 원가 / 할인율 / 성별 / 사이즈 / 색상 / 재고 / 외부링크
 *
 * 여러 브랜드 세일을 "비교"하는 서비스의 핵심 가치를 직접 보여주는 기능입니다.
 */

import { useRef } from 'react';
import Image from 'next/image';
import Link from 'next/link';

import styles from '../styles/CompareTray.module.css';
import { Price } from './ProductCard';
import { BRAND_METADATA } from '../types';
import type { Gender, NormalizedProduct } from '../types';

interface CompareTrayProps {
  items: NormalizedProduct[];                       // 비교함 상품들
  onRemove: (productId: string) => void;            // 개별 제거
  onClear: () => void;                              // 전체 비우기
}

const GENDER_LABEL: Record<Gender, string> = { MAN: '남성', WOMAN: '여성', UNISEX: '공용' };

/**
 * 비교 표의 "행(항목)" 정의
 * 각 행은 라벨과 "상품 → 셀 내용" 변환 함수로 구성합니다.
 * 이렇게 데이터 기반으로 표를 만들면 항목 추가/삭제가 쉽습니다.
 * value가 모든 상품에서 비어 있으면 그 행은 그리지 않습니다("-"만 늘어선 줄은 비교에 도움이 안 됩니다).
 */
const ROWS: { label: string; value: (p: NormalizedProduct) => React.ReactNode }[] = [
  { label: '정가', value: p => p.originalPrice ? <s><Price value={p.originalPrice} /></s> : null },
  { label: '성별', value: p => GENDER_LABEL[p.gender] },
  { label: '사이즈', value: p => p.sizes.join(', ') },
  { label: '색상', value: p => p.colors.join(', ') },
  { label: '재고', value: p => p.inStock === undefined ? null : p.inStock ? '재고 있음' : '품절' },
];

export default function CompareTray({ items, onRemove, onClear }: CompareTrayProps) {
  /**
   * 비교 표는 브라우저가 제공하는 <dialog>로 띄웁니다.
   * showModal()로 열면 Tab 키가 표 안에서만 돌고, Esc로 닫히며, 닫은 뒤 "비교하기" 버튼으로 포커스가 돌아옵니다.
   * 직접 만든 창에서는 이 세 가지가 되지 않아 키보드로 쓸 수 없었습니다.
   */
  const dialogRef = useRef<HTMLDialogElement>(null);
  const close = () => dialogRef.current?.close();

  /**
   * 빼기 버튼은 누르는 순간 사라져 포커스가 페이지 맨 앞으로 돌아갑니다.
   * 둘 이상 남으면 "비교하기", 하나 남으면 "비우기" 버튼으로, 비었으면 상품 목록으로 먼저 옮겨 둡니다.
   */
  const compareRef = useRef<HTMLButtonElement>(null);
  const clearRef = useRef<HTMLButtonElement>(null);
  const keepFocus = (left: number) => {
    if (left > 0) (left > 1 ? compareRef : clearRef).current?.focus();
    else document.getElementById('products')?.focus({ preventScroll: true });
  };

  // 담긴 게 없으면 트레이 자체를 렌더하지 않습니다.
  if (items.length === 0) {
    return null;
  }

  return (
    <>
      {/* 화면 아래 떠 있는 비교함 */}
      <section className={styles.tray} aria-label="상품 비교함" data-bottom-bar="compare">
        <ul className={styles.thumbs}>
          {items.map((item) => (
            <li key={item.id} className={styles.thumb}>
              <Image src={item.imageUrl} alt="" width={40} height={52} className={styles.thumbImg} />
              <button
                type="button"
                className={styles.thumbRemove}
                onClick={() => { keepFocus(items.length - 1); onRemove(item.id); }}
                aria-label={`${item.name} 비교함에서 빼기`}
              >
                <svg viewBox="0 0 24 24" width="10" height="10" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" aria-hidden="true">
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            </li>
          ))}
        </ul>
        <button type="button" ref={clearRef} className={styles.clearBtn} onClick={() => { keepFocus(0); onClear(); }}>비우기</button>
        {items.length > 1 ? (
          <button type="button" ref={compareRef} className={styles.compareBtn} onClick={() => dialogRef.current?.showModal()}>
            {items.length}개 비교하기
          </button>
        ) : <p className={styles.hint}>하나 더 담으면 비교할 수 있어요</p>}
      </section>

      {/* 비교 표. 바깥 <dialog>에는 여백이 없어서, 안쪽이 아닌 곳을 누르면 곧 배경을 누른 것입니다. */}
      <dialog
        ref={dialogRef}
        className={styles.modal}
        aria-labelledby="compare-title"
        onClick={(event) => { if (event.target === event.currentTarget) close(); }}
      >
        <div className={styles.modalBody}>
          <div className={styles.modalHeader}>
            <h2 id="compare-title" className={styles.modalTitle}>상품 비교</h2>
            <button type="button" className={styles.modalClose} onClick={close}>닫기</button>
          </div>

          {/* 표: 가로 스크롤 허용(상품이 많아도 안전). 키보드로도 밀 수 있게 포커스를 받습니다. */}
          <div className={styles.tableWrap} tabIndex={0} role="group" aria-label="비교 표">
            <table className={styles.table}>
              <thead>
                <tr>
                  <td className={styles.rowHeader} />
                  {items.map((item) => (
                    <th key={item.id} scope="col" className={styles.productHead}>
                      <Link href={`/product/${item.id}`} className={styles.productHeadLink}>
                        <Image src={item.imageUrl} alt="" width={180} height={240} className={styles.headImg} />
                        <span className={styles.headBrand}>{BRAND_METADATA[item.brand].name}</span>
                        <span className={styles.headName}>{item.name}</span>
                      </Link>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th scope="row" className={styles.rowHeader}>판매가</th>
                  {items.map((item) => (
                    <td key={item.id} className={`${styles.cell} ${styles.priceCell}`}>
                      {item.discountRate > 0 && <span className={styles.discountRate}>{item.discountRate}%</span>}
                      <Price value={item.salePrice} />
                    </td>
                  ))}
                </tr>
                {ROWS.filter(row => items.some(item => row.value(item))).map((row) => (
                  <tr key={row.label}>
                    <th scope="row" className={styles.rowHeader}>{row.label}</th>
                    {items.map((item) => (
                      <td key={item.id} className={styles.cell}>{row.value(item) || '정보 없음'}</td>
                    ))}
                  </tr>
                ))}
                <tr>
                  <th scope="row" className={styles.rowHeader}>구매</th>
                  {items.map((item) => (
                    <td key={item.id} className={styles.cell}>
                      {item.productUrl && item.productUrl !== '#' ? (
                        <a
                          href={item.productUrl}
                          target="_blank"
                          rel="noopener noreferrer nofollow"
                          className={styles.buyLink}
                          aria-label={`공식몰 보기, ${item.name} (새 창)`}
                        >
                          공식몰 보기
                        </a>
                      ) : '정보 없음'}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </dialog>
    </>
  );
}
