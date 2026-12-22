import Link from 'next/link'
import { ArrowDown, ArrowUpRight } from 'lucide-react'
import LandingCapabilities from '@/components/landing/LandingCapabilities'
import HeroArtwork from '@/components/landing/HeroArtwork'
import LandingDemo from '@/components/landing/LandingDemo'
import LandingPerches, { LandingPerch } from '@/components/landing/LandingPerches'
import { ThemeButton } from '@/components/landing/LandingControls'
import styles from '@/components/landing/landing.module.css'

export default function LandingPage() {
  return (
    <div className={styles.site}>
      <header className={styles.header}>
        <Link href="/" className="finara-wordmark" aria-label="Finara, beranda">finara<span>.</span></Link>
        <nav aria-label="Navigasi utama">
          <a href="#fitur" className={styles.navFeature}>Fitur</a>
          <Link href="/support" className={styles.navFeature}>Dukungan</Link>
          <ThemeButton />
          <Link href="/login" className="finara-button compact">Masuk <ArrowUpRight size={16} /></Link>
        </nav>
      </header>

      <main>
        <LandingPerches>
          <section id="section-hero" className={styles.hero}>
            <div className={styles.heroCopy}>
              <h1>Urus uang,<br />lewat obrolan<span>.</span></h1>
              <p>Catat transaksi, pantau pengeluaran, dan sisihkan tabungan. Mulai dengan satu pesan.</p>
              <div className={styles.actions}>
                <Link href="/login" className="finara-button">Mulai pakai Finara <ArrowUpRight size={18} /></Link>
                <a className="finara-text-link" href="#section-chat">Lihat contoh <ArrowDown size={16} /></a>
              </div>
            </div>
            <div className={styles.heroArt}>
              <HeroArtwork />
              <LandingPerch name="hero" />
            </div>
          </section>

          <section id="section-chat" className={styles.demoSection}>
            <div>
              <h2>Tanya Finara<span>.</span></h2>
            </div>
            <div className={styles.demoPerch}>
              <LandingPerch name="demo" />
              <LandingDemo />
            </div>
          </section>
        </LandingPerches>

        <LandingCapabilities />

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
        <div><a href="#fitur">Fitur</a><Link href="/support">Dukung Dev</Link></div>
      </footer>
    </div>
  )
}
