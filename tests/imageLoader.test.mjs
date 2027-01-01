// 상품 사진 주소에 브랜드 서버별 폭이 들어가고, 모르는 주소는 그대로 남는지 확인합니다.
import test from 'node:test';
import assert from 'node:assert/strict';
import imageLoader from '../utils/imageLoader.ts';

test('브랜드 이미지 서버에는 필요한 폭만 요청한다', () => {
  const at = (src) => imageLoader({ src, width: 640 });
  assert.equal(at('https://image.hm.com/assets/hm/a.jpg'), 'https://image.hm.com/assets/hm/a.jpg?imwidth=640');
  assert.equal(at('https://image.uniqlo.com/a_3x4.jpg'), 'https://image.uniqlo.com/a_3x4.jpg?width=640');
  // 이미 들어 있는 폭은 늘어나지 않고 바뀐다
  assert.equal(at('https://static.zara.net/a.jpg?ts=1&w=1200'), 'https://static.zara.net/a.jpg?ts=1&w=640');
  assert.equal(at('https://static.massimodutti.net/a.jpg?ts=1'), 'https://static.massimodutti.net/a.jpg?ts=1&w=640&f=auto');
  assert.equal(at('https://image.thehyundai.com/a.jpg?RS=720x960&AR=0&SF=webp'), 'https://image.thehyundai.com/a.jpg?RS=640x853&AR=0&SF=webp');
  assert.equal(at('https://www.charleskeith.com/dw/image/a.jpg?sw=370&sh=494'), 'https://www.charleskeith.com/dw/image/a.jpg?sw=640&sh=853');
});

test('폭을 지정할 수 없는 사진과 사이트 그림은 주소를 바꾸지 않는다', () => {
  for (const src of ['https://product.mujikorea.co.kr/images/a_1260.jpg', '/images/placeholder.svg', 'data:image/gif;base64,AA']) {
    assert.equal(imageLoader({ src, width: 640 }), src);
  }
});

test('잘못된 사진 주소 하나 때문에 화면 전체가 멈추지 않는다', () => {
  for (const src of ['https://', 'https://a b/c.jpg']) assert.equal(imageLoader({ src, width: 640 }), src);
});
