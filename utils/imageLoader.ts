/**
 * utils/imageLoader.ts - 상품 사진을 브랜드 이미지 서버가 직접 줄여서 보내게 하는 next/image 로더
 *
 * Vercel 이미지 변환은 무료 한도를 넘으면 402를 돌려줘 사진이 깨집니다.
 * 브랜드 서버는 주소에 폭을 적으면 줄인 사진을 주므로, 변환 비용 없이 필요한 크기만 받습니다.
 * 폭을 지정할 수 없는 서버(MUJI)와 사이트 안의 그림은 원래 주소를 그대로 씁니다.
 */
export default function imageLoader({ src, width }: { src: string; width: number }): string {
  if (!src.startsWith('https://')) return src;
  // 수집한 주소가 잘못돼 있어도 화면 전체가 멈추지 않도록 그대로 돌려줍니다(그 사진만 대체 이미지로 바뀝니다).
  if (!URL.canParse(src)) return src;
  const url = new URL(src);
  const set = (values: Record<string, string | number>) =>
    Object.entries(values).forEach(([key, value]) => url.searchParams.set(key, String(value)));
  // 세로 비율이 필요한 서버에는 상품 사진의 3:4 비율을 함께 보냅니다.
  const height = Math.round((width * 4) / 3);
  switch (url.hostname) {
    case 'image.hm.com': set({ imwidth: width }); break;
    case 'image.uniqlo.com': set({ width }); break;
    case 'static.zara.net': set({ w: width }); break;
    case 'static.massimodutti.net': set({ w: width, f: 'auto' }); break;
    case 'image.thehyundai.com': set({ RS: `${width}x${height}`, AR: 0, SF: 'webp' }); break;
    case 'www.charleskeith.com': set({ sw: width, sh: height }); break;
  }
  return url.toString();
}
