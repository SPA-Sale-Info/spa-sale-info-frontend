// 실제 수신처가 설정되기 전에는 문의 내용이나 개인정보를 입력받지 않습니다.
import Link from 'next/link';
import SEO from '../components/SEO';
import TopBar from '../components/TopBar';
import styles from '../styles/Legal.module.css';
import contactStyles from '../styles/Contact.module.css';

export default function Contact() {
  const email = process.env.NEXT_PUBLIC_SUPPORT_EMAIL?.trim()
  return (
    <div className={styles.container}>
      <SEO
        title="문의하기 - DUPE"
        description="DUPE에 대한 문의, 제안, 피드백을 보내주세요. 언제나 열려 있어요."
        canonical="https://spa-sale-info.com/contact"
      />

      <div className={styles.content}>
        <TopBar title="문의하기" />
        <header className={styles.header}>
          <p className={styles.subtitle}>궁금한 점이나 제안이 있으면 언제든 연락 주세요</p>
        </header>

        <main className={styles.main}>
          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>상품 오류 · 권리 침해 · 개인정보 문의</h2>
            {email ? (
              <p className={styles.text}>
                <a className={styles.link} href={`mailto:${email}`}>{email}</a>로 문의해 주세요.
                상품 관련 문의에는 상품 링크와 확인할 내용을 포함해 주세요.
                비밀번호, 신분증, 결제 정보는 보내지 마세요.
              </p>
            ) : <p className={styles.text}>현재 이메일 접수처를 확인하고 있어요. 이 페이지에서는 문의 내용을 수집하지 않습니다.</p>}
          </section>

          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>자주 묻는 질문</h2>

            <div className={contactStyles.faqItem}>
              <h3 className={contactStyles.faqQuestion}>Q. 회원가입이 필요한가요?</h3>
              <p className={styles.text}>
                아니요! DUPE는 회원가입 없이 모든 기능을 무료로 이용할 수 있어요.
                찜과 알림 설정은 브라우저 식별값을 이용해 서버에 저장해요.
              </p>
            </div>

            <div className={contactStyles.faqItem}>
              <h3 className={contactStyles.faqQuestion}>Q. 상품 정보는 어디서 가져오나요?</h3>
              <p className={styles.text}>
                브랜드별로 상품 정보를 주기적으로 수집해요. 실제 가격과 재고는 공식몰에서 확인해 주세요.
              </p>
            </div>

            <div className={contactStyles.faqItem}>
              <h3 className={contactStyles.faqQuestion}>Q. 구매는 어떻게 하나요?</h3>
              <p className={styles.text}>
                DUPE는 정보 제공 서비스예요. 상품을 클릭하면 해당 브랜드의
                공식 웹사이트로 연결되어 안전하게 구매할 수 있어요.
              </p>
            </div>

          </section>
          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>서비스 운영 정보</h2>
            <div className={styles.contact}>
              <p>
                <strong>서비스명</strong>: DUPE<br/>
                <strong>운영자</strong>: 개인 프로젝트<br/>
                <strong>호스팅</strong>: Vercel
              </p>
              <p className={styles.text}>
                <Link href="/privacy" className={styles.link}>개인정보처리방침</Link> |{' '}
                <Link href="/terms" className={styles.link}>이용약관</Link>
              </p>
            </div>
          </section>
        </main>
      </div>
    </div>
  )
}
