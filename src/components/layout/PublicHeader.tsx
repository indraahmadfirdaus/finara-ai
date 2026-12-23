import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { ThemeButton } from '@/components/landing/LandingControls'

export default function PublicHeader({ showHome = true }: { showHome?: boolean }) {
  return (
    <header className="public-nav">
      <Link href="/" className="finara-wordmark" aria-label="Finara, beranda">finara<span>.</span></Link>
      <div className="public-nav-actions">
        {showHome && <Link href="/" className="finara-text-link"><ArrowLeft size={15} /> Beranda</Link>}
        <ThemeButton />
      </div>
    </header>
  )
}
