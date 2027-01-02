/**
 * ============================================================================
 * next.config.js - Next.js 프로젝트 설정 파일
 * ============================================================================
 *
 * 🎯 Spring Boot로 비유하면?
 * - application.yml / application.properties와 동일한 역할
 * - 프로젝트 전체의 설정을 관리하는 중앙 설정 파일
 *
 * Spring Boot와 비교:
 * [Spring Boot - application.yml]
 * spring:
 *   profiles:
 *     active: dev
 * server:
 *   port: 8080
 *   compression:
 *     enabled: true
 * security:
 *   headers:
 *     frame-options: SAMEORIGIN
 *
 * [Next.js - next.config.js]
 * module.exports = {
 *   reactStrictMode: true,
 *   compress: true,
 *   headers: [...]
 * }
 *
 * 📝 주요 설정 항목:
 * 1. reactStrictMode: React 개발 모드 (디버깅 도구)
 * 2. images.domains: 외부 이미지 허용 도메인 (CORS 설정과 유사)
 * 3. env: 환경 변수 설정
 * 4. compress: HTTP 압축 활성화
 * 5. headers: 보안 헤더 설정 (Spring Security와 유사)
 *
 * ⚠️ 중요: 이 파일을 수정한 후에는 반드시 서버를 재시작해야 합니다!
 * - npm run dev를 중단하고 다시 실행
 * - Spring Boot에서 application.yml 수정 후 재시작하는 것과 동일
 */

/**
 * TypeScript 타입 힌트
 * - IDE에서 자동 완성을 도와주는 주석
 * - 실행에는 영향 없음 (주석이므로)
 *
 * Java의 @SuppressWarnings나 @NotNull 어노테이션과 비슷한 역할
 */
