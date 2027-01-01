// 사진 검색의 파일 검사, 축소 크기 계산, 응답 → 화면 상태 변환을 검증합니다.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  shoppingQuery, shoppingLinks, catalogPhotoPath, validateImageFile, fitWithin, describeDetection, describeSearchOutcome, describeSearchFailure, CATEGORY_FILTERS, MAX_UPLOAD_BYTES,
} from '../utils/imageSearch.ts';

test('이미지 파일만, 15MB 이하만 받는다', () => {
  assert.deepEqual(validateImageFile({ type: 'image/jpeg', size: 1000 }), { ok: true });
  assert.deepEqual(validateImageFile({ type: 'image/png', size: MAX_UPLOAD_BYTES }), { ok: true });
  assert.deepEqual(validateImageFile({ type: 'application/pdf', size: 1000 }),
    { ok: false, reason: '이미지 파일만 올릴 수 있어요.' });
  assert.deepEqual(validateImageFile({ type: '', size: 1000 }),
    { ok: false, reason: '이미지 파일만 올릴 수 있어요.' });
  assert.deepEqual(validateImageFile({ type: 'image/jpeg', size: MAX_UPLOAD_BYTES + 1 }),
    { ok: false, reason: '사진이 너무 커요. 15MB 이하의 사진을 올려 주세요.' });
  assert.deepEqual(validateImageFile({ type: 'image/jpeg', size: 0 }),
    { ok: false, reason: '빈 파일이에요. 다른 사진을 골라 주세요.' });
});

test('긴 변이 1024를 넘으면 비율을 지켜 줄이고, 작은 사진은 키우지 않는다', () => {
  assert.deepEqual(fitWithin(4000, 3000, 1024), { width: 1024, height: 768 });
  assert.deepEqual(fitWithin(3000, 4000, 1024), { width: 768, height: 1024 });
  assert.deepEqual(fitWithin(800, 600, 1024), { width: 800, height: 600 });
  assert.deepEqual(fitWithin(5000, 10, 1024), { width: 1024, height: 2 });
  assert.deepEqual(fitWithin(1, 9000, 1024), { width: 1, height: 1024 });
});

test('결과가 있으면 목록 상태', () => {
  const items = [{ product: { id: 'a' }, score: 0.8 }];
  assert.deepEqual(describeSearchOutcome({ strategy: 'IMAGE', modelVersion: 'm', items, unavailableReason: null }),
    { kind: 'results' });
});

test('사용 불가 사유별 안내', () => {
  const base = { strategy: 'IMAGE', modelVersion: null, items: [] };
  assert.deepEqual(describeSearchOutcome({ ...base, unavailableReason: 'DISABLED' }),
    { kind: 'unavailable', message: '지금은 사진 검색을 쓸 수 없어요.', retryable: false });
  assert.deepEqual(describeSearchOutcome({ ...base, unavailableReason: 'SEARCH_ERROR' }),
    { kind: 'unavailable', message: '검색하지 못했어요. 잠시 후 다시 시도해 주세요.', retryable: true });
  assert.deepEqual(describeSearchOutcome({ ...base, unavailableReason: 'NO_MATCH' }),
    { kind: 'empty', message: '비슷한 상품을 찾지 못했어요. 다른 사진이나 필터로 다시 찾아보세요.' });
  // 사유 없이 비어 있거나 모르는 사유는 결과 없음으로 다룬다
  assert.equal(describeSearchOutcome({ ...base, unavailableReason: null }).kind, 'empty');
  assert.equal(describeSearchOutcome({ ...base, unavailableReason: 'SOMETHING_NEW' }).kind, 'empty');
});

test('요청 실패의 상태 코드별 안내', () => {
  assert.deepEqual(describeSearchFailure(429),
    { kind: 'unavailable', message: '요청이 많아요. 잠시 후 다시 시도해 주세요.', retryable: true });
  assert.deepEqual(describeSearchFailure(400, '이미지를 읽을 수 없습니다. 다른 사진으로 시도해 주세요.'),
    { kind: 'unavailable', message: '이미지를 읽을 수 없습니다. 다른 사진으로 시도해 주세요.', retryable: false });
  assert.deepEqual(describeSearchFailure(413),
    { kind: 'unavailable', message: '사진이 너무 커요. 다른 사진으로 시도해 주세요.', retryable: false });
  for (const status of [500, 502, 403, undefined]) {
    assert.deepEqual(describeSearchFailure(status),
      { kind: 'unavailable', message: '검색하지 못했어요. 잠시 후 다시 시도해 주세요.', retryable: true });
  }
});

