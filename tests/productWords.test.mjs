// 상품명으로 종류를 추정하는 규칙과 표기 통일을 확인합니다.
import test from 'node:test'
import assert from 'node:assert/strict'
import { categoryFromName, foldSearch, foldSpelling } from '../utils/productWords.ts'

test('이름 뒤쪽 단어로 종류를 정한다', () => {
  const cases = {
    '4웨이 스트레치 카고 팬츠 레귤러핏': 'BOTTOM',
    '벨트 트렌치코트': 'OUTER',
    '니트 비니': 'ETC',
    '부츠컷 진': 'BOTTOM',
    '오픈백 드레스': 'TOP',
    '에어리즘코튼오버사이즈T': 'TOP',
    'Jersey capri trousers': 'BOTTOM',
    '레더 첼시부츠(미디엄)': 'SHOES',
    '오브리엘 벨티드 토트백': 'ETC',
    '쉐이핑 팬티 2피스': 'ETC',
    '코튼 티': 'TOP',
    '니트 보우 발레 플랫': 'SHOES',
    '캐럿 팬츠 플랫 프론트': 'BOTTOM',
  }
  for (const [name, category] of Object.entries(cases)) assert.equal(categoryFromName(name), category, name)
  assert.equal(categoryFromName('이름 미정'), null)
})

test('몰마다 다른 표기를 같은 글자로 맞춘다', () => {
  assert.equal(foldSpelling('울 재킷'), foldSpelling('울 자켓'))
  assert.equal(foldSpelling('카디건'), foldSpelling('가디건'))
  assert.ok(foldSpelling('반팔 티셔츠').includes(foldSpelling('반팔티')))
  assert.ok(foldSpelling('숏 슬리브 저지 셔츠').includes('반팔'))
  assert.equal(foldSpelling('긴소매 티셔츠'), foldSpelling('롱 슬리브 티셔츠'))
})

test('검색할 때는 색 이름도 같은 글자로 맞춘다', () => {
  for (const word of ['검정', '검은색', '검정색', 'BLACK', '블랙']) assert.equal(foldSearch(word), '블랙', word)
  assert.equal(foldSearch('흰색 니트'), foldSearch('WHITE 니트'))
  assert.equal(foldSearch('베이지색'), '베이지')
  assert.ok(!foldSearch('나일론 블루종').includes(foldSearch('파란색')))
  // 영어 색 이름은 단어 전체가 같을 때만 바꿉니다.
  assert.equal(foldSearch('tailored coat'), 'tailored coat')
})
