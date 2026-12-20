# Repository Guidelines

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
- `npm run lint` runs `next lint` with the committed `.eslintrc.json`. In the uncommitted upgrade working tree (ESLint config transition) it does not run yet.
- `npx tsc --noEmit` (or `npm run type-check`) must pass before pushing. There is no CI workflow in this repository.

## Coding Style & Naming Conventions
- TypeScript (`.ts` / `.tsx`), React 18 functional components (committed state), 2-space indentation, and single quotes are the baseline.
- Favor hooks and declarative state; avoid class components.
- Component files use PascalCase (`ProductCard.tsx`), hooks and utilities use camelCase (`useFavorites.ts`, `targetPrice.ts`).
- Lean on CSS modules with matching filenames (`ProductCard.module.css`); keep selectors scoped.

## Testing Guidelines
- Pure-function tests live in `tests/*.test.mjs` and run with Node's test runner, which takes a file glob (not a directory):
  `node --experimental-strip-types --test 'tests/*.test.mjs'` (40 tests as of 2026-11).
- The test runner only strips type syntax, so test targets should use only erasable TypeScript (no `enum`, no `namespace`) and avoid importing other project modules (see the header comment in `utils/clientId.ts`).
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
