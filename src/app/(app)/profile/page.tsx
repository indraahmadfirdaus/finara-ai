'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Moon, LogOut, ArrowUpRight, Info, Coffee } from 'lucide-react'
import WorkspacePage from '@/components/layout/WorkspacePage'
import { createClient } from '@/lib/supabase/client'
import { formatIDR } from '@/lib/utils/currency'
import { useTheme } from '@/lib/theme'

interface Stats {
  income: number
  expense: number
}

export default function ProfilePage() {
  const router = useRouter()
  const { theme, toggle } = useTheme()
  const [email, setEmail] = useState('')
  const [fullName, setFullName] = useState('')
  const [avatarUrl, setAvatarUrl] = useState('')
  const [stats, setStats] = useState<Stats>({ income: 0, expense: 0 })
  const [statsLoaded, setStatsLoaded] = useState(false)

  useEffect(() => {
    const supabase = createClient()
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user?.email) setEmail(user.email)
      if (user?.user_metadata?.full_name) setFullName(user.user_metadata.full_name)
      if (user?.user_metadata?.avatar_url) setAvatarUrl(user.user_metadata.avatar_url)
    })
    fetch('/api/transactions?period=month&limit=200')
      .then((r) => r.json())
      .then((data) => {
        const txs = data.transactions ?? []
        setStats({
          income: txs.filter((t: { type: string }) => t.type === 'income').reduce((s: number, t: { amount: number }) => s + t.amount, 0),
          expense: txs.filter((t: { type: string }) => t.type === 'expense').reduce((s: number, t: { amount: number }) => s + t.amount, 0),
        })
        setStatsLoaded(true)
      })
  }, [])

  async function handleLogout() {
    const supabase = createClient()
    await supabase.auth.signOut()
    router.push('/login')
  }

  const initial = email ? email[0].toUpperCase() : '?'
  const displayName = fullName || (email ? email.split('@')[0] : '')

  return (
    <WorkspacePage title="Profil">
      <div className="workspace-reading space-y-6">
        <section className="flex items-center gap-4 pb-4">
          <div className="profile-avatar">
            {avatarUrl ? (
              // The provider's avatar can come from a user-controlled host.
              // eslint-disable-next-line @next/next/no-img-element
              <img src={avatarUrl} alt="" width={64} height={64} referrerPolicy="no-referrer" />
            ) : <span aria-hidden="true">{initial}</span>}
          </div>
          <div className="min-w-0">
            <h2 className="text-xl font-semibold break-words">{displayName || 'Akun Finara'}</h2>
            {email && <p className="text-sm break-all" style={{ color: 'var(--text-secondary)' }}>{email}</p>}
          </div>
        </section>
        <section className="workspace-section">
          <h2>Bulan ini</h2>
          <dl className="mt-3 grid grid-cols-2 gap-3">
            <div><dt className="text-sm">Pemasukan</dt><dd className="workspace-value">{statsLoaded ? formatIDR(stats.income) : '—'}</dd></div>
            <div><dt className="text-sm">Pengeluaran</dt><dd className="workspace-value">{statsLoaded ? formatIDR(stats.expense) : '—'}</dd></div>
          </dl>
        </section>
        <section className="workspace-section">
          <h2>Pengaturan</h2>
          <ul className="workspace-ledger profile-settings mt-3">
            <li>
              <button type="button" aria-pressed={theme === 'dark'} onClick={toggle}>
                <Moon size={18} aria-hidden="true" /><span>Mode gelap</span><span className="profile-switch" aria-hidden="true" />
              </button>
            </li>
            <li><Link href="/about"><Info size={18} aria-hidden="true" /><span>Tentang Finara</span><ArrowUpRight size={17} aria-hidden="true" /></Link></li>
            <li><Link href="/support"><Coffee size={18} aria-hidden="true" /><span>Dukung Dev</span><ArrowUpRight size={17} aria-hidden="true" /></Link></li>
            <li><button className="profile-logout" type="button" onClick={handleLogout}><LogOut size={18} aria-hidden="true" /><span>Keluar</span></button></li>
          </ul>
        </section>
      </div>
    </WorkspacePage>
  )
}