test('분류 필터는 "전체"로 시작하고 가방·신발은 세부 분류로 찾는다', () => {
  assert.deepEqual(CATEGORY_FILTERS[0], { label: '전체' });
  assert.deepEqual(CATEGORY_FILTERS.find((f) => f.label === '가방'), { label: '가방', subCategory: 'BAG' });
  assert.deepEqual(CATEGORY_FILTERS.find((f) => f.label === '신발'), { label: '신발', subCategory: 'SHOES' });
  assert.deepEqual(CATEGORY_FILTERS.find((f) => f.label === '아우터'), { label: '아우터', mainCategory: 'OUTER' });
  // 어떤 문구에도 근거 없는 일치율 표현을 쓰지 않는다
  const all = JSON.stringify([describeSearchFailure(500), CATEGORY_FILTERS]);
  assert.ok(!/일치|%/.test(all));
});

// ── 웹에서 찾은 SPA 브랜드 상품 ───────────────────────────────────────────────
import { matchingPart, garmentRegion, purchasable, describeWebOutcome, describeWebFailure, safeHttpUrl } from '../utils/imageSearch.ts';

test('웹 결과가 있으면 목록, 기능이 꺼져 있으면 영역을 숨긴다', () => {
  const item = { brandType: 'ZARA', brandName: 'ZARA', title: '백', pageUrl: 'https://www.zara.com/a', imageUrl: null };
  assert.deepEqual(describeWebOutcome({ items: [{ ...item, priceKrw: 99000, imageUrl: 'https://static.zara.net/a.jpg', pageUrl: 'https://www.zara.com/kr/ko/coat-p123.html' }], unavailableReason: null }), { kind: 'results' });
  assert.deepEqual(describeWebOutcome({ items: [], unavailableReason: 'DISABLED' }), { kind: 'hidden' });
});

test('웹 결과가 없을 때의 사유별 안내', () => {
  assert.deepEqual(describeWebOutcome({ items: [], unavailableReason: 'NO_MATCH' }),
    { kind: 'note', message: 'Google 이미지 결과에서 국내 판매가와 재고를 확인한 상품이 없어요.' });
  assert.deepEqual(describeWebOutcome({ items: [], unavailableReason: 'QUOTA_EXCEEDED' }),
    { kind: 'note', message: '이번 달 웹 검색 한도를 모두 썼어요.' });
  assert.deepEqual(describeWebOutcome({ items: [], unavailableReason: 'SEARCH_ERROR' }),
    { kind: 'note', message: '웹 검색을 하지 못했어요.' });
  assert.equal(describeWebOutcome({ items: [], unavailableReason: null }).kind, 'note');
});

test('웹 검색 요청 실패 안내', () => {
  assert.deepEqual(describeWebFailure(429), { kind: 'note', message: '요청이 많아요. 잠시 후 다시 시도해 주세요.' });
  assert.deepEqual(describeWebFailure(500), { kind: 'note', message: '웹 검색을 하지 못했어요.' });
  // 이 기능이 없는 서버(404)에서는 영역을 숨긴다
  assert.deepEqual(describeWebFailure(404), { kind: 'hidden' });
});

test('외부에서 온 주소는 http(s)만 링크·이미지로 쓴다', () => {
  assert.equal(safeHttpUrl('https://www.zara.com/kr/a?x=1'), 'https://www.zara.com/kr/a?x=1');
  assert.equal(safeHttpUrl('http://example.com/a'), 'http://example.com/a');
  for (const url of ['javascript:alert(1)', 'data:text/html,<script>', '//evil.example/x', 'ftp://a/b', '', null, undefined, 'not a url']) {
    assert.equal(safeHttpUrl(url), null, String(url));
  }
});

test('인식한 종류와 넓혀 찾은 범위를 안내한다', () => {
  const base = { strategy: 'IMAGE', modelVersion: 'm', items: [], unavailableReason: null };
  assert.equal(describeDetection(base), null);
  // 니트 분류 안에서 확인된 가디건은 세부 특징까지 안내합니다.
  const cardigan = { ...base, detectedCategory: 'KNIT', detectedDetails: ['가디건', '단추', '케이블', '그레이'] };
  assert.match(describeDetection(cardigan), /가디건으로.*단추 · 케이블 · 그레이/);
  assert.equal(describeDetection({ ...cardigan, detectedCategory: null }), null);
  assert.equal(describeDetection({ ...base, detectedCategory: 'SOMETHING_NEW' }), null);
  assert.match(describeDetection({ ...base, detectedCategory: 'SHIRT', widenedTo: null }), /셔츠만 찾았어요/);
  assert.match(describeDetection({ ...base, detectedCategory: 'SHIRT', widenedTo: 'TOP' }), /상의 전체에서/);
});

test('구매 정보가 없는 구버전 이미지와 위험한 주소를 숨긴다', () => {
  assert.equal(describeWebOutcome({ items: [], similarImages: ['https://img.example/a.jpg'] }).kind, 'note');
  assert.equal(purchasable({ pageUrl: 'https://example.com', imageUrl: 'https://img.example/a.jpg' }), false);
  assert.equal(purchasable({ priceKrw: 10000, pageUrl: 'javascript:alert(1)', imageUrl: 'https://img.example/a.jpg' }), false);
  assert.equal(garmentRegion(CATEGORY_FILTERS[0]), 'AUTO');
  assert.equal(garmentRegion(CATEGORY_FILTERS.find(f => f.label === '가디건')), 'UPPER');
  assert.equal(garmentRegion(CATEGORY_FILTERS.find(f => f.label === '하의')), 'LOWER');
});