/** @type {import('next').NextConfig} */
const nextConfig = {

  /**
   * ============================================================================
   * React Strict Mode 설정
   * ============================================================================
   *
   * React의 엄격 모드를 활성화합니다.
   * - 개발 중 잠재적인 문제를 조기에 발견하는 도구
   * - 프로덕션 빌드에는 영향 없음 (개발 모드에서만 동작)
   *
   * 감지하는 문제들:
   * 1. 안전하지 않은 생명주기 메서드 사용
   * 2. 레거시 API 사용 경고
   * 3. 예상치 못한 부작용(side effects) 감지
   * 4. 더블 렌더링으로 순수성 검증 (컴포넌트가 순수 함수인지 확인)
   *
   * Spring Boot 비슷한 개념:
   * spring.profiles.active=dev (개발 모드 활성화)
   */
  reactStrictMode: true,

  /**
   * ============================================================================
   * 이미지 최적화 설정 (중요!)
   * ============================================================================
   *
   * Next.js의 Image 컴포넌트가 외부 이미지를 불러올 때 허용할 도메인 목록입니다.
   *
   * 왜 필요한가요?
   * - 보안: 신뢰할 수 없는 도메인의 이미지를 차단
   * - 최적화: Next.js가 이미지를 자동으로 최적화 (WebP 변환, 리사이징 등)
   * - 성능: CDN을 통한 이미지 캐싱
   *
   * Spring Boot와 비교:
   * @CrossOrigin(origins = {"https://image.hm.com", "https://static.zara.net"})
   * public class ImageController { ... }
   *
   * ⚠️ 주의사항:
   * - 새로운 브랜드 추가 시 해당 브랜드의 이미지 도메인을 여기에 추가해야 함
   * - 도메인을 추가한 후에는 반드시 서버 재시작 필요
   * - HTTPS와 HTTP를 구분함 (프로덕션에서는 HTTPS 권장)
   *
   * 도메인 추가 예시:
   * - H&M 이미지: https://image.hm.com/assets/hm/...
   * - ZARA 이미지: https://static.zara.net/photos/...
   *
   * ⚠️ Next.js 16부터 `images.domains`는 폐기(deprecated)되었습니다.
   *
   * 왜 바뀌었나요?
   * 예전 `domains`는 **호스트 이름만** 검사하고 프로토콜(http/https)이나 경로는 보지 않았습니다.
   * 그래서 허용한 도메인이 http로도 열려 있으면 중간자 공격에 노출될 수 있었고,
   * 그 도메인에 사용자 업로드 경로가 있으면 공격자가 올린 이미지까지
   * 우리 서비스의 이미지 최적화 서버를 거쳐 제공될 수 있었습니다.
   *
   * `remotePatterns`는 프로토콜·호스트·포트·경로를 각각 명시할 수 있어
   * "https의, 이 호스트의, 이 경로 아래 이미지만" 처럼 좁게 잠글 수 있습니다.
   * 여기서는 기존 동작을 유지하되 **https로만** 제한해 한 단계 더 안전하게 했습니다.
   *
   * Spring Security 비유:
   * 예전 domains = 도메인 화이트리스트만 검사
   * remotePatterns = requestMatchers(HttpMethod, 패턴)처럼 프로토콜·경로까지 함께 검사
   */
  images: {
    // 무료 한도가 있는 Vercel 변환 대신 브랜드 이미지 서버의 크기 조절을 씁니다(utils/imageLoader.ts).
    // 아래 remotePatterns는 이 로더를 쓰는 동안 적용되지 않습니다. Vercel 변환으로 되돌릴 때 필요해 남겨 둡니다.
    loader: 'custom',
    loaderFile: './utils/imageLoader.ts',
    // 브랜드 원본은 대부분 2,000px 이하입니다. 기본값의 3,840px를 요청하면 확대된 큰 파일이 오거나(ARKET) 실패합니다(찰스앤키스).
    deviceSizes: [640, 750, 828, 1080, 1200, 1920],
    /**
     * remotePatterns 각 항목의 의미
     * - protocol: 'https'  → http 요청은 거부합니다(중간자 공격 방지).
     * - hostname: 정확한 호스트 이름. 와일드카드(**)도 쓸 수 있지만
     *             넓게 열수록 위험해지므로 여기서는 호스트를 하나씩 명시합니다.
     * (pathname을 생략하면 해당 호스트의 모든 경로를 허용합니다.)
     */
    remotePatterns: [
      { protocol: 'https', hostname: 'via.placeholder.com' },      // 목업/플레이스홀더 이미지 (개발/테스트용)
      { protocol: 'https', hostname: 'image.thehyundai.com' },    // ARKET 한국몰
      { protocol: 'https', hostname: 'www.charleskeith.com', pathname: '/dw/image/**' }, // 상품 이미지
      { protocol: 'https', hostname: 'image.hm.com' },             // H&M 공식 이미지 서버
      { protocol: 'https', hostname: 'static.zara.net' },          // ZARA 공식 CDN
      { protocol: 'https', hostname: 'www.uniqlo.com' },           // Uniqlo 공식 웹사이트
      { protocol: 'https', hostname: 'image.uniqlo.com' },         // Uniqlo 전용 이미지 CDN
      { protocol: 'https', hostname: 'img.muji.net' },             // MUJI 글로벌 이미지 서버
      { protocol: 'https', hostname: 'product.mujikorea.co.kr' },  // MUJI Korea 상품 이미지
      // 📝 새로운 브랜드 추가 시 여기에 같은 형식으로 추가하세요.
      { protocol: 'https', hostname: 'media.mango.com', pathname: '/is/image/**' }, // Mango 한국몰
      { protocol: 'https', hostname: 'static.massimodutti.net' },  // Massimo Dutti 공식 CDN
    ],
  },

  /**
   * ============================================================================
   * 환경 변수 설정
   * ============================================================================
   *
   * 클라이언트(브라우저)에서도 접근 가능한 환경 변수를 정의합니다.
   *
   * Spring Boot 비슷한 코드:
   * @Value("${api.url:http://localhost:8080}")
   * private String apiUrl;
   *
   * 주의사항:
   * - 이 방식은 레거시 방법입니다 (Next.js 9 이전)
   * - 최신 방식: .env.local 파일에 NEXT_PUBLIC_* 환경 변수 사용
   * - 하지만 하위 호환성을 위해 유지
   *
   * 사용 예시:
   * - 코드에서: process.env.API_URL
   * - 값: process.env.API_URL이 없으면 'http://localhost:8080' 사용
   */
  env: {
    /**
     * API 베이스 URL 설정
     * - 개발: http://localhost:8080 (백엔드 로컬 서버)
     * - 프로덕션: .env.production 파일에서 설정
     *
     * || 연산자: null/undefined면 오른쪽 기본값 사용
     * Java의 Optional.orElse()와 유사
     */
    API_URL: process.env.API_URL || 'http://localhost:8080',
  },

  /**
   * ============================================================================
   * HTTP 압축 활성화
   * ============================================================================
   *
   * 서버에서 HTML, CSS, JS 파일을 gzip으로 압축하여 전송합니다.
   * - 파일 크기 약 70% 감소
   * - 네트워크 트래픽 절감
   * - 페이지 로딩 속도 향상
   *
   * Spring Boot 비슷한 설정:
   * server:
   *   compression:
   *     enabled: true
   *     mime-types: text/html,text/css,application/javascript
   */
  compress: true,

  /**
   * ============================================================================
   * 보안 HTTP 헤더 설정
   * ============================================================================
   *
   * 모든 응답에 보안 관련 HTTP 헤더를 자동으로 추가합니다.
   *
   * Spring Boot의 Spring Security와 유사:
   * @Configuration
   * public class SecurityConfig {
   *     @Bean
   *     public SecurityFilterChain filterChain(HttpSecurity http) {
   *         http.headers()
   *             .frameOptions().sameOrigin()
   *             .contentTypeOptions()
   *             .and()
   *             .xssProtection();
   *         return http.build();
   *     }
   * }
   *
   * async headers():
   * - Next.js가 자동으로 호출하는 함수
   * - 배열 형태로 헤더 규칙을 반환
   */
  async headers() {
    return [
      ...(process.env.VERCEL_ENV === 'preview' ? [{
        source: '/:path*', headers: [{ key: 'X-Robots-Tag', value: 'noindex' }],
      }] : []),
      {
        // 상품·브랜드 조회는 백엔드가 공유 캐시(s-maxage)를 허용한 응답만 Vercel이 잠시 보관합니다.
        // 찜·알림 같은 개인 데이터 경로에는 넣지 않습니다.
        source: '/api/v1/:resource(products|brands)/:path*',
        headers: [{ key: 'x-vercel-enable-rewrite-caching', value: '1' }],
      },
      {
        /**
         * source: 헤더를 적용할 URL 패턴
         * - '/:path*': 모든 경로에 적용
         * - Spring의 @RequestMapping("/**")와 유사
         */
        source: '/:path*',
        headers: [
          {
            /**
             * X-DNS-Prefetch-Control
             * - DNS 사전 조회를 활성화하여 외부 도메인 연결 속도 향상
             * - 브라우저가 미리 DNS 조회를 수행
             */
            key: 'X-DNS-Prefetch-Control',
            value: 'on'
          },
          {
            /**
             * X-Frame-Options
             * - 클릭재킹(Clickjacking) 공격 방지
             * - SAMEORIGIN: 같은 도메인에서만 iframe 허용
             *
             * Spring Security:
             * http.headers().frameOptions().sameOrigin()
             */
            key: 'X-Frame-Options',
            value: 'SAMEORIGIN'
          },
          {
            /**
             * X-Content-Type-Options
             * - MIME 타입 스니핑 방지 (보안 강화)
             * - nosniff: 브라우저가 MIME 타입을 추측하지 못하게 함
             *
             * Spring Security:
             * http.headers().contentTypeOptions()
             */
            key: 'X-Content-Type-Options',
            value: 'nosniff'
          },
          {
            /**
             * Referrer-Policy
             * - 다른 사이트로 이동 시 Referer 헤더를 어떻게 보낼지 결정
             * - origin-when-cross-origin: 같은 사이트는 전체 URL, 다른 사이트는 origin만
             * - 사용자 프라이버시 보호
             */
            key: 'Referrer-Policy',
            value: 'origin-when-cross-origin'
          },
        ],
      },
    ]
  },

  /**
   * ============================================================================
   * URL 리다이렉트 설정
   * ============================================================================
   *
   * 특정 URL을 다른 URL로 리다이렉트합니다.
   * - 현재는 빈 배열 (리다이렉트 없음)
   *
   * Spring Boot의 RedirectView와 유사:
   * @GetMapping("/old-path")
   * public RedirectView redirect() {
   *     return new RedirectView("/new-path", true, true);
   * }
   *
   * 사용 예시:
   * async redirects() {
   *   return [
   *     {
   *       source: '/old-home',
   *       destination: '/',
   *       permanent: true,  // 301 영구 리다이렉트
   *     },
   *   ]
   * }
   */
  // 등록기관의 도메인 보류가 해제될 때까지 Vercel 기본 주소를 유지합니다.
  async redirects() {
    // 세일 목록이 "/"에서 "/sale"로 옮겨졌습니다. 조건이 붙은 옛 주소(/?brand=ZARA)를 그대로 넘깁니다.
    return ['brand', 'gender', 'category', 'q', 'minDiscount', 'maxPrice', 'sort']
      .map(key => ({ source: '/', has: [{ type: 'query', key }], destination: '/sale', permanent: false }))
  },

  /**
   * ============================================================================
   * API 프록시 설정 (CORS 우회)
   * ============================================================================
   *
   * 브라우저 → Next.js 서버 → 백엔드 API 순으로 요청을 중계합니다.
   * 브라우저는 같은 도메인(/api/v1/...)에만 요청하므로 CORS 에러가 발생하지 않습니다.
   * 서버-서버 통신에는 CORS 제한이 없습니다.
   *
   * Spring Boot 비유:
   * @RestController
   * public class ProxyController {
   *     @GetMapping("/api/v1/**")
   *     public ResponseEntity<?> proxy(HttpServletRequest request) {
   *         // 백엔드로 요청 전달
   *     }
   * }
   */
  async rewrites() {
    // 백엔드 API 서버 주소 (환경변수로 관리, .env.local의 API_URL 사용)
    // 끝의 '/'를 떼지 않으면 '//api/v1/...'로 전달되어 백엔드가 400으로 거부합니다.
    const apiUrl = (process.env.API_URL || '').replace(/\/+$/, '');
    return [
      {
        // /api/v1/... 로 들어오는 모든 요청을 백엔드로 프록시
        source: '/api/v1/:path*',
        destination: `${apiUrl}/api/v1/:path*`,
      },
    ];
  },
}

/**
 * CommonJS 방식으로 설정 객체 내보내기
 * - Next.js는 CommonJS 모듈 시스템을 사용
 * - ES6의 export default와 동일한 역할
 *
 * ES6 방식: export default nextConfig
 * CommonJS: module.exports = nextConfig
 */
module.exports = nextConfig
