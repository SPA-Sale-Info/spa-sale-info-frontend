/**
 * utils/pairs.ts - 첫 화면 예시에 쓰는 옷 그림과 비슷한 세일 옷의 짝
 *
 * 올린 사진 자리에는 브랜드 사진 대신 옷의 형태만 그립니다(components/GarmentShape.tsx).
 * 그림과 모양, 색이 비슷한 세일 옷은 사람이 사진을 보고 골라 적어 둡니다.
 */
import type { NormalizedProduct } from '../types';

export type Shape = 'coat' | 'raincoat' | 'jacket' | 'blouson' | 'shirt' | 'cardigan' | 'knit' | 'pants' | 'boots';

interface Pick {
  shape: Shape;
  color: string;
  to: string[]; // 비슷한 세일 옷의 id. 앞에 있을수록 더 닮았습니다.
}

export interface Pair extends Omit<Pick, 'to'> {
  to: { id: string; name: string; brand: string; price: number; imageUrl: string };
}

export const PICKS: Pick[] = [
  { shape: 'coat', color: '#5f6066', to: ['697fbf149a8daea7a5b7d27f', '6b2682f9e815def0801f3aec'] },
  { shape: 'pants', color: '#3d5a88', to: ['6b2c8ed80913a4379498e45e'] },
  { shape: 'knit', color: '#54403a', to: ['6ae112797653b4acde71b986'] },
  { shape: 'raincoat', color: '#b7a380', to: ['6b2682bde815def0801f35ed'] },
  { shape: 'shirt', color: '#8fb0e0', to: ['6b291ae4446f76c28bbd5815', '6b268281f4f6c0f5f2be61d5'] },
  { shape: 'boots', color: '#35353a', to: ['6b291ae4446f76c28bbd65af'] },
  { shape: 'coat', color: '#a4683f', to: ['6b268290f4f6c0f5f2be626c'] },
  { shape: 'pants', color: '#bfa988', to: ['6b268317e815def0801f3daa'] },
  { shape: 'blouson', color: '#2f3a52', to: ['6b268281f4f6c0f5f2be61e3'] },
  { shape: 'cardigan', color: '#e3aaa4', to: ['6b291ae4446f76c28bbd5aab'] },
  { shape: 'jacket', color: '#3a4056', to: ['697fbf049a8daea7a5b7d133'] },
  { shape: 'pants', color: '#86a8c8', to: ['6b2c8ec60913a4379498e44a', '6b291ae4446f76c28bbd62cc'] },
  { shape: 'knit', color: '#66676c', to: ['6b02082cc0973f8c080becb6'] },
  { shape: 'raincoat', color: '#3c3f42', to: ['6b1870a6942234f24a3d7a2c', '6b187013942234f24a3d78c3'] },
  { shape: 'blouson', color: '#36363a', to: ['6b187019942234f24a3d78d3', '6b291ae4446f76c28bbd5994'] },
  { shape: 'coat', color: '#4b382c', to: ['6b291ae4446f76c28bbd65ba'] },
  { shape: 'pants', color: '#3b3b40', to: ['6b292d794d3644b1850ca6e5', '697fbf039a8daea7a5b7d122'] },
];

/** 지금 세일 중이고 재고가 있는 옷이 있는 짝만 남깁니다. 첫 번째 옷의 세일이 끝나면 다음 것을 씁니다. */
export function livePairs(picks: Pick[], products: NormalizedProduct[]): Pair[] {
  const byId = new Map(products.filter(p => p.onSale && p.inStock !== false && p.imageUrl).map(p => [p.id, p]));
  return picks.flatMap(({ to, ...pick }) => {
    const found = to.map(key => byId.get(key)).find(Boolean);
    return found
      ? [{ ...pick, to: { id: found.id, name: found.name, brand: found.brandName, price: found.salePrice, imageUrl: found.imageUrl } }]
      : [];
  });
}

/** 날마다 다른 짝부터 보여 줍니다. day는 1970년부터 센 날 수입니다. */
export function startFrom<T>(list: T[], day: number): T[] {
  const start = list.length ? day % list.length : 0;
  return [...list.slice(start), ...list.slice(0, start)];
}
