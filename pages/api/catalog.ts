import type { NextApiRequest, NextApiResponse } from 'next'
import { fetchSaleProducts } from '../../utils/api'
import { BRAND_CODES, type Category, type Gender } from '../../types'

// 홈에서 사용하는 단일 선택 필터만 허용하고 페이지 크기는 고정합니다.
export default async function catalog(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') return res.setHeader('Allow', 'GET').status(405).end()
  const { page = '0', size = '12', brands, genders, categories, keyword, maxPrice, minDiscountRate,
    sortBy = 'discount', sortDirection = 'desc' } = req.query
  const brand = BRAND_CODES.find(code => code === brands)
  const gender = (['MAN', 'WOMAN', 'UNISEX'] as Gender[]).find(code => code === genders)
  const category = (['TOP', 'BOTTOM', 'OUTER', 'SHOES', 'ETC'] as Category[]).find(code => code === categories)
  if (Object.values(req.query).some(Array.isArray) || size !== '12' || !/^\d{1,6}$/.test(String(page)) ||
      (brands && !brand) || (genders && !gender) || (categories && !category) ||
      (keyword !== undefined && (typeof keyword !== 'string' || keyword.length > 200)) ||
      [maxPrice, minDiscountRate].some(n => n !== undefined && !/^\d{1,10}$/.test(String(n))) ||
      (sortBy !== 'mixed' && sortBy !== 'discount' && sortBy !== 'price' && sortBy !== 'createdAt') ||
      (sortDirection !== 'asc' && sortDirection !== 'desc')) {
    return res.status(400).json({ success: false })
  }
  try {
    const data = await fetchSaleProducts({
      page: Number(page), size: 12, sortBy, sortDirection, keyword,
      brands: brand && [brand], genders: gender && [gender], categories: category && [category],
      maxPrice: maxPrice === undefined ? undefined : Number(maxPrice),
      minDiscountRate: minDiscountRate === undefined ? undefined : Number(minDiscountRate),
    })
    if (!keyword) res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=86400')
    return res.json({ success: true, data })
  } catch {
    // 수집 API 장애를 빈 카탈로그로 캐시하지 않습니다.
    return res.status(503).json({ success: false })
  }
}
