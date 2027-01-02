/**
 * pages/search-by-image.tsx - 사진으로 비슷한 상품 찾기 (/search-by-image)
 *
 * 명품 옷이나 가방 사진을 올리면, 수집해 둔 SPA 세일 상품 중 생김새가 비슷한 것을 보여줍니다.
 *
 * 흐름:
 * 1) 사진 선택(파일 선택 · 끌어다 놓기 · 붙여넣기)
 * 2) 브라우저에서 긴 변 1024px 이하로 줄입니다(전송량을 줄이고, 원본을 그대로 보내지 않기 위해).
 * 3) 서버가 옷을 분리하고 분리된 이미지로 DB와 공식몰 상품을 찾습니다. 사진은 저장되지 않습니다.
 * 4) 옷을 바꾸면 해당 썸네일과 같은 이미지로 다시 검색합니다.
 *
 * 판단 로직(파일 검사, 응답 → 화면 상태)은 utils/imageSearch.ts에 있고 Node 테스트로 검증합니다.
 * 결과는 "이미지가 비슷한 정도"로 고른 것이라 일치율 같은 수치는 보여주지 않습니다.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import type { ChangeEvent, DragEvent } from 'react';
import Head from 'next/head';
import styles from '../styles/SearchByImage.module.css';
import ProductCard from '../components/ProductCard';
import TopBar from '../components/TopBar';
import NotificationBell from '../components/NotificationBell';
import NotificationToast from '../components/NotificationToast';
import useFavorites from '../hooks/useFavorites';
import type { NormalizedProduct, ShopSearchResult, WebImageSearchResult } from '../types';
import { ApiRequestError } from '../utils/api';
import {
  CATEGORY_FILTERS, GENDER_FILTERS, MAX_IMAGE_EDGE,
  describeSearchFailure, describeSearchOutcome, describeWebFailure, describeWebOutcome,
  purchasableColor, catalogPhotoPath, catalogTarget, samePhoto, matchingPart, purchasable, fitWithin, photoHandoff, safeHttpUrl, shopQuery, validateImageFile,
} from '../utils/imageSearch';
import type { SearchView, WebView } from '../utils/imageSearch';
import { normalizeProduct } from '../utils/productNormalization';
import { splitGarments, type GarmentPart } from '../utils/garmentParts';
import { garmentMask, searchByImage, searchShops, searchWebByImage } from '../utils/userApi';

/** 서버가 받는 최대 크기(5MB)보다 여유 있게 작은 값. 줄이지 못한 원본을 그대로 보낼 때의 상한입니다. */
const MAX_SEND_BYTES = 4 * 1024 * 1024;

type Phase = 'idle' | 'preparing' | 'searching' | 'done';

/**
 * 사진을 긴 변 1024px 이하의 JPEG로 줄입니다.
 * 브라우저가 열 수 없는 형식(일부 브라우저의 HEIC 등)이면 null을 돌려줍니다.
 */
async function shrinkImage(file: Blob): Promise<Blob | null> {
  try {
    const bitmap = await createImageBitmap(file);
    const { width, height } = fitWithin(bitmap.width, bitmap.height, MAX_IMAGE_EDGE);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) {
      bitmap.close();
      return null;
    }
    // 투명 배경(PNG)은 JPEG로 바꾸면 검게 변하므로 흰색을 먼저 깝니다.
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, width, height);
    context.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();
    // 세로 스크린샷 위아래의 검은 여백이 함께 감지될 때만 사진 영역을 남깁니다.
    if (height > width * 1.8) {
      const pixels = context.getImageData(0, 0, width, height);
      const bar = (y: number) => {
        let dark = 0;
        for (let x = 0; x < width; x++) {
          const i = (y * width + x) * 4;
          if (Math.max(pixels.data[i], pixels.data[i + 1], pixels.data[i + 2]) < 32) dark++;
        }
        return dark > width * .70;
      };
      let start = Math.floor(height * .03), end = height - start;
      while (start < height && bar(start)) start++;
      while (end > start && bar(end - 1)) end--;
      if (start > height * .08 && end < height * .92 && end - start > height * .4) {
        canvas.height = end - start;
        context.putImageData(pixels, 0, -start);
      }
    }
    return await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.9));
  } catch {
    return null;
  }
}

