/**
 * PhotoDrop.tsx - 첫 화면의 맨 위. 움직이는 예시와 사진 올리기 버튼
 *
 * 버튼을 눌러 고르기, 끌어다 놓기, 붙여넣기를 모두 받습니다.
 * 고른 사진은 이 탭의 메모리로만 /search-by-image에 넘기고, 검색은 그 화면이 바로 시작합니다.
 */
import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import PhotoDemo from './PhotoDemo';
import { photoHandoff, validateImageFile } from '../utils/imageSearch';
import type { Pair } from '../utils/pairs';
import styles from '../styles/Home.module.css';

export default function PhotoDrop({ pairs }: { pairs: Pair[] }) {
  const router = useRouter();
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState('');

  const send = useCallback((file: File | null | undefined) => {
    if (!file) return;
    const check = validateImageFile(file);
    if (!check.ok) return setError(check.reason);
    photoHandoff.current = file;
    void router.push('/search-by-image');
  }, [router]);

  useEffect(() => {
    const onPaste = (event: ClipboardEvent) =>
      send(Array.from(event.clipboardData?.files ?? []).find(file => file.type.startsWith('image/')));
    document.addEventListener('paste', onPaste);
    return () => document.removeEventListener('paste', onPaste);
  }, [send]);

  return (
    <section
      className={`${styles.hero} ${dragging ? styles.dropActive : ''}`}
      aria-labelledby="hero-title"
      onDragOver={event => { event.preventDefault(); setDragging(true); }}
      onDragLeave={event => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false); }}
      onDrop={event => { event.preventDefault(); setDragging(false); send(event.dataTransfer.files[0]); }}
    >
      <h1 id="hero-title" className={styles.heroTitle}>
        <span>옷 사진을 올리면</span> <span>비슷하고 저렴한 옷을</span> <span>찾아드려요</span>
      </h1>
      {pairs.length > 0 && <PhotoDemo pairs={pairs} />}
      <div className={styles.heroActions}>
        <label className={styles.upload}>
          <input
            type="file"
            accept="image/*"
            aria-describedby="photo-help"
            // 사진을 고르는 동안 추론 서버를 미리 깨워 첫 검색을 기다리는 시간을 줄입니다.
            onClick={() => { fetch('/api/v1/products/search/by-image/warmup').catch(() => undefined); }}
            onChange={event => send(event.target.files?.[0])}
          />
          사진 올리기
        </label>
        {error && <p className={styles.dropError} role="alert">{error}</p>}
        <p id="photo-help" className={styles.dropHelp}>사진은 저장하지 않아요. Google Cloud Vision에는 분리한 옷 사진이나 공개 상품 사진을 보내요.</p>
      </div>
    </section>
  );
}