// 무늬가 다른 상품을 동일한 체크라고 안내하지 않습니다.
test('체크 대안과 긴 트렌치의 검색 조건을 구분한다', () => {
  const row = { detectedDetails: ['체크'], items: [{ matchedDetails: ['니트'] }] };
  assert.match(describeDetection(row), /다른 무늬/);
  row.items[0].matchedDetails.push('체크');
  assert.match(describeDetection(row), /체크 무늬를 기준/);
  assert.match(describeDetection({ detectedDetails: ['롱', '트렌치'], items: [{ matchedDetails: ['트렌치'] }] }), /숏·크롭/);
});

test('레이어와 하의 선택은 같은 사진에서 서로 다른 검색 대상을 사용한다', () => {
  const parts = [{ id: 18 }, { id: 19 }, { id: 5 }];
  const match = label => matchingPart(parts, CATEGORY_FILTERS.find(f => f.label === label));
  assert.equal(match('아우터'), parts[0]);
  assert.equal(match('상의'), parts[1]);
  assert.equal(match('하의'), parts[2]);
  assert.equal(match('가방'), undefined);
});

test('공식 사진 경로와 품번이 일치할 때만 외부 검색용으로 사용한다', () => {
  const photo = 'https://image.uniqlo.com/UQ/ST3/kr/imagesgoods/487883/item/krgoods_08_487883_3x4.jpg';
  assert.equal(catalogPhotoPath(photo), '/api/catalog-photo?url=' + encodeURIComponent(photo));
  for (const invalid of [null, photo + '?private=1', photo.replace('487883', '111111'), photo.replace('.com', '.com.evil.org')]) {
    assert.equal(catalogPhotoPath(invalid), undefined);
  }
});

import { catalogTarget, samePhoto } from '../utils/imageSearch.ts';

test('하의가 더 넓어도 재킷은 상의로, 원피스 부위 누락 시 독립 결과로 보낸다', () => {
  for (const parts of [[{ id: 5 }, { id: 4 }], [{ id: 4 }, { id: 5 }]]) {
    assert.equal(catalogTarget(parts, { name: '데님 재킷', mainCategory: 'BOTTOM' }).id, 4);
    assert.equal(catalogTarget(parts, { name: '슬림 팬츠' }).id, 5);
    assert.equal(catalogTarget(parts, { name: '셔츠 원피스', mainCategory: 'TOP' }), undefined);
  }
  const layers = [{ id: 18 }, { id: 19 }];
  assert.equal(catalogTarget(layers, { name: '블루종' }).id, 18);
  assert.equal(catalogTarget(layers, { name: '니트 셔츠' }).id, 19);
});

test('재압축 오차는 허용하고 국소적인 색상 변화와 빈 입력은 거절한다', () => {
  const photo = new Uint8ClampedArray(4096).fill(100);
  const other = photo.map(x => x + 2);
  assert.equal(samePhoto(photo, other), true);
  other.fill(170, 0, 128);
  assert.equal(samePhoto(photo, other), false);
  assert.equal(samePhoto(photo, other.slice(0, 0)), false);
});

import { purchasableColor } from '../utils/imageSearch.ts';

test('다른 옵션이 남아 있어도 품절·미확인 색상의 구매 카드는 제외한다', () => {
  const item = { product: { productCode: 'UNIQLO-E123456-000', inStock: true },
    colorOffer: { status: 'AVAILABLE', priceKrw: 29000,
      pageUrl: 'https://www.uniqlo.com/kr/ko/products/E123456-000/00?colorDisplayCode=39' } };
  assert.ok(purchasableColor(item));
  for (const status of ['SOLD_OUT', 'UNKNOWN']) {
    assert.equal(purchasableColor({ ...item, colorOffer: { ...item.colorOffer, status } }), false);
  }
  assert.equal(purchasableColor({ ...item, product: { productCode: 'UNIQLO-E111111-000' } }), false);
  assert.ok(catalogPhotoPath('https://image.uniqlo.com/UQ/ST3/kr/imagesgoods/123456/sub/krgoods_123456_sub3_3x4.jpg'));
});

test('직접 쇼핑 검색에는 확인된 특징과 선택한 분류만 전달한다', () => {
  const result = { detectedCategory: 'KNIT', detectedDetails: ['가디건', '단추', '케이블', '그레이'] };
  const query = shoppingQuery(result, 0, '상의');
  assert.equal(query, '케이블 그레이 가디건');
  assert.equal(shoppingQuery(result, 5, '하의').endsWith('하의'), true);
  const links = shoppingLinks(query);
  assert.equal(new URL(links[0][1]).searchParams.get('keyword'), query);
  assert.equal(links.length, 4);
});
