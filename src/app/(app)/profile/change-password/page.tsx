'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Eye, EyeOff, Loader2, CheckCircle2 } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import WorkspacePage from '@/components/layout/WorkspacePage'

export default function ChangePasswordPage() {
  const router = useRouter()
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [showCurrent, setShowCurrent] = useState(false)
  const [showNext, setShowNext] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    if (next.length < 6) { setError('Password baru minimal 6 karakter.'); return }
    if (next !== confirm) { setError('Konfirmasi password tidak cocok.'); return }

    setLoading(true)
    const supabase = createClient()

    // Re-authenticate with current password first
    const { data: { user } } = await supabase.auth.getUser()
    if (!user?.email) { setError('Sesi tidak valid, silakan login ulang.'); setLoading(false); return }

    const { error: signInErr } = await supabase.auth.signInWithPassword({
      email: user.email,
      password: current,
    })
    if (signInErr) { setError('Password saat ini salah.'); setLoading(false); return }

    const { error: updateErr } = await supabase.auth.updateUser({ password: next })
    if (updateErr) { setError(updateErr.message); setLoading(false); return }

    setSuccess(true)
    setLoading(false)
    setTimeout(() => router.back(), 1800)
  }

  return (
    <WorkspacePage title="Ganti kata sandi" back={{ href: '/profile', label: 'Profil' }}>
      {success ? (
        <p role="status" className="flex items-center gap-2" style={{ color: 'var(--success)' }}>
          <CheckCircle2 size={19} /> Kata sandi berhasil diubah.
        </p>
      ) : (
        <form onSubmit={handleSubmit} className="workspace-form">
          <label htmlFor="current-password">Kata sandi saat ini</label>
          <div className="password-field">
            <input id="current-password" autoComplete="current-password" type={showCurrent ? 'text' : 'password'} value={current} onChange={e => setCurrent(e.target.value)} required />
            <button type="button" className="icon-button" onClick={() => setShowCurrent(!showCurrent)} aria-label={showCurrent ? 'Sembunyikan kata sandi saat ini' : 'Lihat kata sandi saat ini'}>
              {showCurrent ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </div>
          <label htmlFor="new-password">Kata sandi baru</label>
          <div className="password-field">
            <input id="new-password" autoComplete="new-password" type={showNext ? 'text' : 'password'} value={next} onChange={e => setNext(e.target.value)} required aria-describedby="password-hint" />
            <button type="button" className="icon-button" onClick={() => setShowNext(!showNext)} aria-label={showNext ? 'Sembunyikan kata sandi baru' : 'Lihat kata sandi baru'}>
              {showNext ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </div>
          <p id="password-hint">Minimal 6 karakter.</p>
          <label htmlFor="confirm-password">Ulangi kata sandi baru</label>
          <input id="confirm-password" autoComplete="new-password" type="password" value={confirm} onChange={e => setConfirm(e.target.value)} required />
          {error && <p role="alert" style={{ color: 'var(--danger)' }}>{error}</p>}
          <button className="finara-button mt-3" type="submit" disabled={loading || !current || !next || !confirm}>
            {loading && <Loader2 size={16} className="animate-spin" />}
            {loading ? 'Menyimpan?' : 'Simpan kata sandi'}
          </button>
        </form>
      )}
    </WorkspacePage>
  )
}
