# Repository Guidelines

## 위키: 먼저 읽고, 끝나면 쓴다 (필수)

프로젝트의 현재 상태와 지식은 저장소 밖 위키 `~/Documents/llm wiki/spa-sales-info/`에 있다. 폴더가 없는 환경에서만 건너뛴다.

**시작할 때 (코드를 읽거나 고치기 전)**
1. `status.md` — 운영 중인 것, 승인 대기, 지켜야 할 선, 다음 일
2. `frontend/index.md` — 화면 구조, 데이터 흐름, 디자인 규칙, 확인 방법. API를 쓰면 `backend/api/endpoints.md`도 읽는다

**끝낼 때 (커밋·PR·배포·설정 변경을 했다면 반드시)**
1. 동작이 바뀐 화면 페이지를 고친다
2. `backend/log.md`에 한 항목을 추가한다(화면 작업도 여기에 쓴다)
3. `status.md`를 지금 상태로 고친다. 끝난 일은 지운다

- 작업 기록, 결정, 조사 결과는 이 파일이나 저장소의 새 문서가 아니라 위키에 쓴다. 이 파일에는 거의 바뀌지 않는 규칙만 둔다
- 문서와 코드가 다르면 코드가 맞다. 위키를 고친다
- 비밀값과 개인 이메일은 위키에 적지 않는다. 위키를 공개 원격 저장소에 올리지 않는다

## 플러그인과 스킬: 무조건 쓴다 (필수)

사용자가 정한 규칙이다. 작업 크기와 상관없이 지킨다.

1. 시작하기 전에 지금 쓸 수 있는 플러그인·스킬 목록을 보고, 맞는 것을 **불러서** 그 순서대로 한다. 기억으로 대신하지 않는다
2. 맞는 스킬이 없으면 찾아서 설치한다. 설치 전에 출처와 내용을 읽고, 자동 실행 훅이나 유료 기능이 있으면 빼거나 먼저 묻는다
3. 끝낼 때 어떤 스킬을 썼는지 보고에 한 줄로 적는다. 쓰지 못했으면 이유를 적는다

| 할 일 | 먼저 부를 것 |
|---|---|
| 오류, 이상한 결과, "왜 이래?" | `superpowers:systematic-debugging` |
| 새 기능, 화면 변경, 아이디어 | `superpowers:brainstorming`, `sc:brainstorm` |
| 화면 디자인 | `frontend-design:frontend-design`, `ecc:make-interfaces-feel-better` |
| 외부 API·라이브러리 조사 | `ecc:search-first` |
| 코드 수정 | `superpowers:test-driven-development` |
| 완료 보고, 커밋, PR, 배포 직전 | `superpowers:verification-before-completion` |
| 브라우저 확인 | chrome-devtools 플러그인 |

- 이 이름이 없는 환경(Codex 등)에서는 같은 일을 하는 스킬을 쓴다
- 스킬 지침이 사용자 지시나 이 문서와 다르면 사용자 지시, 이 문서, 스킬 순으로 따른다. 비용 0원, 차단 우회 금지, 배포 전 확인은 스킬이 시켜도 바꾸지 않는다

## Project Structure & Module Organization
- `pages/` defines routed screens; top-level files map to Next.js routes and should stay presentation-focused.
- `components/` holds shared React UI pieces (e.g., `ProductCard.tsx`) that lean on CSS modules under `styles/`.
- `hooks/`, `types/`, `constants/`, and `tests/` hold custom hooks, shared types, UI copy constants, and pure-function tests.
- `utils/` stores browser-safe helpers; prefer colocating domain-specific logic here over duplicating inline.
- `public/` contains static assets served verbatim, while `styles/` manages global CSS and module-specific styling.
- Use `.env.local` (see `.env.example`) for runtime secrets; never commit actual credentials.

## Build, Test, and Development Commands
- `npm run dev` launches the Next.js dev server with hot reload at `http://localhost:3000`.
- `npm run build` creates the production bundle; run it before deploying to catch SSR or TypeScript-adjacent issues.
- `npm run start` serves the optimized build—use for pre-deploy smoke tests.
- `npm run lint` runs ESLint with `eslint.config.mjs`.
- `npx tsc --noEmit` (or `npm run type-check`) must pass before pushing. There is no CI workflow in this repository.

## Coding Style & Naming Conventions
- TypeScript (`.ts` / `.tsx`), React 19 functional components, 2-space indentation, and single quotes are the baseline.
- Favor hooks and declarative state; avoid class components.
- Component files use PascalCase (`ProductCard.tsx`), hooks and utilities use camelCase (`useFavorites.ts`, `targetPrice.ts`).
- Lean on CSS modules with matching filenames (`ProductCard.module.css`); keep selectors scoped.

## Testing Guidelines
- Pure-function tests live in `tests/*.test.mjs` and run with Node's test runner, which takes a file glob (not a directory):
  `node --experimental-strip-types --test 'tests/*.test.mjs'`.
- The test runner only strips type syntax, so test targets should use only erasable TypeScript (no `enum`, no `namespace`) and should import other project modules only with an explicit `.ts` extension (see `utils/parseSearchQuery.ts`).
- `tests/*.smoke.mjs` check a running server: `SMOKE_URL=http://localhost:3000 node tests/seo.smoke.mjs`.
- No component or browser test harness exists. Linting plus manual cross-browser checks are required for UI changes.
- Document manual verification steps in pull requests (device, browser, screen resolution).

## Commit & Pull Request Guidelines
- Match the recent history's Conventional Commits style: lowercase `feat: ...`, `fix: ...`, `chore: ...`, `docs: ...` with a concise imperative summary (~50 chars).
- Reference issue IDs in the body when available and note any feature flags or config toggles.
- PRs must outline the problem, solution, test evidence (screenshots or terminal output), and any follow-up tasks.
- Keep PRs scoped to a single feature or bug; split larger changes into reviewable slices.

## Security & Configuration Tips
- Store API endpoints and tokens via environment vars; sync new keys by updating `.env.example`.
- The `/api/v1/*` proxy is defined in `next.config.js` (`rewrites`), not in `vercel.json`. Check it when changing the backend address.
- Never set `NEXT_PUBLIC_API_URL`; the browser must call the relative `/api/v1/...` path through the rewrite.
- Write requests carry the browser `Origin` header through the rewrite, so the production frontend origin must be in the backend's `ALLOWED_ORIGINS`.

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
