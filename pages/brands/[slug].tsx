// 브랜드와 카테고리는 동일한 상품 목록과 페이지 규칙을 사용합니다.
import { collectionProps } from '../../components/SaleCollection'
export { default } from '../../components/SaleCollection'
export const getServerSideProps = collectionProps
