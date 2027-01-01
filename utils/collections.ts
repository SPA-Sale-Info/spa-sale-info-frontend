import { BRAND_CODES, BRAND_METADATA, type Brand, type Category } from '../types'

// 실제 노출 상품이 있는 분류만 탐색 링크와 사이트맵에 공유합니다.
const categories: Record<Category, string> = {
  TOP: '상의·원피스', BOTTOM: '하의', OUTER: '아우터', SHOES: '신발', ETC: '기타 패션',
}
export const collections = [
  ...BRAND_CODES.filter(code => code !== 'UNKNOWN').map(brand => ({
    path: '/brands/' + brand.toLowerCase(), label: BRAND_METADATA[brand].name, brands: [brand],
  })),
  ...(Object.keys(categories) as Category[]).map(category => ({
    path: '/categories/' + category.toLowerCase(), label: categories[category], categories: [category],
  })),
]

export function visibleCollections(entries: { norm: { brand: Brand; category: Category } }[]) {
  return collections.filter(item => entries.some(({ norm }) =>
    'brands' in item ? item.brands[0] === norm.brand : item.categories.includes(norm.category)))
}
