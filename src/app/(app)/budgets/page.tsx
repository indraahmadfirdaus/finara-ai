'use client'

import { useState, useEffect, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { formatIDR } from '@/lib/utils/currency'
import { Plus, X, Loader2 } from 'lucide-react'
import WorkspacePage from '@/components/layout/WorkspacePage'
import WorkspaceDialog from '@/components/layout/WorkspaceDialog'
import WorkspaceError from '@/components/shared/WorkspaceError'
import ProgressBar from '@/components/shared/ProgressBar'
import SkeletonLoader from '@/components/shared/SkeletonLoader'
import EmptyState from '@/components/shared/EmptyState'
import { EXPENSE_CATEGORIES } from '@/lib/utils/categories'
import { getCategoryMeta } from '@/lib/utils/categoryIcon'

interface Budget {
  id: string
  category: string
  limit_amount: number
  used: number
  percent: number
}

const containerVariants = { animate: { transition: { staggerChildren: 0.06 } } }
const itemVariants = { initial: { y: 10, opacity: 0 }, animate: { y: 0, opacity: 1 } }

export default function BudgetsPage() {
  const [budgets, setBudgets] = useState<Budget[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [formCategory, setFormCategory] = useState(EXPENSE_CATEGORIES[0])
  const [formLimit, setFormLimit] = useState('')
  const [saving, setSaving] = useState(false)

  const fetchBudgets = useCallback(async (signal?: AbortSignal) => {
    try {
      const res = await fetch('/api/budgets', { signal })
      if (!res.ok) throw new Error("Data unavailable")
      const data = await res.json()
      if (signal?.aborted) return
      setBudgets(data.budgets ?? [])
      setLoadError(false)
    } catch {
      if (!signal?.aborted) setLoadError(true)
    } finally {
      if (!signal?.aborted) setLoading(false)
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    const start = setTimeout(() => { void fetchBudgets(controller.signal) }, 0)
    return () => { clearTimeout(start); controller.abort() }
  }, [fetchBudgets])

  async function handleSave() {
    if (!formLimit) return
    setSaveError('')
    setSaving(true)
    try {
      const response = await fetch('/api/budgets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ category: formCategory, limit_amount: parseInt(formLimit.replace(/\D/g, '')) }),
      })
      if (!response.ok) throw new Error('Perubahan ditolak')
      await fetchBudgets()
      setShowForm(false)
      setFormLimit('')
    } catch {
      setSaveError('Perubahan gagal disimpan. Periksa isian lalu coba lagi.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <WorkspacePage title="Anggaran" action={<button type="button" className="finara-button" onClick={() => { setSaveError(''); setShowForm(true) }}><Plus size={17} />Tambah anggaran</button>}>

      <div className="min-w-0">
        {loadError ? <WorkspaceError onRetry={() => { setLoading(true); setLoadError(false); void fetchBudgets() }} /> : loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => <SkeletonLoader key={i} variant="card" />)}
          </div>
        ) : budgets.length === 0 && !showForm ? (
          <EmptyState
            title="Belum ada anggaran"
            description="Tetapkan batas belanja untuk satu kategori."
            concept="budget"
          />
        ) : (
          <motion.div variants={containerVariants} initial={false} animate="animate" className="workspace-ledger">
            {budgets.map((b) => {
              const { icon: Icon, bg, color } = getCategoryMeta(b.category, 'expense')
              const isOver = b.used > b.limit_amount
              const barColor = isOver ? 'var(--danger)' : b.percent >= 80 ? 'var(--warning)' : 'var(--accent)'
              return (
                <motion.div
                  key={b.id}
                  variants={itemVariants}
                  className="py-4"
                >
                  <div className="flex items-center gap-3 mb-3">
                    <div
                      className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
                      style={{ background: bg }}
                    >
                      <Icon size={18} style={{ color }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold leading-tight" style={{ color: 'var(--text-primary)' }}>
                        {b.category}
                      </p>
                      <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                        Batas {formatIDR(b.limit_amount)}
                      </p>
                    </div>
                    <p
                      className="text-sm font-bold flex-shrink-0"
                      style={{ color: barColor }}
                    >
                      {b.percent.toFixed(0)}%
                    </p>
                  </div>
                  <ProgressBar percent={b.percent} height={6} className="mb-2" color={barColor} label={`Penggunaan anggaran ${b.category}`} />
                  <div className="flex items-center justify-between text-xs">
                    <span style={{ color: 'var(--text-muted)' }}>
                      Terpakai {formatIDR(b.used)}
                    </span>
                    <span style={{ color: isOver ? 'var(--danger)' : 'var(--text-secondary)' }}>
                      {isOver
                        ? `Lewat batas ${formatIDR(b.used - b.limit_amount)}`
                        : `Sisa ${formatIDR(b.limit_amount - b.used)}`}
                    </span>
                  </div>
                </motion.div>
              )
            })}
          </motion.div>
        )}
      </div>


      {/* Add budget modal */}
      <AnimatePresence>
        {showForm && (
          <WorkspaceDialog label="Tambah Anggaran" error={saveError} onClose={() => { setSaveError(''); setShowForm(false) }}>
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-bold" style={{ color: 'var(--text-primary)' }}>
              Tambah Anggaran
            </h3>
            <button type="button" aria-label="Tutup" onClick={() => setShowForm(false)} style={{ color: 'var(--text-muted)' }}>
              <X size={18} />
            </button>
          </div>

          <div className="space-y-3">
            <div>
              <label htmlFor="budgets-form-category" className="text-xs mb-1.5 block" style={{ color: 'var(--text-secondary)' }}>
                Kategori
              </label>
              <select id="budgets-form-category"
                value={formCategory}
                onChange={(e) => setFormCategory(e.target.value)}
                className="w-full px-4 py-3 rounded-xl text-sm outline-none"
                style={{ background: 'var(--bg-elevated)', color: 'var(--text-primary)', border: '1px solid var(--border)' }}
              >
                {EXPENSE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="budgets-form-limit" className="text-xs mb-1.5 block" style={{ color: 'var(--text-secondary)' }}>
                Limit (Rp)
              </label>
              <input id="budgets-form-limit" inputMode="numeric"
                type="number"
                value={formLimit}
                onChange={(e) => setFormLimit(e.target.value)}
                placeholder="1000000"
                className="w-full px-4 py-3 rounded-xl text-sm outline-none"
                style={{ background: 'var(--bg-elevated)', color: 'var(--text-primary)', border: '1px solid var(--border)' }}
              />
            </div>
            <motion.button
              whileTap={{ scale: 0.97 }}
              onClick={handleSave}
              disabled={saving || !formLimit}
              className="finara-button"
            >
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
