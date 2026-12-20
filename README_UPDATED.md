# 👔 DUPE - SPA 브랜드 세일 정보

> 감성은 같지만 가격은 합리적인 옷을 찾아보세요 (Find the SPA dupe)

## 📋 프로젝트 소개

DUPE는 고가 브랜드의 감성을 닮은 합리적인 가격대의 SPA 브랜드 세일 상품을 찾아주는 패션 큐레이션 서비스입니다.
(백엔드 저장소와 코드 이름은 MION이며, 화면에 보이는 서비스 이름만 DUPE입니다.)

### 주요 기능

- 🔍 **브랜드별 필터링**: H&M, ZARA, UNIQLO, MUJI, 찰스앤키스 등 SPA 브랜드별 세일 상품 조회
- 💰 **가격 인하 정보**: 할인 중인 상품을 한눈에 확인, 상품 상세에서 가격 위치 표시 (추적 시작 이후 최저가 등)
- ⭐ **찜과 가격 알림**: 로그인 없이 익명 ID로 관심상품을 저장하고 목표 가격 알림 설정, 알림함(`/notifications`)에서 확인
- 🧩 **비슷한 상품**: 상품 상세 하단에 비슷한 세일 상품 표시
- 📷 **사진으로 찾기**: `/search-by-image`에서 사진을 올려 비슷한 세일 상품 찾기
- 🎨 **감성 태그**: "AURALEE 맛", "THE ROW 맛" 등 고가 브랜드와 유사한 감성 표시
- 📱 **반응형 디자인**: 모바일, 태블릿, 데스크톱 모든 기기에서 최적화된 경험

## 🛠 기술 스택

