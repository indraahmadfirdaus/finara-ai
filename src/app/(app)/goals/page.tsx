'use client'

import { useState, useEffect, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { formatIDR } from '@/lib/utils/currency'
import { Plus, X, Loader2, Target, CheckCircle } from 'lucide-react'
import WorkspacePage from '@/components/layout/WorkspacePage'
import WorkspaceDialog from '@/components/layout/WorkspaceDialog'
import WorkspaceError from '@/components/shared/WorkspaceError'
import ProgressBar from '@/components/shared/ProgressBar'
import SkeletonLoader from '@/components/shared/SkeletonLoader'
import EmptyState from '@/components/shared/EmptyState'

interface Goal {
  id: string
  name: string
  target_amount: number
  current_amount: number
  deadline: string | null
}

const containerVariants = { animate: { transition: { staggerChildren: 0.07 } } }
const itemVariants = { initial: { y: 10, opacity: 0 }, animate: { y: 0, opacity: 1 } }

export default function GoalsPage() {
  const [goals, setGoals] = useState<Goal[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [formName, setFormName] = useState('')
  const [formTarget, setFormTarget] = useState('')
  const [formDeadline, setFormDeadline] = useState('')
  const [saving, setSaving] = useState(false)
  const [depositGoalId, setDepositGoalId] = useState<string | null>(null)
  const [depositAmount, setDepositAmount] = useState('')
  const [depositing, setDepositing] = useState(false)

  const fetchGoals = useCallback(async (signal?: AbortSignal) => {
    try {
      const res = await fetch('/api/goals', { signal })
      if (!res.ok) throw new Error("Data unavailable")
      const data = await res.json()
      if (signal?.aborted) return
      setGoals(data.goals ?? [])
      setLoadError(false)
    } catch {
      if (!signal?.aborted) setLoadError(true)
    } finally {
      if (!signal?.aborted) setLoading(false)
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    const start = setTimeout(() => { void fetchGoals(controller.signal) }, 0)
    return () => { clearTimeout(start); controller.abort() }
  }, [fetchGoals])

  async function handleCreate() {
    if (!formName || !formTarget) return
    setSaveError('')
    setSaving(true)
    try {
      const response = await fetch('/api/goals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: formName,
          target_amount: parseInt(formTarget),
          deadline: formDeadline || null,
        }),
      })
      if (!response.ok) throw new Error('Perubahan ditolak')
      await fetchGoals()
      setShowForm(false)
      setFormName('')
      setFormTarget('')
      setFormDeadline('')
    } catch {
      setSaveError('Perubahan gagal disimpan. Periksa isian lalu coba lagi.')
    } finally {
      setSaving(false)
    }
  }

  async function handleDeposit() {
    if (!depositGoalId || !depositAmount) return
    setSaveError('')
    setDepositing(true)
    try {
      const response = await fetch('/api/goals', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: depositGoalId, amount: parseInt(depositAmount) }),
      })
      if (!response.ok) throw new Error('Perubahan ditolak')
      await fetchGoals()
      setDepositGoalId(null)
      setDepositAmount('')
    } catch {
      setSaveError('Perubahan gagal disimpan. Periksa isian lalu coba lagi.')
    } finally {
      setDepositing(false)
    }
  }

  return (
    <WorkspacePage title="Target tabungan" action={<button type="button" className="finara-button" onClick={() => { setSaveError(''); setShowForm(true) }}><Plus size={17} />Tambah target</button>}>

      <div className="min-w-0">
        {loadError ? <WorkspaceError onRetry={() => { setLoading(true); setLoadError(false); void fetchGoals() }} /> : loading ? (
          <div className="space-y-3">
            {[1, 2].map((i) => <SkeletonLoader key={i} variant="card" />)}
          </div>
        ) : goals.length === 0 ? (
          <EmptyState
            title="Belum ada target tabungan"
            description="Tambah target untuk mulai mencatat setoran."
            concept="savings"
          />
        ) : (
          <motion.div variants={containerVariants} initial={false} animate="animate" className="workspace-ledger">
            {goals.map((g) => {
              const percent = g.target_amount > 0 ? (g.current_amount / g.target_amount) * 100 : 0
              const isDone = percent >= 100

              return (
                <motion.div
                  key={g.id}
                  variants={itemVariants}
                  className="py-4"
                >
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <div
                        className="w-8 h-8 rounded-lg flex items-center justify-center"
                        style={{ background: isDone ? 'rgba(34,197,94,0.2)' : 'var(--accent-dim)' }}
                      >
                        {isDone ? (
                          <CheckCircle size={16} style={{ color: 'var(--success)' }} />
                        ) : (
                          <Target size={16} style={{ color: 'var(--accent)' }} />
                        )}
                      </div>
                      <div>
                        <p className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                          {g.name}
                        </p>
                        {g.deadline && (
                          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                            Target tanggal {g.deadline}
                          </p>
                        )}
                      </div>
                    </div>
                    <p className="text-sm font-bold" style={{ color: isDone ? 'var(--success)' : 'var(--accent)' }}>
                      {percent.toFixed(0)}%
                    </p>
                  </div>

                  <ProgressBar percent={percent} height={5} className="mb-2" color={isDone ? 'var(--success)' : 'var(--accent)'} label={`Progres ${g.name}`} />

                  <div className="flex items-center justify-between">
                    <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
                      {formatIDR(g.current_amount)} / {formatIDR(g.target_amount)}
                    </div>
                    {!isDone && (
                      <motion.button
                        whileTap={{ scale: 0.9 }}
                        onClick={() => { setSaveError(''); setDepositGoalId(g.id) }}
                        className="text-xs px-3 py-2 rounded-lg font-medium"
                        style={{ background: 'var(--accent-dim)', color: 'var(--accent-light)' }}
                      >
                        Setor dana
                      </motion.button>
                    )}
                  </div>
                </motion.div>
              )
            })}
          </motion.div>
        )}
      </div>


      {/* Modals */}
      <AnimatePresence>
        {showForm && (
          <WorkspaceDialog label="Tambah target" error={saveError} onClose={() => { setSaveError(''); setShowForm(false) }}>
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-bold" style={{ color: 'var(--text-primary)' }}>Tambah target</h3>
            <button type="button" aria-label="Tutup" onClick={() => setShowForm(false)} style={{ color: 'var(--text-muted)' }}><X size={18} /></button>
          </div>
          <div className="space-y-3">
            <label className="workspace-label" htmlFor="goals-form-name">Nama target</label>
            <input id="goals-form-name" type="text" value={formName} onChange={(e) => setFormName(e.target.value)} placeholder="Nama goal (misal: Liburan Jepang)"
              className="w-full px-4 py-3 rounded-xl text-sm outline-none"
              style={{ background: 'var(--bg-elevated)', color: 'var(--text-primary)', border: '1px solid var(--border)' }} />
            <label className="workspace-label" htmlFor="goals-form-target">Jumlah target (Rp)</label>
            <input id="goals-form-target" inputMode="numeric" type="number" value={formTarget} onChange={(e) => setFormTarget(e.target.value)} placeholder="Target (Rp)"
              className="w-full px-4 py-3 rounded-xl text-sm outline-none"
              style={{ background: 'var(--bg-elevated)', color: 'var(--text-primary)', border: '1px solid var(--border)' }} />
            <label className="workspace-label" htmlFor="goals-form-deadline">Target tanggal (opsional)</label>
            <input id="goals-form-deadline" type="date" value={formDeadline} onChange={(e) => setFormDeadline(e.target.value)}
              className="w-full px-4 py-3 rounded-xl text-sm outline-none"
              style={{ background: 'var(--bg-elevated)', color: 'var(--text-primary)', border: '1px solid var(--border)' }} />
            <motion.button whileTap={{ scale: 0.97 }} onClick={handleCreate} disabled={saving || !formName || !formTarget}
              className="finara-button">
              {saving ? <Loader2 size={15} className="animate-spin" /> : null}
              Simpan target
            </motion.button>
          </div>
        </WorkspaceDialog>
        )}

        {depositGoalId && (
          <WorkspaceDialog label="Setor Dana" error={saveError} onClose={() => { setSaveError(''); setDepositGoalId(null) }}>
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-bold" style={{ color: 'var(--text-primary)' }}>Setor Dana</h3>
            <button type="button" aria-label="Tutup" onClick={() => setDepositGoalId(null)} style={{ color: 'var(--text-muted)' }}><X size={18} /></button>
          </div>
          <label className="workspace-label" htmlFor="goals-deposit-amount">Jumlah setoran (Rp)</label>
          <input id="goals-deposit-amount" inputMode="numeric" type="number" value={depositAmount} onChange={(e) => setDepositAmount(e.target.value)} placeholder="Jumlah (Rp)"
            className="w-full px-4 py-3 rounded-xl text-sm outline-none mb-3"
            style={{ background: 'var(--bg-elevated)', color: 'var(--text-primary)', border: '1px solid var(--border)' }} />
          <motion.button whileTap={{ scale: 0.97 }} onClick={handleDeposit} disabled={depositing || !depositAmount}
            className="finara-button">
            {depositing ? <Loader2 size={15} className="animate-spin" /> : null}
            Setor Sekarang
          </motion.button>
        </WorkspaceDialog>
        )}
      </AnimatePresence>
    </WorkspacePage>
  )
}
