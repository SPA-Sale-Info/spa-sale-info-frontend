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

// FlatCompat: 예전 방식(.eslintrc의 "extends")으로 작성된 설정을
// Flat Config 배열로 변환해 주는 호환 도구입니다.
// eslint-config-next는 아직 예전 형식으로 규칙을 제공하므로 이 변환이 필요합니다.
import { FlatCompat } from '@eslint/eslintrc'

// Node.js에서 "현재 파일이 있는 폴더"를 구하는 표준 방법입니다.
// ESM(.mjs)에는 CommonJS의 __dirname이 없어서 직접 만들어야 합니다.
import { dirname } from 'path'
import { fileURLToPath } from 'url'

// import.meta.url: 현재 파일의 경로를 file:// URL 형태로 담고 있습니다.
// → fileURLToPath로 일반 경로 문자열로 바꾸고, dirname으로 폴더만 뽑아냅니다.
const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

// baseDirectory: 설정을 해석할 기준 폴더 (플러그인을 찾을 위치)
const compat = new FlatCompat({ baseDirectory: __dirname })

export default [
  {
    /**
     * ignores: ESLint가 아예 쳐다보지 않을 경로들입니다.
     * - node_modules: 남의 코드라 검사할 이유가 없습니다.
     * - .next / out: 빌드 결과물(자동 생성 코드)
     * - public/sw.js: 서비스 워커. 브라우저 전역 API(self 등)를 쓰기 때문에
     *   일반 규칙으로 검사하면 실제 문제가 아닌 경고가 쏟아집니다.
     *
     * 예전 방식의 .eslintignore 파일을 대체하는 항목입니다.
     * ignores만 단독으로 들어 있는 객체는 "전역 무시 목록"으로 취급됩니다.
     */
    ignores: ['node_modules/**', '.next/**', 'out/**', 'public/sw.js'],
  },

  /**
   * next/core-web-vitals
   * Next.js 공식 규칙 모음입니다. 일반 권장 규칙에 더해
   * Core Web Vitals(LCP·CLS 등 실제 사용자 체감 성능) 관련 규칙까지 포함합니다.
   * 예: <img> 대신 next/image 쓰기, <a> 대신 next/link 쓰기 등.
   * → 기존 .eslintrc.json에 있던 설정과 동일합니다.
   *
   * next/typescript
   * TypeScript 전용 규칙(사용하지 않는 타입 변수 감지 등)을 추가합니다.
   */
  ...compat.extends('next/core-web-vitals', 'next/typescript'),
]