- **프레임워크**: [Next.js](https://nextjs.org/) 14.2 (Pages Router), React 18.2 - 커밋 기준
  - Next 16 / React 19 업그레이드는 작업 트리에서 진행 중이며 아직 커밋되지 않았습니다.
- **언어**: TypeScript (`.ts` / `.tsx`)
- **스타일링**: CSS Modules
- **배포**: [Vercel](https://vercel.com/) (프론트엔드), 백엔드는 Heroku에서 운영

## 📁 프로젝트 구조

```
spa-sale-info-frontend/
├── pages/                    # 페이지 (파일 경로 = URL)
│   ├── _app.tsx             # 전역 설정 (ThemeProvider, Footer, 서비스 워커 등록)
│   ├── _document.tsx        # HTML 문서 구조 (lang="ko", 폰트, AdSense)
│   ├── index.tsx            # 홈 (세일 목록, 필터, 무한 스크롤)
│   ├── product/[id].tsx     # 상품 상세
│   ├── favorites.tsx        # 찜한 상품
│   ├── notifications.tsx    # 알림함
│   ├── search-by-image.tsx  # 사진으로 비슷한 상품 찾기
│   ├── sitemap.xml.ts       # /sitemap.xml (요청 시 생성)
│   └── about, contact, privacy, terms, style-guide 페이지
│
├── components/              # 재사용 가능한 컴포넌트 (.tsx)
│   ├── BrandFilter.tsx      # 브랜드 필터
│   └── ProductCard.tsx      # 상품 카드
│
├── hooks/                   # 커스텀 훅 (useFavorites, useRecentlyViewed, useCompare 등)
├── types/index.ts           # 공통 타입
├── constants/               # 화면용 상수 (오늘의 시선 문구 등)
├── tests/                   # 순수 함수 테스트 (*.test.mjs)
│
├── styles/                  # CSS Modules (*.module.css), 전역 스타일은 globals.css
│
├── utils/                   # 유틸리티 함수
│   ├── api.ts               # 세일 상품·상세·브랜드 API 통신
│   ├── userApi.ts           # 찜·알림·가격 위치·비슷한 상품·사진 검색 API
│   ├── clientId.ts          # 익명 사용자 ID (localStorage)
│   └── imageSearch.ts       # 사진 검색 판단 로직
│
├── public/                  # 정적 파일 (이미지, 파비콘, sw.js 등)
│   └── favicon.ico
│
├── next.config.js          # Next.js 설정 (API 프록시 rewrites 포함)
├── package.json            # 프로젝트 의존성 관리
├── vercel.json            # Vercel 배포 설정
└── README.md              # 프로젝트 설명서 (짧은 안내)
```

## 🚀 시작하기

### 1. 필수 요구사항

- [Node.js](https://nodejs.org/) (확인 필요: package.json에 `engines` 필드가 없어 최소 버전이 명시되어 있지 않습니다)
- npm 패키지 매니저 (`package-lock.json`이 있으므로 npm 사용을 기준으로 합니다)

### 2. 설치

```bash
# 프로젝트 클론 (또는 다운로드)
cd spa-sale-info-frontend

# 의존성 패키지 설치
npm install
# 또는
yarn install
```

### 3. 환경 변수 설정

`.env.example` 파일을 복사하여 `.env.local` 파일을 만들고 설정합니다:

```bash
cp .env.example .env.local
```

`.env.local` 파일 내용:
```
# 백엔드 서버 주소 (서버 측 전용)
API_URL=http://localhost:8080

# 실제 배포된 백엔드를 쓸 때는 .env.example의 주소를 참고하세요.
# NEXT_PUBLIC_API_URL은 설정하지 마세요. 설정하면 브라우저가 rewrite를 건너뛰어 CORS 에러가 납니다.
```

브라우저의 `/api/v1/...` 요청은 `next.config.js`의 rewrites가 `API_URL`로 중계합니다. 로컬에서는 `API_URL`을 반드시 설정하세요. (확인 필요: `next.config.js`의 `env` 기본값 `http://localhost:8080`과 rewrites의 `API_URL || ''` 대체 값이 다릅니다.)
쓰기 요청(POST/PUT/PATCH/DELETE)은 브라우저의 `Origin` 헤더도 함께 전달되므로, 백엔드의 `ALLOWED_ORIGINS`에 프론트엔드 주소가 있어야 합니다. 로컬 백엔드는 `http://localhost:3000`만 허용합니다.

### 4. 개발 서버 실행

```bash
npm run dev
# 또는
yarn dev
```

브라우저에서 [http://localhost:3000](http://localhost:3000)을 열어 확인하세요.

### 5. 프로덕션 빌드

```bash
# 빌드
npm run build

# 빌드된 앱 실행
npm start
```

## 📦 배포하기 (Vercel)

### 방법 1: Vercel CLI 사용

```bash
# Vercel CLI 설치 (처음 한 번만)
npm install -g vercel

# 로그인
vercel login

# 배포
vercel

# 프로덕션 배포
vercel --prod
```

### 방법 2: GitHub 연동

1. [Vercel](https://vercel.com/)에 가입/로그인
2. "New Project" 클릭
3. GitHub 저장소 연결
4. 프로젝트 선택 및 배포

**환경 변수 설정** (Vercel 대시보드):
- Settings → Environment Variables
- `API_URL` 추가 (백엔드 API 주소, 운영은 Heroku 백엔드). `NEXT_PUBLIC_API_URL`은 추가하지 마세요.
- 백엔드 쪽 `ALLOWED_ORIGINS`에 프론트엔드 운영 주소가 있어야 쓰기 요청이 403이 나지 않습니다.

## 📚 학습 가이드

이 프로젝트는 학습 목적으로 상세한 주석이 포함되어 있습니다.

### JavaScript 주요 개념

각 파일에서 다루는 개념들:

#### pages/index.tsx
- ✅ `useState` 훅 - 상태 관리
- ✅ `useEffect` 훅 - 생명주기 & 부수효과
- ✅ `async/await` - 비동기 처리
- ✅ `try-catch` - 에러 처리
- ✅ `fetch API` - HTTP 요청
- ✅ `map()` - 배열 렌더링
- ✅ `filter()` - 배열 필터링
- ✅ 조건부 렌더링
- ✅ Props 전달

#### components/BrandFilter.tsx
- ✅ 컴포넌트 개념
- ✅ Props (속성)
- ✅ 이벤트 핸들러
- ✅ 상태 끌어올리기 (Lifting State Up)
- ✅ 배열 메서드 (`map`, `find`)
- ✅ 옵셔널 체이닝 (`?.`)

#### components/ProductCard.tsx
- ✅ Next.js Image 최적화
- ✅ 유틸리티 함수
- ✅ 객체 구조 분해
- ✅ 동적 스타일링

#### utils/api.ts
- ✅ API 통신
- ✅ Promise
- ✅ 환경 변수
- ✅ URLSearchParams
- ✅ 에러 처리 패턴

### CSS 주요 개념

#### styles/globals.css
- ✅ CSS 리셋
- ✅ 전역 스타일
- ✅ CSS 변수
- ✅ 시스템 폰트 스택

#### CSS Modules (*.module.css)
- ✅ 스코프 분리
- ✅ Flexbox 레이아웃
- ✅ CSS Grid
- ✅ 미디어 쿼리 (반응형)
- ✅ 호버 효과
- ✅ 트랜지션 & 애니메이션
- ✅ 접근성 (a11y)

## 🎯 다음 단계

목업 데이터는 더 이상 쓰지 않습니다. 화면은 백엔드 API를 호출합니다. 로컬에서 실행하려면 백엔드 API 서버를 띄우고 `.env.local`에 `API_URL`을 설정하세요.

### 구현 현황

- [x] 상품 검색 (클라이언트 검색, AND 매칭. 백엔드 검색 API는 0건을 반환해 사용하지 않습니다)
- [x] 정렬 옵션 (할인율, 가격, 최신 등록순)
- [x] 찜하기 (서버 동기화, 익명 ID 기준)
- [x] 무한 스크롤 페이지네이션
- [x] 상품 상세 페이지 (가격 위치, 가격 알림, 비슷한 상품)
- [x] 가격 알림 및 알림함
- [x] 다크 모드
- [x] 사진으로 비슷한 상품 찾기 (`/search-by-image`, 첫 검색은 서버 대기로 실패할 수 있어 재시도)
- [ ] 브랜드 추가 (`planned` 상태 브랜드는 준비 중으로 비활성화)

## 🤝 기여하기

1. Fork the Project
2. Create your Feature Branch (`git checkout -b feature/AmazingFeature`)
3. Commit your Changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the Branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

## 📝 라이선스

이 프로젝트는 MIT 라이선스 하에 있습니다.

## 💬 문의

프로젝트에 대한 질문이나 제안사항이 있으시면 이슈를 등록해주세요.

---

**만든 사람**: DUPE 프로젝트 팀
**마지막 업데이트**: 2026년 11월 (기준: `feat/dupe-image-search` 브랜치)

> 참고: `README.md`와 이 문서는 내용이 일부 겹칩니다. 둘 다 최신 상태로 유지합니다.
