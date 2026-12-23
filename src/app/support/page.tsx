import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import PublicHeader from '@/components/layout/PublicHeader'
import MascotOrb from '@/components/landing/MascotOrb'

export default function SupportPage() {
  return (
    <div className="public-page">
      <PublicHeader />
      <main className="public-split">
        <div className="public-copy">
          <h1 className="public-title">Dukung Dev<span>.</span></h1>
          <p>Aku Indra, yang bikin Finara. Kalau Finara berguna buatmu, kamu bisa traktir aku kopi lewat Saweria. Finara tetap gratis.</p>
          <a className="finara-button" href="https://saweria.co/indrafrds" target="_blank" rel="noopener noreferrer">
            Traktir di Saweria <ArrowUpRight size={17} />
            <span className="sr-only"> (buka tab baru)</span>
          </a>
        </div>
        <div className="public-art" aria-hidden="true">
          <svg viewBox="0 0 170 155" fill="none">
            <g stroke="var(--art-ink)" strokeWidth="2" strokeLinejoin="round">
              <path d="m13 105 71-36 73 34v11l-73 34-71-32z" fill="var(--art-edge)" />
              <path d="m13 105 71-36 73 34-73 34z" fill="var(--bg-surface)" />
              <path d="M114 55q30-5 27 15-2 17-25 20l2-10q14-4 14-12 0-8-16-4z" fill="var(--art-cover)" />
              <path d="m45 55 10 51q30 17 57-1l11-50Z" fill="var(--art-cover)" />
              <path d="M61 67l6 39" stroke="var(--art-edge)" strokeWidth="5" strokeLinecap="round" />
              <ellipse cx="84" cy="55" rx="39" ry="17" fill="var(--art-cream)" />
              <ellipse cx="84" cy="56" rx="29" ry="10" fill="var(--art-gold)" />
              <path d="M73 32c-12-10 4-15 1-23m19 22c-8-10 6-15 4-23" stroke="var(--art-indigo)" strokeLinecap="round" />
            </g>
          </svg>
          <MascotOrb state="wave" size={72} />
        </div>
      </main>
      <footer className="public-nav">
        <Link href="/" className="finara-wordmark" aria-label="Finara, beranda">finara<span>.</span></Link>
        <Link href="/chat" className="finara-text-link">Buka Finara</Link>
      </footer>
    </div>
  )
}
