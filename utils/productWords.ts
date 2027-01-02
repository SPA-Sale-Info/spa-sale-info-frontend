/**
 * productWords.ts - 상품명·검색어에 쓰이는 옷 이름을 다루는 순수 함수
 *
 * 두 곳에서 함께 씁니다.
 * - productNormalization.ts: 상품 이름으로 종류를 정하기
 * - parseSearchQuery.ts: "유니클로 바지" 같은 검색어에서 종류를 읽기
 *
 * 다른 프로젝트 모듈을 불러오지 않아야 Node 테스트(tests/productWords.test.mjs)에서 바로 실행됩니다.
 */

type WordCategory = 'TOP' | 'BOTTOM' | 'OUTER' | 'SHOES' | 'ETC';

/** 같은 뜻의 다른 표기를 한 가지로 맞춥니다. 상품명과 검색어 양쪽에 같은 규칙을 적용해야 서로 찾습니다. */
const SPELLING: [RegExp, string][] = [
  [/재킷|쟈켓/g, '자켓'],
  [/카디건/g, '가디건'],
  [/청바지/g, '진'],
  [/원피스/g, '드레스'],
  [/맨투맨/g, '스웨트셔츠'],
  [/치마/g, '스커트'],
  [/운동화/g, '스니커즈'],
  [/가방/g, '백'],
  [/반바지|숏츠/g, '쇼츠'],
  [/린넨/g, '리넨'],
  [/목도리/g, '머플러'],
  [/숏 ?슬리브|쇼트 ?슬리브|반소매/g, '반팔'],
  [/롱 ?슬리브|긴소매/g, '긴팔'],
  // "반팔티"라고 붙여 써도 "반팔 티셔츠", "반팔 니트 티"를 찾게 띄웁니다.
  [/(반팔|긴팔)티/g, '$1 티'],
];

/** 색 이름. 몰마다 '블랙', 'BLACK', '검정'처럼 다르게 적어서 한 가지로 맞춥니다. */
const COLORS: [RegExp, string][] = [
  // 겉옷 이름인 블루종이 '블루' 검색에 걸리지 않게 먼저 바꿉니다.
  [/블루종/g, 'blouson'],
  [/검정|검은|까만|\bblack\b/g, '블랙'],
  [/흰|하얀|\bwhite\b/g, '화이트'],
  [/회색|\bgr[ae]y\b/g, '그레이'],
  [/남색|곤색|\bnavy\b/g, '네이비'],
  [/갈색|\bbrown\b/g, '브라운'],
  [/빨간|빨강|\bred\b/g, '레드'],
  [/파란|파랑|\bblue\b/g, '블루'],
  [/초록|녹색|\bgreen\b/g, '그린'],
  [/노란|노랑|옐로우|\byellow\b/g, '옐로'],
  [/분홍|\bpink\b/g, '핑크'],
  [/보라|\bpurple\b/g, '퍼플'],
  [/주황|\borange\b/g, '오렌지'],
  [/\bbeige\b/g, '베이지'],
  // "흰색", "베이지색"의 '색'은 상품 정보에 없는 글자라 뗍니다.
  [/(블랙|화이트|네이비|레드|블루|그린|옐로|핑크|퍼플|오렌지|베이지|아이보리|크림|카키)색/g, '$1'],
];

export function foldSpelling(text: string): string {
  return SPELLING.reduce((result, [from, to]) => result.replace(from, to), text.toLowerCase());
}

/** 검색할 때 씁니다. 옷 이름에 더해 색 이름까지 맞춥니다. */
export function foldSearch(text: string): string {
  return COLORS.reduce((result, [from, to]) => result.replace(from, to), foldSpelling(text));
}

const WORDS: Record<WordCategory, string> = {
  OUTER: '코트 자켓 점퍼 패딩 블루종 파카 아노락 윈드브레이커 셔켓 트렌치 블레이저 아우터 jacket coat parka blazer',
  BOTTOM: '팬츠 바지 진 데님 쇼츠 숏츠 스커트 레깅스 슬랙스 조거 트라우저 스코트 스코츠 큐롯 하의 pants trousers jeans shorts skirt leggings',
  SHOES: '슈즈 스니커즈 부츠 로퍼 샌들 힐 구두 뮬 슬리퍼 펌프스 클로그 발레리나 메리제인 플립플랍 플랫 신발 shoes sneakers boots loafers sandals',
  TOP: '셔츠 티 니트 스웨터 블라우스 탑 톱 후디 후드 집업 폴로 드레스 가디건 베스트 풀오버 터틀넥 튜닉 점프수트 바디수트 뷔스티에 상의 shirt t-shirt overshirt sweater jumper dress top hoodie cardigan blouse vest',
  ETC: '백 백팩 벨트 모자 캡 비니 햇 머플러 스카프 장갑 양말 삭스 타이 목걸이 네크리스 귀걸이 이어링 반지 팔찌 브레이슬릿 뱅글 헤어핀 반다나 글러브 클러치 선글라스 지갑 팬티 브라 브라렛 브리프 복서 박서 트렁크 트렁크스 타이츠 타이즈 스타킹 비키니 수영복 파자마 파우치 케이스 bag belt cap hat scarf socks',
};
const ENTRIES = (Object.keys(WORDS) as WordCategory[])
  .flatMap(category => WORDS[category].split(' ').map(word => [word, category] as const))
  // '팬티'가 '티'로 읽히지 않게 긴 단어부터 맞춰 봅니다.
  .sort(([a], [b]) => b.length - a.length);

/**
 * 이름에서 종류를 정합니다. 모르면 null.
 *
 * 백엔드 분류보다 먼저 씁니다. 2027-01-01 할인 상품 12,997개로 비교했을 때 7,568개는 백엔드가
 * 종류를 몰랐고(대부분 H&M), 서로 다른 300개도 "니트 재킷"을 상의로 넣은 것처럼 이름 쪽이 맞았습니다.
 *
 * 한국어 상품명은 뒤쪽 단어가 실제 물건입니다("니트 비니"는 비니, "벨트 트렌치코트"는 코트).
 * 그래서 마지막 단어부터 거꾸로 보며, 옷 이름으로 끝나는 첫 단어를 고릅니다.
 * "팬츠 레귤러핏"처럼 뒤에 핏 이름이 붙어도 그 앞 단어로 넘어가므로 찾을 수 있습니다.
 */
export function categoryFromName(name: string): WordCategory | null {
  // '플랫'으로 끝나면 신발이지만 '플랫 프론트'는 바지 앞면 모양입니다.
  const tokens = foldSpelling(name.replace('플랫 프론트', '').replace(/([가-힣])T(?![a-z])/g, '$1티'))
    .split(/[\s()[\]/,·+]+/).filter(Boolean).reverse();
  for (const token of tokens) {
    // 영어는 통째로 같을 때만 봅니다("fit"이 한글 규칙처럼 꼬리만 맞아 걸리지 않게).
    const hit = ENTRIES.find(([word]) => /[a-z]/.test(word) ? token === word : token.endsWith(word));
    if (hit) return hit[1];
  }
  return null;
}
