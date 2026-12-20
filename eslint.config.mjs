/**
 * ============================================================================
 * eslint.config.mjs - ESLint 설정 파일 (Flat Config 방식)
 * ============================================================================
 *
 * 🎯 이 파일이 하는 일
 * 코드에서 버그가 될 만한 패턴이나 스타일 위반을 자동으로 잡아내는 규칙 모음입니다.
 *
 * Spring Boot 비유:
 * Checkstyle / SpotBugs 설정 파일(checkstyle.xml)과 같은 역할입니다.
 * "컴파일은 되지만 위험한 코드"를 빌드 전에 걸러냅니다.
 *
 * ⚠️ 왜 .eslintrc.json에서 이 파일로 바뀌었나요?
 *
 * 1) ESLint 9부터 "Flat Config"가 기본 방식이 되었습니다.
 *    - 예전(.eslintrc.json): "extends" 문자열로 설정을 상속 → 어디서 온 규칙인지 추적이 어려움
 *    - 지금(eslint.config.mjs): 그냥 JavaScript 배열 → import로 가져와 순서대로 합칩니다.
 *      뒤에 오는 항목이 앞의 것을 덮어쓰는, 예측 가능한 구조입니다.
 *
 * 2) Next.js 16에서 `next lint` 명령이 제거되었습니다.
 *    이제 ESLint CLI(`eslint .`)를 직접 실행하며, 그러려면 이 파일이 필요합니다.
 *    (package.json의 "lint" 스크립트도 함께 바꿨습니다.)
 *
 * 이 두 가지는 Next 14 → 16, ESLint 8 → 9 업그레이드에 따라온 필수 변경입니다.
 */

// eslint-config-next 16부터는 규칙 모음을 Flat Config 배열로 바로 내보냅니다.
// 예전에는 FlatCompat(옛 "extends" 형식 → Flat Config 변환 도구)로 감쌌는데,
// 이미 Flat Config인 설정을 한 번 더 변환하려다 "Converting circular structure to JSON"
// 오류로 ESLint가 아예 실행되지 않았습니다. 그래서 변환 없이 그대로 펼쳐 넣습니다.
// (공식 문서: node_modules/next/dist/docs/01-app/03-api-reference/05-config/03-eslint.md)
import { defineConfig, globalIgnores } from 'eslint/config'
import nextVitals from 'eslint-config-next/core-web-vitals'
import nextTs from 'eslint-config-next/typescript'

export default defineConfig([
  /**
   * next/core-web-vitals
   * Next.js 공식 규칙 모음입니다. 일반 권장 규칙에 더해
   * Core Web Vitals(LCP·CLS 등 실제 사용자 체감 성능) 관련 규칙까지 포함합니다.
   * 예: <img> 대신 next/image 쓰기, <a> 대신 next/link 쓰기 등.
   *
   * next/typescript
   * TypeScript 전용 규칙(사용하지 않는 타입 변수 감지 등)을 추가합니다.
   */
  ...nextVitals,
  ...nextTs,

  /**
   * React Compiler용 권고 규칙 두 개를 오류(error) → 경고(warn)로 낮춥니다.
   * - set-state-in-effect: effect 안에서 바로 setState를 부르면 렌더가 한 번 더 일어난다는 경고
   * - preserve-manual-memoization: useCallback/useMemo를 컴파일러가 그대로 살릴 수 없다는 경고
   * 이 앱은 React Compiler를 켜지 않았고, 걸리는 곳은 마운트 때 localStorage를 읽거나
   * API를 부르는 평범한 패턴(17곳)입니다. 한꺼번에 고치면 동작이 바뀔 위험이 커서
   * 경고로 남겨 두고, 해당 파일을 손볼 때 하나씩 정리합니다.
   */
  {
    rules: {
      'react-hooks/set-state-in-effect': 'warn',
      'react-hooks/preserve-manual-memoization': 'warn',
    },
  },

  /**
   * globalIgnores: ESLint가 아예 쳐다보지 않을 경로들입니다.
   * - .next / out / build: 빌드 결과물(자동 생성 코드)
   * - next-env.d.ts: Next.js가 자동으로 만드는 타입 선언
   * - public/sw.js: 서비스 워커. 브라우저 전역 API(self 등)를 쓰기 때문에
   *   일반 규칙으로 검사하면 실제 문제가 아닌 경고가 쏟아집니다.
   * node_modules는 ESLint가 기본으로 무시합니다.
   */
  globalIgnores(['.next/**', 'out/**', 'build/**', 'next-env.d.ts', 'public/sw.js']),
])