export default function SearchByImagePage() {
  const { isFavorite, toggleFavorite, lastError: favoriteNotice, clearError: clearFavoriteNotice } = useFavorites();

  const [phase, setPhase] = useState<Phase>('idle');
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [inputError, setInputError] = useState<string | null>(null);
  const [view, setView] = useState<SearchView | null>(null);
  // 업로드 전에 추론 서버를 깨워 첫 검색의 지연을 줄입니다.
  useEffect(() => {
    fetch('/api/v1/products/search/by-image/warmup').catch(() => undefined);
  }, []);

  // 원본은 이 탭에만 보관해 영역을 바꿔도 JPEG가 반복 압축되지 않게 합니다.
  const [parts, setParts] = useState<GarmentPart[]>([]);
  const [selected, setSelected] = useState<GarmentPart | null>(null);
  const [products, setProducts] = useState<(NormalizedProduct & { catalogImageUrl?: string | null })[]>([]);
  const [categoryIndex, setCategoryIndex] = useState(0);
  const [genderIndex, setGenderIndex] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [kind, setKind] = useState('');
  // 웹에서 찾은 SPA 브랜드 상품. 자동 분리 영역이 변경될 때 갱신합니다.
  const [webView, setWebView] = useState<WebView | null>(null);
  const [webItems, setWebItems] = useState<WebImageSearchResult['items']>([]);
  // 패션 플랫폼(무신사, 지그재그, 에이블리 등) 상품. 찾는 중이면 null입니다.
  const [shopItems, setShopItems] = useState<ShopSearchResult['items'] | null>([]);
  const [comparison, setComparison] = useState('');
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (comparison) dialog.current?.showModal(); }, [comparison]);

  const [webSearching, setWebSearching] = useState(false);
  const webRequestIdRef = useRef(0);

  // 줄인 사진을 보관해, 필터를 바꿀 때 다시 줄이지 않고 그대로 보냅니다.
  const preparedRef = useRef<GarmentPart | null>(null);
  // 늦게 도착한 이전 요청의 응답이 최신 결과를 덮어쓰지 않도록 요청 번호를 셉니다.
  const requestIdRef = useRef(0);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const runSearch = useCallback(async (part: GarmentPart, category: number, gender: number) => {
    const requestId = ++requestIdRef.current;
    setPhase('searching');
    setView(null);
    setShopItems([]);
    try {
      const result = await searchByImage(part.image, {
        garment: CATEGORY_FILTERS[category].garment,
        mainCategory: CATEGORY_FILTERS[category].mainCategory,
        subCategory: CATEGORY_FILTERS[category].subCategory,
        gender: GENDER_FILTERS[gender].gender,
      });
      if (requestId !== requestIdRef.current) {
        return;
      }
      // 원본 상품은 실제로 대응하는 부위의 기본 검색에만 한 번 표시합니다.
      const item = part.catalog;
      const filter = GENDER_FILTERS[gender].gender;
      // 같은 품번의 다른 색상을 구매 가능한 원본으로 보여주지 않습니다.
      if (item?.colorOffer) result.items = result.items.filter(row => row.product.id !== item.product.id);
      if (item && purchasableColor(item) && category === 0 && (!filter || [filter, 'UNISEX'].includes(item.product.gender ?? ''))) {
        result.items = [item, ...result.items.filter(({ product }) => product.id !== item.product.id
          && (product.brandType !== item.product.brandType || product.name !== item.product.name))].slice(0, 12);
      }
      setProducts(result.items.map((item) => ({ ...normalizeProduct(item.product), catalogImageUrl: item.catalogImageUrl })).filter((product) => product.id));
      // 사진에서 읽은 옷 종류가 있으면 "상의"보다 정확한 이름으로 알려 줍니다.
      setKind(result.detectedDetails?.find(detail => ['가디건', '트렌치', '패딩'].includes(detail)) ?? '');
      setView(describeSearchOutcome(result));
      const query = shopQuery(result, CATEGORY_FILTERS[category], filter);
      if (query) {
        setShopItems(null);
        // 이 기능이 없거나 실패해도 위의 검색 결과는 그대로 보여 줍니다.
        void searchShops(query).then(shops => shops.items.filter(shop => safeHttpUrl(shop.pageUrl))).catch(() => [])
          .then(items => { if (requestId === requestIdRef.current) setShopItems(items); });
      }
    } catch (error) {
      if (requestId !== requestIdRef.current) {
        return;
      }
      setProducts([]);
      setView(error instanceof ApiRequestError
        ? describeSearchFailure(error.status, error.message)
        : describeSearchFailure(undefined));
    } finally {
      if (requestId === requestIdRef.current) {
        setPhase('done');
      }
    }
  }, []);

  /** 같은 영역을 유지하는 필터 변경에서는 Google을 다시 호출하지 않습니다. */
  const runWebSearch = useCallback(async (part: GarmentPart) => {
    const requestId = ++webRequestIdRef.current;
    setWebSearching(true);
    setWebView(null);
    setWebItems([]);
    try {
      const result = await searchWebByImage(part.webImage);
      if (requestId !== webRequestIdRef.current) {
        return;
      }
      // 외부에서 온 주소는 http(s)인 것만 링크로 씁니다.
      const color = part.catalog?.colorOffer;
      const code = part.catalog?.product.productCode;
      const items = result.items.filter(purchasable).filter(row => {
        if (!color || typeof code !== 'string' || !code.startsWith('UNIQLO-')) return true;
        // 웹 검증기는 같은 품번의 첫 재고 색상을 반환할 수 있습니다.
        return !row.pageUrl.includes('/products/' + code.slice(7) + '/')
          || (color.status === 'AVAILABLE' && row.pageUrl === color.pageUrl);
      });
      setWebItems(items);
      setWebView(describeWebOutcome({ ...result, items }));
    } catch (error) {
      if (requestId !== webRequestIdRef.current) {
        return;
      }
      setWebView(describeWebFailure(error instanceof ApiRequestError ? error.status : undefined));
    } finally {
      if (requestId === webRequestIdRef.current) {
        setWebSearching(false);
      }
    }
  }, []);

  // 대상을 바꿀 때 이전 결과를 지우고 같은 옷의 분류 변경에는 웹 요청을 재사용합니다.
  const searchPart = useCallback((part: GarmentPart, category: number) => {
    setCategoryIndex(category);
    setSelected(part);
    setComparison('');
    setProducts([]);
    void runSearch(part, category, genderIndex);
    if (preparedRef.current !== part) {
      preparedRef.current = part;
      void runWebSearch(part);
    }
  }, [runSearch, runWebSearch, genderIndex]);

  const handleFile = useCallback(async (file: File | Blob | null | undefined) => {
    if (!file) {
      return;
    }
    const check = validateImageFile(file);
    if (!check.ok) {
      setInputError(check.reason);
      return;
    }
    setInputError(null);
    // 이전 사진의 검색·축소가 늦게 끝나도 새 사진에 섞이지 않게 합니다.
    const selection = ++requestIdRef.current;
    ++webRequestIdRef.current;
    preparedRef.current = null;
    setWebSearching(false);
    setWebView(null);
    setPhase('preparing');
    setView(null);
    setShopItems([]);
    setProducts([]);

    const preferred = selected ? 0 : categoryIndex;
    setParts([]);
    setSelected(null);
    setCategoryIndex(0);
    setPreviewUrl(URL.createObjectURL(file));
    setComparison('');
    const shrunk = await shrinkImage(file);
    if (selection !== requestIdRef.current) return;
    const source = shrunk ?? (file.size <= MAX_SEND_BYTES ? file : null);
    if (shrunk) setPreviewUrl(URL.createObjectURL(shrunk));
    // 영역 감지와 독립적으로 업로드당 한 번만 대조합니다.
    const lookup = shrunk ? findCatalogPhoto(shrunk).catch(() => undefined) : undefined;
    let detected: GarmentPart[] = [];
    let maskError = '';
    try {
      const mask = source && await garmentMask(source);
      detected = source && mask ? await splitGarments(source, mask) : [];
    } catch (error) {
      if (selection !== requestIdRef.current) return;
      // 분리 장애여도 독립적으로 대조한 상품 사진이 있으면 해당 정보는 유지합니다.
      maskError = error instanceof ApiRequestError && error.status === 429
        ? '요청이 많아요. 잠시 후 다시 시도해 주세요.' : '옷을 분리하지 못했어요. 잠시 후 다시 시도해 주세요.';
    }
    if (selection !== requestIdRef.current) return;
    const matchPhoto = await lookup;
    if (selection !== requestIdRef.current) return;
    if (matchPhoto) {
      const { item, photo } = matchPhoto;
      const target = catalogTarget(detected, item.product);
      if (target) {
        // 단독 상품은 분리 과정에서 지퍼나 단추가 사라질 수 있어 픽셀 대조된 사진을 사용합니다.
        if (detected.length === 1) target.image = photo;
        target.catalog = item;
        target.webImage = photo;
      } else {
        // 분리가 누락된 경우 잘못된 부위에 붙이지 않고 공개 상품 사진을 별도로 제공합니다.
        detected.unshift({ id: 0, name: '상품 사진', catalog: item, image: photo, webImage: photo,
          thumb: item.catalogImageUrl!, detail: '', mask: '', frame: { left: '', top: '', width: '', height: '' } });
      }
    }
    if (!detected.length) {
      setPhase('idle');
      setInputError(maskError || '옷을 찾지 못했어요. 옷이 잘 보이는 사진으로 다시 시도해 주세요.');
      return;
    }
    setParts(detected);
    const match = matchingPart(detected, CATEGORY_FILTERS[preferred]);
    const first = match ?? detected.find(part => part.catalog) ?? detected[0];
    searchPart(first, match ? preferred : !first.catalog && first.id === 18
      ? CATEGORY_FILTERS.findIndex(filter => filter.label === '아우터') : 0);
  }, [searchPart, categoryIndex, selected]);

  // 첫 화면에서 올린 사진이 있으면 이어받아 바로 찾습니다. 꺼낸 뒤 비워 뒤로 갔다 와도 다시 찾지 않습니다.
  useEffect(() => {
    const file = photoHandoff.current;
    photoHandoff.current = null;
    void handleFile(file);
  }, [handleFile]);

  // 붙여넣기(Ctrl/⌘+V)로 클립보드의 이미지를 받습니다.
  useEffect(() => {
    const onPaste = (event: ClipboardEvent) => {
      const item = Array.from(event.clipboardData?.items ?? []).find((entry) => entry.type.startsWith('image/'));
      const file = item?.getAsFile();
      if (file) {
        event.preventDefault();
        void handleFile(file);
      }
    };
    document.addEventListener('paste', onPaste);
    return () => document.removeEventListener('paste', onPaste);
  }, [handleFile]);

  // 페이지를 떠날 때 미리보기 주소를 해제합니다.
  useEffect(() => () => {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
  }, [previewUrl]);

  const handleInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    void handleFile(event.target.files?.[0]);
    event.target.value = ''; // 같은 파일을 다시 골라도 change 이벤트가 나도록 비웁니다.
  };

  const handleDrop = (event: DragEvent<HTMLLabelElement>) => {
    event.preventDefault();
    setDragging(false);
    void handleFile(event.dataTransfer.files?.[0]);
  };

  const selectCategory = (index: number) => {
    const target = matchingPart(parts, CATEGORY_FILTERS[index]) ?? selected;
    if (target) searchPart(target, index);
    else setCategoryIndex(index);
  };

  const choosePart = (part: GarmentPart) => {
    if (part === selected) return;
    // 단독 상의에는 아우터도 포함됩니다. 직접 누른 필터만 세부 분류를 제한합니다.
    if (part.catalog || part.id === 4) return searchPart(part, 0);
    const label = part.id === 18 ? '아우터' : part.id === 19 ? '상의' : part.name;
    searchPart(part, Math.max(0, CATEGORY_FILTERS.findIndex(f => f.label === label)));
  };

  const selectGender = (index: number) => {
    setGenderIndex(index);
    if (preparedRef.current) {
      void runSearch(preparedRef.current, categoryIndex, index);
    }
  };

  // 판매처를 찾았을 때만 제목 있는 칸을 만들고, 없으면 한 줄로만 알립니다.
  const showGoogle = webSearching || (webView?.kind === 'results' && webItems.length > 0);
  const busy = phase === 'preparing' || phase === 'searching';

  return (
    <>
      <Head>
        <link rel="canonical" href="https://spa-sale-info.com/search-by-image" />
        <title>사진으로 비슷한 상품 찾기 | DUPE</title>
        <meta
          name="description"
          content="옷이나 가방 사진을 올리면 H&M, ZARA, UNIQLO, MUJI 등 SPA 브랜드 상품 중 비슷하게 생긴 상품을 세일 상품까지 함께 찾아 드려요."
        />
      </Head>

      <div className={styles.container}>
        <TopBar title="사진으로 찾기">
          <NotificationBell />
        </TopBar>

        <main className={styles.main}>
          <div className={styles.pageHead}>
            <h2 className={styles.title}>어떤 옷을 찾고 있나요?</h2>
            <p className={styles.lead}>
              사진에서 옷을 자동으로 분리해 SPA 브랜드의 세일·정가 상품과 국내 쇼핑몰에서 살 수 있는 옷을 찾아요.
            </p>
          </div>

          <div className={styles.uploadRow}>
            <label
              className={`${styles.dropzone} ${previewUrl ? styles.hasPhoto : ''} ${dragging ? styles.dropzoneActive : ''}`}
              onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
              onDragLeave={() => setDragging(false)}
              onDrop={handleDrop}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className={styles.fileInput}
                onChange={handleInputChange}
                aria-describedby="upload-help"
              />
              {previewUrl ? (
                <span className={styles.photo}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- 업로드한 로컬 사진 */}
                  <img src={previewUrl} alt="업로드한 원본 사진" className={styles.preview} />
                  {selected && selected.id !== 0 && <>
                    <span className={styles.spotlight} aria-hidden="true"
                      style={{ backgroundImage: `url("${previewUrl}")`, maskImage: `url("${selected.mask}")` }} />
                    <span className={styles.focus} style={selected.frame} aria-hidden="true" />
                  </>}
                  <span className={styles.photoStatus} role="status">
                    {phase === 'preparing' ? '옷을 찾는 중' : selected
                      ? selected.name + (busy ? ' 검색 중' : ' 선택됨') : '다른 사진 선택'}
                  </span>
                </span>
              ) : (
                <span className={styles.dropzoneText}>
                  {/* 가운데 둥근 아이콘 — 업로드 영역임을 한눈에 보이게 합니다. */}
                  <span className={styles.dropzoneIcon} aria-hidden="true">
                    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                      <rect x="3" y="5" width="18" height="15" rx="3" />
                      <circle cx="12" cy="12.5" r="3.5" />
                      <path d="M8 5l1.5-2h5L16 5" strokeLinejoin="round" />
                    </svg>
                  </span>
                  <strong>사진을 끌어다 놓거나 눌러서 골라 주세요</strong>
                  <span>복사한 사진을 붙여넣어도 돼요</span>
                </span>
              )}
            </label>

            <div className={styles.uploadSide}>
              {selected && (
                <div className={styles.picker}>
                  <h2>사진 속 옷 <span>{parts.length}</span></h2>
                  <p className={styles.note}>{parts.length > 1
                    ? '찾고 싶은 옷을 누르면 해당 옷으로 다시 검색해요.'
                    : selected.catalog ? '검색할 상품 사진이에요.' : '밝은 영역의 옷으로 비슷한 상품을 찾아요.'}</p>
                  <div className={styles.parts} role="group" aria-label="사진 속 옷 선택">
                    {parts.map(part => (
                      <button type="button" key={part.id} aria-pressed={part === selected}
                        onClick={() => choosePart(part)}>
                        {/* eslint-disable-next-line @next/next/no-img-element -- 기기에서 만든 썸네일 */}
                        <img src={part.thumb} alt="" />
                        <span>{part.name}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <p id="upload-help" className={styles.note}>
                사진은 저장하지 않아요. Google Cloud Vision에는 분리한 옷 사진이나 공개 상품 사진을 보내요.
              </p>
              {previewUrl && (
                <button type="button" className={styles.ghostButton} onClick={() => fileInputRef.current?.click()}>
                  다른 사진 선택
                </button>
              )}
              {inputError && <p className={styles.error} role="alert">{inputError}</p>}
            </div>
          </div>

          <div className={styles.filters}>
            <div className={styles.filterGroup} role="group" aria-label="분류">
              {CATEGORY_FILTERS.map((filter, index) => (
                <button
                  key={filter.label}
                  type="button"
                  className={`${styles.chip} ${index === categoryIndex ? styles.chipOn : ''}`}
                  disabled={phase === 'preparing'}
                  aria-pressed={index === categoryIndex}
                  onClick={() => selectCategory(index)}
                >
                  {filter.label}
                </button>
              ))}
            </div>
            <div className={styles.filterGroup} role="group" aria-label="성별">
              {GENDER_FILTERS.map((filter, index) => (
                <button
                  key={filter.label}
                  type="button"
                  className={`${styles.chip} ${index === genderIndex ? styles.chipOn : ''}`}
                  disabled={phase === 'preparing'}
                  aria-pressed={index === genderIndex}
                  onClick={() => selectGender(index)}
                >
                  {filter.label}
                </button>
              ))}
            </div>
          </div>

          {selected?.catalog?.colorOffer && (
            <aside className={styles.colorMatch} role="status">
              {/* eslint-disable-next-line @next/next/no-img-element -- 픽셀을 대조한 공개 상품 사진 */}
              <img src={catalogPhotoPath(selected.catalog.catalogImageUrl)} alt="" width="60" height="80" />
              <div>
                <span>{selected.catalog.product.brandName}</span>
                <strong>{selected.catalog.product.name} · {selected.catalog.colorOffer.colorName}</strong>
                <span>{selected.catalog.colorOffer.status === 'SOLD_OUT'
                  ? '이 색상은 온라인 전 사이즈 품절이에요.'
                  : purchasableColor(selected.catalog) ? '이 색상은 온라인 재고가 있어요.' : '이 색상의 재고를 확인하지 못했어요.'}</span>
              </div>
            </aside>
          )}
          {webView?.kind === 'results' && webItems.length > 0 && (
            <a className={styles.googleLink} href="#google-results">Google 이미지 결과 보기 ↓</a>
          )}
          <section className={styles.results} aria-live="polite" aria-busy={busy}>
            {busy && (
              <div className={styles.progress}>
                {/* 단계 표시 — 1) 옷 분리 2) 상품 찾기. 지금 단계는 검정, 끝난 단계는 체크 */}
                <ol className={styles.steps}>
                  <li className={phase === 'preparing' ? styles.stepNow : styles.stepDone}>옷 분리</li>
                  <li className={phase === 'searching' ? styles.stepNow : ''}>상품 찾기</li>
                </ol>
                <p className={styles.progressText} role="status">
                  {phase === 'preparing' ? '사진에서 옷을 분리하고 있어요…' : '비슷한 상품을 찾고 있어요…'}
                </p>
                <div className={styles.grid} aria-hidden="true">
                  {Array.from({ length: 4 }, (_, index) => (
                    <div key={index} className={styles.skeletonCard}>
                      <span className={styles.skeletonImage} />
                      <span className={styles.skeletonLine} />
                      <span className={`${styles.skeletonLine} ${styles.skeletonShort}`} />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {phase === 'done' && view?.kind === 'results' && (
              <>
                <h2 className={styles.resultsTitle}>
                  {selected && (kind || selected.name) + ' · '}지금 구매 가능한 SPA 상품 <span className={styles.resultsCount}>{products.length}</span>
                </h2>
                <div className={styles.grid}>
                  {products.map((product) => {
                    // 같은 상품 사진으로 공식몰 판매가가 확인되면 수집 시점 가격보다 우선합니다.
                    const price = product.catalogImageUrl
                      ? webItems.find(item => item.imageUrl === product.catalogImageUrl)?.priceKrw : undefined;
                    return (
                      <div key={product.id}>
                        <ProductCard
                          product={product}
                          brand={product.brand}
                          name={product.name}
                          salePrice={price ?? product.salePrice}
                          originalPrice={price && price !== product.salePrice ? undefined : product.originalPrice}
                          discountRate={price && price !== product.salePrice ? undefined : product.discountRate}
                          imageUrl={product.imageUrl}
                          isFavorite={isFavorite(product.id)}
                          onFavoriteToggle={toggleFavorite}
                        />
                      </div>
                    );
                  })}
                </div>
              </>
            )}

            {phase === 'done' && view && view.kind !== 'results' && (
              <div className={styles.state}>
                <p>{view.message}</p>
                {view.kind === 'unavailable' && view.retryable && (
                  <button
                    type="button"
                    className={styles.ghostButton}
                    onClick={() => preparedRef.current && runSearch(preparedRef.current, categoryIndex, genderIndex)}
                  >
                    다시 시도
                  </button>
                )}
              </div>
            )}
          </section>
          {phase === 'done' && !!shopItems?.length && (
            <section className={styles.webSection} aria-labelledby="shop-results">
              <h2 id="shop-results" className={styles.resultsTitle}>패션 플랫폼에서 찾은 비슷한 옷</h2>
              <p className={styles.webNote}>가격과 재고는 쇼핑몰에서 확인해 주세요.</p>
              <ul className={styles.webList}>
                {shopItems.map((item) => {
                  const thumbnail = safeHttpUrl(item.imageUrl);
                  return (
                    <li key={item.pageUrl}>
                      <a href={item.pageUrl} target="_blank" rel="noopener noreferrer" className={styles.webCard}>
                        <span className={`${styles.webThumb} ${styles.shopThumb}`}>
                          {/* 사진이 없거나 열리지 않으면 쇼핑몰 이름이 보입니다. */}
                          <span aria-hidden="true">{item.storeName}</span>
                          {thumbnail && (
                            // eslint-disable-next-line @next/next/no-img-element -- 임의의 외부 호스트라 next/image를 쓸 수 없음
                            <img
                              src={thumbnail}
                              alt=""
                              loading="lazy"
                              referrerPolicy="no-referrer"
                              onError={(event) => { event.currentTarget.style.display = 'none'; }}
                            />
                          )}
                        </span>
                        <span className={styles.webBrand}>{item.storeName}</span>
                        <span className={styles.webTitle}>{item.title}</span>
                      </a>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
          {/* 공식몰이 재고와 판매가를 제공하는 상품에만 연결합니다. */}
          {showGoogle && (
            <section id="google-results" className={styles.webSection} aria-live="polite" aria-busy={webSearching}>
              <h2 className={styles.resultsTitle}>
                Google 이미지로 찾은 판매 상품
              </h2>
              {webSearching && <p className={styles.webNote}>판매가와 재고를 확인하고 있어요…</p>}
              {webView?.kind === 'results' && webItems.length > 0 && (
                <>
                  <p className={styles.webNote}>정가와 할인가를 모두 포함해요. 검색 후 가격과 재고가 달라질 수 있어요.</p>
                  <ul className={styles.webList}>
                    {webItems.map((item) => {
                      const thumbnail = safeHttpUrl(item.imageUrl);
                      return (
                        <li key={item.pageUrl}>
                          <a
                            href={item.pageUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={styles.webCard}
                          >
                            <span className={styles.webThumb}>
                              {thumbnail && (
                                // eslint-disable-next-line @next/next/no-img-element -- 임의의 외부 호스트라 next/image를 쓸 수 없음
                                <img
                                  src={thumbnail}
                                  alt=""
                                  loading="lazy"
                                  referrerPolicy="no-referrer"
                                  onError={(event) => { event.currentTarget.style.display = 'none'; }}
                                />
                              )}
                            </span>
                            <span className={styles.webBrand}>{item.brandName}</span>
                            <span className={styles.webTitle}>{item.title}</span>
                            <span className={styles.webLink}>{item.priceKrw?.toLocaleString('ko-KR')}원 · 구매하러 가기 ↗</span>
                          </a>
                          {thumbnail && <button className={styles.ghostButton} type="button"
                            onClick={() => setComparison(thumbnail)}>사진 비교</button>}
                        </li>
                      );
                    })}
                  </ul>
                </>
              )}
            </section>
          )}
          {phase === 'done' && !webSearching && shopItems?.length === 0 && webView?.kind === 'note' && <p className={`${styles.webNote} ${styles.webEmpty}`} role="status">{webView.message}</p>}
          <dialog className={styles.comparison} ref={dialog} onClose={() => setComparison('')} aria-label="사진 비교">
            {comparison && (
              <>
                <div>
                  {/* eslint-disable-next-line @next/next/no-img-element -- 검색에 사용한 로컬 이미지 */}
                  <img src={selected?.detail} alt="검색한 사진" />
                  {/* eslint-disable-next-line @next/next/no-img-element -- Google 유사 이미지 */}
                  <img src={comparison} referrerPolicy="no-referrer" alt="Google에서 찾은 비슷한 옷" />
                </div>

                <button className={styles.ghostButton} type="button" onClick={() => dialog.current?.close()}>닫기</button>
              </>
            )}
          </dialog>
        </main>
      </div>

      <NotificationToast message={favoriteNotice ?? ''} isVisible={Boolean(favoriteNotice)} onClose={clearFavoriteNotice} />
    </>
  );
}

/** 업로드와 공개 상품 사진을 브라우저 안에서 대조합니다. 픽셀은 저장하지 않습니다. */
async function photoPixels(photo: Blob) {
  const bitmap = await createImageBitmap(photo);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  // 한 번에 축소할 때 얇은 선이 사라져 원본 해상도에 따라 결과가 달라지는 것을 막습니다.
  ctx.drawImage(bitmap, 0, 0, 512, 512);
  bitmap.close();
  for (let edge = 256; edge >= 32; edge /= 2) {
    ctx.drawImage(canvas, 0, 0, edge * 2, edge * 2, 0, 0, edge, edge);
  }
  return ctx.getImageData(0, 0, 32, 32).data;
}

async function findCatalogPhoto(source: Blob) {
  const result = await searchByImage(source, { catalogOnly: true });
  if (result.strategy !== 'CATALOG_CANDIDATES' || !result.items.length) return;
  const original = await photoPixels(source);
  const checked = await Promise.allSettled(result.items.map(async item => {
    const path = catalogPhotoPath(item.catalogImageUrl);
    if (!path) return undefined;
    const response = await fetch(path, { signal: AbortSignal.timeout(5000) });
    if (!response.ok || !response.headers.get('content-type')?.startsWith('image/')) return undefined;
    const photo = await response.blob();
    if (!photo.size || photo.size >= MAX_SEND_BYTES) return undefined;
    return samePhoto(original, await photoPixels(photo)) ? { item, photo } : undefined;
  }));
  // 서로 다른 품번이 같은 사진을 쓰면 어느 하나를 임의로 고르지 않습니다.
  const matches = checked.flatMap(row => row.status === 'fulfilled' && row.value ? [row.value] : []);
  if (matches.length !== 1) return undefined;
  const hit = matches[0];
  const { item } = hit;
  const offer = item.colorOffer;
  if (offer && purchasableColor(item)) {
    // 상품 카드의 사진·가격·링크가 모두 확인된 색상에 대응하도록 갱신합니다.
    item.product = { ...item.product, imageUrls: [item.catalogImageUrl], colors: [offer.colorName],
      productUrl: offer.pageUrl, currentPrice: offer.priceKrw, originalPrice: null, discountRate: 0 };
  }
  return hit;
}
