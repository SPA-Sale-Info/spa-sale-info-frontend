import type { NextApiRequest, NextApiResponse } from 'next'
import { catalogPhotoPath } from '../../utils/imageSearch'

// 픽셀 대조에는 재압축하지 않은 공개 상품 사진만 사용합니다. 업로드 사진은 받지 않습니다.
export default async function catalogPhoto(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') return res.setHeader('Allow', 'GET').status(405).end()
  const { url } = req.query
  if (typeof url !== 'string' || !catalogPhotoPath(url)) return res.status(400).end()
  try {
    const source = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(4500) })
    const type = source.headers.get('content-type')?.split(';')[0]
    if (!source.ok || !source.body || !type || !['image/jpeg', 'image/webp', 'image/png'].includes(type)) {
      await source.body?.cancel()
      return res.status(502).end()
    }
    // Content-Length가 없거나 압축된 응답도 실제 바이트 수에 상한을 적용합니다.
    const reader = source.body.getReader()
    const chunks: Uint8Array[] = []
    let bytes = 0
    while (true) {
      const { value, done } = await reader.read()
      if (done) break
      bytes += value.byteLength
      if (bytes >= 4 * 1024 * 1024) {
        await reader.cancel()
        return res.status(413).end()
      }
      chunks.push(value)
    }
    res.setHeader('Content-Type', type)
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=3600')
    return res.send(Buffer.concat(chunks))
  } catch {
    return res.status(502).end()
  }
}
