import Link from 'next/link'
import { ArrowDown, ArrowRight, ArrowUpRight } from 'lucide-react'
import FinanceIllustration from '@/components/shared/FinanceIllustration'
import HeroArtwork from '@/components/landing/HeroArtwork'
import LandingDemo from '@/components/landing/LandingDemo'
import LandingPerches, { LandingPerch } from '@/components/landing/LandingPerches'
import { ThemeButton } from '@/components/landing/LandingControls'
import styles from '@/components/landing/landing.module.css'

const capabilities = [
  { icon: 'receipt', title: 'Catat transaksi', description: 'Ketik pengeluaran atau unggah foto struk. Finara merapikannya ke dalam kategori yang sesuai.' },
  { icon: 'chart', title: 'Pahami pola belanja', description: 'Lihat pemasukan, pengeluaran, dan pos belanja terbesar dalam ringkasan bulanan.' },
  { icon: 'savings', title: 'Rencanakan ke depan', description: 'Atur anggaran dan tujuan tabungan, lalu pantau progresnya sambil jalan.' },
] as const

export default function LandingPage() {
  return (
    <div className={styles.site}>
      <header className={styles.header}>
        <Link href="/" className="finara-wordmark" aria-label="Finara, beranda">finara<span>.</span></Link>
        <nav aria-label="Navigasi utama">
          <Link href="/features" className={styles.navFeature}>Fitur</Link>
          <Link href="/support" className={styles.navFeature}>Dukungan</Link>
          <ThemeButton />
          <Link href="/login" className="finara-button compact">Masuk <ArrowUpRight size={16} /></Link>
        </nav>
      </header>

      <main>
        <LandingPerches>
          <section id="section-hero" className={styles.hero}>
            <div className={styles.heroCopy}>
              <p className="metadata">Asisten keuangan pribadi</p>
              <h1>Urus uang,<br />lewat obrolan<span>.</span></h1>
              <p>Catat transaksi, pantau pengeluaran, dan sisihkan tabungan. Mulai dengan satu pesan.</p>
              <div className={styles.actions}>
                <Link href="/login" className="finara-button">Mulai pakai Finara <ArrowUpRight size={18} /></Link>
                <a className="finara-text-link" href="#section-chat">Coba demo <ArrowDown size={16} /></a>
              </div>
            </div>
            <div className={styles.heroArt}>
              <HeroArtwork />
              <LandingPerch name="hero" />
            </div>
          </section>

          <section id="section-chat" className={styles.demoSection}>
            <div className={styles.sectionCopy}>
              <h2>Mulai dengan<br />satu pesan<span>.</span></h2>
              <p>Pilih contoh untuk melihat cara Finara mencatat transaksi dan menjawab pertanyaan tentang uangmu.</p>
            </div>
            <div className={styles.demoPerch}>
              <LandingPerch name="demo" />
              <LandingDemo />
            </div>
          </section>
        </LandingPerches>

        <section id="section-fitur" className={styles.capabilities}>
          <h2>Dari catatan ke rencana<span>.</span></h2>
          <div className={styles.capabilityGrid}>
            {capabilities.map(({ icon, title, description }) => (
              <article key={title}>
                <FinanceIllustration concept={icon} />
                <h3>{title}</h3>
                <p>{description}</p>
              </article>
            ))}
          </div>
          <Link href="/features" className="finara-text-link">Lihat semua fitur <ArrowRight size={16} /></Link>
        </section>

        <section id="section-cta" className={styles.closing}>
          <div>
            <h2>Catat pengeluaran pertamamu<span>.</span></h2>
            <p>Masuk dengan Google untuk mulai mencatat.</p>
          </div>
          <Link href="/login" className="finara-button">Mulai pakai Finara <ArrowUpRight size={18} /></Link>
        </section>
      </main>

      <footer className={styles.footer}>
        <Link href="/" className="finara-wordmark" aria-label="Finara, beranda">finara<span>.</span></Link>
        <div><Link href="/features">Fitur</Link><Link href="/support">Dukungan</Link></div>
      </footer>
    </div>
  )
}
