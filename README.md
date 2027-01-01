# DUPE

H&M, ZARA, UNIQLO, MUJI, ARKET, Massimo Dutti, 찰스앤키스의 세일 상품을 한곳에서 비교하고, 옷 사진으로 비슷한 상품을 찾는 웹 서비스입니다.

- 서비스: https://dupe-spa-sale-info.vercel.app
- 이 저장소는 화면입니다. 상품 수집과 API는 별도 백엔드(MION)가 맡습니다. 코드와 API 이름에 나오는 MION은 백엔드 이름입니다.

## 할 수 있는 일

- **세일 비교**: 브랜드, 성별, 종류, 가격, 할인율로 거르고 정렬. 브랜드마다 세일이 진행 중인지 표시
- **검색**: "유니클로 니트 3만원 이하"처럼 브랜드와 가격을 함께 적으면 조건으로 바꿔 찾기
- **사진으로 찾기**: 사진에서 상의, 하의, 신발 등을 나누고 고른 옷과 비슷한 상품을 검색. 세일하지 않는 상품과 공식몰 검색 결과도 함께 표시
- **가격 판단**: 지난 가격과 비교한 진단, 세일 상품이 2주 안에 더 내려갈 확률
- **찜, 비교, 최근 본 상품**: 로그인 없이 사용. 찜한 상품에 목표 가격을 정하면 서비스 안에서 알림
- **다크 모드와 휴대폰 화면**

주문, 결제, 배송은 하지 않습니다. 구매는 각 브랜드 공식몰에서 이뤄집니다.

## 시작하기

Node.js 20.9 이상이 필요합니다.

```bash
npm install
cp .env.example .env.local
npm run dev
```

http://localhost:3000 을 엽니다.

| 환경 변수 | 설명 |
|---|---|
| `API_URL` | 백엔드 주소. 서버에서만 읽습니다. 로컬 백엔드를 쓰면 `http://localhost:8080` |
| `NEXT_PUBLIC_SUPPORT_EMAIL` | 문의 페이지에 공개할 메일. 비워 두면 표시하지 않습니다 |

브라우저는 백엔드를 직접 부르지 않고 `next.config.js`의 rewrite(`/api/v1/*`)를 거칩니다. `NEXT_PUBLIC_API_URL`은 CORS 오류가 나므로 설정하지 않습니다.

## 검사

```bash
npm run lint
npm run type-check
node --experimental-strip-types --test 'tests/*.test.mjs'
npm run build
```

실제 서버에 대고 확인하는 검사도 있습니다. 백엔드에 연결된 상태로 실행합니다.

```bash
npm run build && npm start -- -p 3327
# 다른 터미널에서
node tests/seo.smoke.mjs
node tests/catalog.smoke.mjs
```

## 구조

```text
pages/        화면과 라우팅 (Pages Router)
  api/        목록 조회(catalog)와 상품 사진 중계(catalog-photo)
  brands/     브랜드별 세일
  categories/ 종류별 세일
  product/    상품 상세
components/   공통 컴포넌트
hooks/        찜, 비교, 최근 본 상품, 알림 개수
utils/        API 호출, 검색어 해석, 사진 분리, 가격 문구
styles/       CSS Modules
tests/        단위 테스트(*.test.mjs)와 smoke 검사(*.smoke.mjs)
```

## 기술

- Next.js 16 (Pages Router), React 19, TypeScript
- CSS Modules. UI 라이브러리는 쓰지 않습니다
- Vercel 배포. `main`에 병합하면 자동으로 배포됩니다

상품 사진은 브랜드 공식 이미지 서버가 지원하는 크기 변환을 사용합니다(`utils/imageLoader.ts`).

## 다른 문서

- [백엔드 개발자를 위한 화면 코드 안내](BACKEND_DEV_GUIDE.md)
- [JavaScript와 React 학습 자료](LEARNING_GUIDE.md)
- [SEO 안내](SEO_GUIDE.md)
