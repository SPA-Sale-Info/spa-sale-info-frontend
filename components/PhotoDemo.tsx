/**
 * PhotoDemo.tsx - 사진 검색이 어떻게 되는지 보여 주는 움직이는 예시
 *
 * 옷 한 장이 올라오고(upload) → 훑으며 찾고(search) → 사진이 비켜난 자리에
 * 비슷하고 저렴한 세일 옷이 나타납니다(found). 그다음 사라지고(leave) 다음 옷으로 넘어갑니다.
 * 올린 사진은 브랜드 사진이 아니라 옷의 형태만 그린 그림입니다.
 * 움직임은 모두 Home.module.css에 있고, 여기서는 지금이 어느 단계인지만 정합니다.
 */
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import GarmentShape from './GarmentShape';
import ProductPhoto from './ProductPhoto';
import type { Pair } from '../utils/pairs';
import styles from '../styles/Home.module.css';

const PHASES = ['upload', 'search', 'found', 'leave'] as const;
const DURATION = { upload: 1300, search: 1800, found: 3600, leave: 220 };
const SIZES = '(max-width: 768px) 45vw, 272px';

export default function PhotoDemo({ pairs }: { pairs: Pair[] }) {
  const [tick, setTick] = useState(0);
  const [paused, setPaused] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const phase = PHASES[tick % PHASES.length];

  useEffect(() => {
    // 멈춤을 눌렀거나 기기에서 동작 줄이기를 켰으면 바로 결과로 가서 그대로 둡니다.
    const still = paused || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (phase === 'found' && still) return;
    const timer = setInterval(() => {
      // 결과를 가리키거나 누르려는 동안에는 넘기지 않고 한 번 더 기다립니다.
      if (!stage.current?.querySelector('a:is(:hover, :focus)')) setTick(tick + 1);
    }, still ? 0 : DURATION[phase]);
    return () => clearInterval(timer);
  }, [tick, phase, paused]);

  // 다음 옷을 미리 그려 두어 사진이 늦게 뜨지 않게 합니다.
  const turn = Math.floor(tick / PHASES.length);
  const scenes = [0, 1].slice(0, pairs.length).map(ahead => pairs[(turn + ahead) % pairs.length]);

  return (
    <div ref={stage} className={styles.demo} role="group" aria-label="사진 검색 예시">
      {scenes.map((pair, ahead) => (
        <div key={pair.to.id} className={styles.scene} data-phase={ahead ? 'wait' : phase}>
          <div className={styles.source}>
            <span className={styles.photo}>
              <GarmentShape shape={pair.shape} color={pair.color} className={styles.shape} />
            </span>
            <span className={styles.caption}>{!ahead && phase === 'search' ? '비슷한 옷 찾는 중' : '올린 사진'}</span>
          </div>
          <Link href={`/product/${pair.to.id}`} className={styles.result}>
            <span className={styles.photo}>
              <ProductPhoto src={pair.to.imageUrl} alt={`비슷한 옷, ${pair.to.name}`} className={styles.photoImage} sizes={SIZES} />
            </span>
            <span className={styles.caption}>{pair.to.brand}</span>
            <strong className={styles.price}>{pair.to.price.toLocaleString('ko-KR')}원</strong>
          </Link>
        </div>
      ))}
      {pairs.length > 1 && (
        <button type="button" className={styles.pause} onClick={() => setPaused(value => !value)} aria-label={paused ? '예시 다시 재생' : '예시 멈추기'}>
          <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
            <path d={paused ? 'M4.5 2.8v10.4L13 8z' : 'M4 3h2.8v10H4zM9.2 3H12v10H9.2z'} />
          </svg>
        </button>
      )}
    </div>
  );
}
