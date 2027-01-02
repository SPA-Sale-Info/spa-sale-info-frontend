/**
 * ProductPhoto.tsx - 공식몰 상품 사진
 *
 * 부모 상자를 꽉 채웁니다(부모에 position: relative와 크기가 있어야 합니다).
 * 사진 서버가 직접 요청을 막으면 우리 서버를 거쳐 한 번 더 받고, 그것도 안 되면 대체 그림을 보여 줍니다.
 */
import Image from 'next/image';
import { catalogPhotoPath } from '../utils/imageSearch';

const PLACEHOLDER = '/placeholder-product.jpg';

interface ProductPhotoProps {
  src: string;
  alt: string;
  sizes: string;
  className?: string;
  eager?: boolean;   // 첫 화면에 보이는 사진이면 true (나머지는 스크롤할 때 받음)
}

export default function ProductPhoto({ src, alt, sizes, className, eager = false }: ProductPhotoProps) {
  return (
    <Image
      loading={eager ? 'eager' : 'lazy'}
      fetchPriority={eager ? 'high' : 'auto'}
      src={src}
      referrerPolicy="no-referrer"
      onError={({ currentTarget }) => {
        const current = currentTarget.getAttribute('src');
        if (current === PLACEHOLDER) return;
        const proxied = catalogPhotoPath(src);
        // srcset이 남아 있으면 브라우저가 src를 쓰지 않으므로 함께 비웁니다.
        currentTarget.srcset = '';
        currentTarget.src = proxied && current !== proxied ? proxied : PLACEHOLDER;
      }}
      alt={alt}
      fill
      className={className}
      sizes={sizes}
    />
  );
}
