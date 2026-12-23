'use client'

import { useState, useEffect, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { formatIDR } from '@/lib/utils/currency'
import { formatRelative } from '@/lib/utils/date'
import { Plus, X, Loader2, User, CheckCircle } from 'lucide-react'
import WorkspacePage from '@/components/layout/WorkspacePage'
import WorkspaceDialog from '@/components/layout/WorkspaceDialog'
import WorkspaceError from '@/components/shared/WorkspaceError'
import SkeletonLoader from '@/components/shared/SkeletonLoader'
import EmptyState from '@/components/shared/EmptyState'

interface Debt {
  id: string
  person: string
  amount: number
  type: 'owe' | 'lent'
  note: string | null
  settled: boolean
  created_at: string
}

type TabType = 'owe' | 'lent' | 'settled'

const containerVariants = { animate: { transition: { staggerChildren: 0.05 } } }
const itemVariants = { initial: { y: 10, opacity: 0 }, animate: { y: 0, opacity: 1 } }

const TAB_LABELS: Record<TabType, string> = { owe: 'Hutangku', lent: 'Piutangku', settled: 'Lunas' }

export default function DebtsPage() {
  const [debts, setDebts] = useState<Debt[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [settleError, setSettleError] = useState('')
  const [tab, setTab] = useState<TabType>('owe')
  const [showForm, setShowForm] = useState(false)
  const [formPerson, setFormPerson] = useState('')
  const [formAmount, setFormAmount] = useState('')
  const [formNote, setFormNote] = useState('')
  const [formType, setFormType] = useState<'owe' | 'lent'>('owe')
  const [saving, setSaving] = useState(false)
  const [settledDebts, setSettledDebts] = useState<Debt[]>([])
  const [settledLoading, setSettledLoading] = useState(false)
  const [settledError, setSettledError] = useState(false)

  const fetchDebts = useCallback(async (signal?: AbortSignal) => {
    try {
      const res = await fetch('/api/debts?settled=false', { signal })
      if (!res.ok) throw new Error("Data unavailable")
      const data = await res.json()
      if (signal?.aborted) return
      setDebts(data.debts ?? [])
      setLoadError(false)
    } catch {
      if (!signal?.aborted) setLoadError(true)
    } finally {
      if (!signal?.aborted) setLoading(false)
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    const start = setTimeout(() => { void fetchDebts(controller.signal) }, 0)
    return () => { clearTimeout(start); controller.abort() }
  }, [fetchDebts])

  useEffect(() => {
    if (tab !== 'settled') return
    const controller = new AbortController()
    fetch('/api/debts?settled=true', { signal: controller.signal })
      .then(r => { if (!r.ok) throw new Error('Data unavailable'); return r.json() })
      .then(d => { if (!controller.signal.aborted) setSettledDebts(d.debts ?? []) })
      .catch(() => { if (!controller.signal.aborted) setSettledError(true) })
      .finally(() => { if (!controller.signal.aborted) setSettledLoading(false) })
    return () => controller.abort()
  }, [tab])

  async function handleCreate() {
    if (!formPerson || !formAmount) return
    setSaveError('')
    setSaving(true)
    try {
      const response = await fetch('/api/debts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ person: formPerson, amount: parseInt(formAmount), type: formType, note: formNote || undefined }),
      })
      if (!response.ok) throw new Error('Perubahan ditolak')
      await fetchDebts()
      setShowForm(false)
      setFormPerson('')
      setFormAmount('')
      setFormNote('')
    } catch {
      setSaveError('Perubahan gagal disimpan. Periksa isian lalu coba lagi.')
    } finally {
      setSaving(false)
    }
  }

  async function handleSettle(id: string) {
    setSettleError('')
    try {
      const res = await fetch('/api/debts', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      })
      if (!res.ok) throw new Error('Pelunasan ditolak')
      setDebts(prev => prev.filter(debt => debt.id !== id))
    } catch {
      setSettleError('Catatan gagal ditandai lunas. Coba lagi.')
    }
  }

  const filtered = debts.filter((d) => d.type === tab)
  const totalOwe = debts.filter((d) => d.type === 'owe').reduce((s, d) => s + d.amount, 0)
  const totalLent = debts.filter((d) => d.type === 'lent').reduce((s, d) => s + d.amount, 0)

  return (
    <WorkspacePage title="Hutang & piutang" action={<button type="button" className="finara-button" onClick={() => { setSaveError(''); setShowForm(true) }}><Plus size={17} />Tambah catatan</button>}>

      <div className="min-w-0">
        <dl className="workspace-summary debt-summary">
          <div><dt>Hutang aktif</dt><dd className="workspace-value" style={{ color: 'var(--danger)' }}>{loading || loadError ? '\u2014' : formatIDR(totalOwe)}</dd></div>
          <div><dt>Piutang aktif</dt><dd className="workspace-value" style={{ color: 'var(--success)' }}>{loading || loadError ? '\u2014' : formatIDR(totalLent)}</dd></div>
        </dl>
        {/* Tabs */}
        <div className="flex relative mb-4">
          {(['owe', 'lent', 'settled'] as TabType[]).map((t) => (
            <button key={t} aria-pressed={tab === t} onClick={() => { if (t === 'settled' && tab !== t) { setSettledLoading(true); setSettledError(false) }; setTab(t) }} className="relative flex-1 py-2 text-xs font-semibold transition-colors"
              style={{ color: tab === t ? 'var(--accent-light)' : 'var(--text-muted)' }}>
              {TAB_LABELS[t]}
              {tab === t && (
                <motion.div layoutId="debt-tab-pill" className="absolute bottom-0 left-0 right-0 h-0.5 rounded-full"
                  style={{ background: 'var(--button-bg)', color: 'var(--button-text)' }} transition={{ type: 'spring', stiffness: 400, damping: 30 }} />
              )}
            </button>
          ))}
        </div>

        {settleError && <p role="alert" className="workspace-feedback">{settleError}</p>}
        {tab !== 'settled' && (
          loadError ? <WorkspaceError onRetry={() => { setLoading(true); setLoadError(false); void fetchDebts() }} /> : loading ? (
            <div className="space-y-3">{[1, 2].map((i) => <SkeletonLoader key={i} variant="card" />)}</div>
          ) : filtered.length === 0 ? (
            <EmptyState
              title={tab === 'owe' ? 'Tidak ada hutang' : 'Tidak ada piutang'}
              concept="debt"
            />
          ) : (
            <motion.div variants={containerVariants} initial={false} animate="animate" className="workspace-ledger">
              <AnimatePresence>
                {filtered.map((d) => (
                  <motion.div key={d.id} variants={itemVariants}
                    exit={{ x: -100, opacity: 0, height: 0 }}
                    className="py-4">
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-2">
                        <div className="w-9 h-9 rounded-xl flex items-center justify-center"
                          style={{ background: d.type === 'owe' ? 'rgba(239,68,68,0.12)' : 'rgba(34,197,94,0.12)' }}>
                          <User size={16} style={{ color: d.type === 'owe' ? 'var(--danger)' : 'var(--success)' }} />
                        </div>
                        <div>
                          <p className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>{d.person}</p>
                          {d.note && <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{d.note}</p>}
                          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{formatRelative(d.created_at)}</p>
                        </div>
                      </div>
                      <div className="flex flex-col items-end gap-2">
                        <p className="text-sm font-bold" style={{ color: d.type === 'owe' ? 'var(--danger)' : 'var(--success)' }}>
                          {formatIDR(d.amount)}
                        </p>
                        <motion.button whileTap={{ scale: 0.9 }} onClick={() => handleSettle(d.id)}
                          className="flex items-center gap-1 text-xs px-2.5 py-2 rounded-lg font-medium"
                          style={{ background: 'rgba(34,197,94,0.12)', color: 'var(--success)' }}>
                          <CheckCircle size={12} /> Lunas
                        </motion.button>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
            </motion.div>
          )
        )}

        {tab === 'settled' && (
          settledError ? <p role="alert" className="text-sm">Riwayat gagal dimuat. Pilih tab lain lalu buka kembali.</p> : settledLoading ? (
            <div className="space-y-3">{[1, 2].map((i) => <SkeletonLoader key={i} variant="card" />)}</div>
          ) : settledDebts.length === 0 ? (
            <EmptyState concept="debt" title="Belum ada yang lunas" description="Hutang dan piutang yang sudah diselesaikan akan muncul di sini" />
          ) : (
            <motion.div variants={containerVariants} initial={false} animate="animate" className="workspace-ledger">
              {settledDebts.map((d) => (
                <motion.div key={d.id} variants={itemVariants}
                  className="flex items-center gap-3"
                  style={{ background: 'var(--bg-surface)', border: '1px solid var(--border)', opacity: 0.7 }}>
                  <div className="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0"
                    style={{ background: 'rgba(107,114,128,0.12)' }}>
                    <CheckCircle size={13} style={{ color: 'var(--text-muted)' }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold" style={{ color: 'var(--text-secondary)', textDecoration: 'line-through', opacity: 0.5 }}>{d.person}</p>
                    <p className="text-xs" style={{ color: 'var(--text-muted)', opacity: 0.5 }}>
                      {d.type === 'owe' ? 'Hutang' : 'Piutang'}{d.note ? ` · ${d.note}` : ''}
                    </p>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <p className="text-xs font-bold" style={{ color: 'var(--text-muted)', textDecoration: 'line-through', opacity: 0.5 }}>{formatIDR(d.amount)}</p>
                    <span className="text-xs px-1.5 py-0.5 rounded-full font-semibold"
                      style={{ background: 'rgba(34,197,94,0.1)', color: 'var(--success)' }}>Lunas</span>
                  </div>
                </motion.div>
              ))}
            </motion.div>
          )
        )}
      </div>


      <AnimatePresence>
        {showForm && (
          <WorkspaceDialog label="Tambah Hutang/Piutang" error={saveError} onClose={() => { setSaveError(''); setShowForm(false) }}>
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-bold" style={{ color: 'var(--text-primary)' }}>Tambah Hutang/Piutang</h3>
            <button type="button" aria-label="Tutup" onClick={() => setShowForm(false)} style={{ color: 'var(--text-muted)' }}><X size={18} /></button>
          </div>

          <div className="flex gap-2 mb-3">
            {(['owe', 'lent'] as ('owe' | 'lent')[]).map((t) => (
              <button key={t} onClick={() => setFormType(t)}
                className="flex-1 py-2 rounded-xl text-xs font-medium transition-all"
                style={formType === t ? { background: 'var(--accent)', color: 'white' } : { background: 'var(--bg-elevated)', color: 'var(--text-secondary)', border: '1px solid var(--border)' }}>
                {t === 'owe' ? 'Hutangku' : 'Piutangku'}
              </button>
            ))}
          </div>

          <div className="space-y-3">
            <label className="workspace-label" htmlFor="debts-form-person">Nama</label>
            <input id="debts-form-person" type="text" value={formPerson} onChange={(e) => setFormPerson(e.target.value)} placeholder="Nama orang"
              className="w-full px-4 py-3 rounded-xl text-sm outline-none"
              style={{ background: 'var(--bg-elevated)', color: 'var(--text-primary)', border: '1px solid var(--border)' }} />
            <label className="workspace-label" htmlFor="debts-form-amount">Jumlah (Rp)</label>
            <input id="debts-form-amount" inputMode="numeric" type="number" value={formAmount} onChange={(e) => setFormAmount(e.target.value)} placeholder="Jumlah (Rp)"
              className="w-full px-4 py-3 rounded-xl text-sm outline-none"
              style={{ background: 'var(--bg-elevated)', color: 'var(--text-primary)', border: '1px solid var(--border)' }} />
            <label className="workspace-label" htmlFor="debts-form-note">Catatan (opsional)</label>
            <input id="debts-form-note" type="text" value={formNote} onChange={(e) => setFormNote(e.target.value)} placeholder="Keterangan (opsional)"
              className="w-full px-4 py-3 rounded-xl text-sm outline-none"
              style={{ background: 'var(--bg-elevated)', color: 'var(--text-primary)', border: '1px solid var(--border)' }} />
            <motion.button whileTap={{ scale: 0.97 }} onClick={handleCreate} disabled={saving || !formPerson || !formAmount}
              className="finara-button">
              {saving ? <Loader2 size={15} className="animate-spin" /> : null}
              Simpan
            </motion.button>
          </div>
        </WorkspaceDialog>
        )}
      </AnimatePresence>
    </WorkspacePage>
  )
}
