# 👔 DUPE - SPA 브랜드 세일 정보

> 감성은 같지만 가격은 합리적인 옷을 찾아보세요 (Find the SPA dupe)

## 🚀 빠른 시작

```bash
# 1. 의존성 설치
npm install

# 2. .env.local 생성 후 API_URL=http://localhost:8080 설정 (.env.example 참고)

# 3. 개발 서버 실행
npm run dev

# 4. 브라우저에서 http://localhost:3000 열기
```

## 📁 주요 파일 구조

```
spa-sale-info-frontend/
├── pages/              # 페이지 (라우팅): index, product/[id], favorites, notifications, search-by-image 등
├── components/         # 재사용 컴포넌트 (.tsx)
├── hooks/              # 커스텀 훅 (찜, 최근 본 상품, 비교, 알림 개수 등)
├── utils/              # API 통신(api.ts, userApi.ts, imageSearch.ts 등)
├── types/              # 공통 타입
├── constants/          # 화면 문구 상수
├── styles/             # CSS Modules
├── tests/              # 순수 함수 테스트 (*.test.mjs)
└── public/             # 정적 파일
```

## 🧪 검사

```bash
# 타입 검사
npx tsc --noEmit

# 순수 함수 테스트 (40개)
node --experimental-strip-types --test 'tests/*.test.mjs'
```

`npm run lint`는 현재 작업 트리(Next 16 업그레이드, ESLint 설정 전환 중)에서 실행되지 않습니다. 커밋된 기준 설정은 `.eslintrc.json`입니다.

## 📚 학습 자료

- **README_UPDATED.md**: 상세한 프로젝트 설명서
- **LEARNING_GUIDE.md**: JavaScript & React 핵심 개념 정리

모든 코드에는 상세한 주석이 달려있어 학습하기 좋습니다!

## 🛠 기술 스택

- Next.js 14.2 (Pages Router) - 커밋 기준. Next 16 / React 19 업그레이드는 작업 트리에서 진행 중이며 아직 커밋되지 않았습니다.
- React 18.2
- TypeScript (`.ts` / `.tsx`)
- CSS Modules

## 📝 다음 단계

1. 코드의 주석을 읽으며 이해하기
2. 값을 변경해보며 실험하기
3. 새로운 기능 추가해보기

---

**자세한 내용은 README_UPDATED.md를 참고하세요!**
