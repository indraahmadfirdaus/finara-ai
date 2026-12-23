'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { motion } from 'framer-motion'
import { ArrowUpRight, RotateCcw } from 'lucide-react'
import InsightCard from './InsightCard'
import BudgetProgress, { type BudgetItem } from './BudgetProgress'
import MascotOrb from '@/components/landing/MascotOrb'
import { formatCompactIDR, formatIDR } from '@/lib/utils/currency'
import type { InsightResponse } from '@/lib/dashboard/insightTypes'
import type { SpendingBar } from '@/lib/dashboard/summary'
import type { AnalyticsResponse, BudgetLinePoint } from '@/app/api/dashboard/analytics/route'

function SpendingChart({ items }: { items: SpendingBar[] }) {
  return (
    <ul className="dash-spending" aria-label="Grafik pengeluaran pada periode terpilih">
      {items.map(item => (
        <li key={item.label} aria-label={`${item.label}, ${formatIDR(item.value)}`} title={formatIDR(item.value)}>
          <span className="dash-chart-value">{item.value > 0 ? formatCompactIDR(item.value).replace(/^Rp\s*/, '') : '–'}</span>
          <div className="dash-bar-slot" aria-hidden="true">
            <span data-peak={item.isMax} style={{ height: `${item.percent}%` }} />
          </div>
          <span className="metadata">{item.label}</span>
        </li>
      ))}
    </ul>
  )
}

function BudgetTrend({ points }: { points: BudgetLinePoint[] }) {
  if (!points.some(point => point.limit > 0)) return <p className="dash-description">Belum ada batas anggaran bulan ini.</p>
  const scale = Math.max(100, ...points.map(point => point.percent))
  const positions = points.map((point, index) => [50 + index * 100, 100 - point.percent / scale * 90])

  return (
    <div>
      <svg viewBox="0 0 400 110" preserveAspectRatio="none" className="dash-trend" aria-hidden="true">
        <path d={`M0 ${100 - 100 / scale * 90}H400`} stroke="var(--border-strong)" strokeDasharray="4 4" />
        <polyline points={positions.map(point => point.join(',')).join(' ')} stroke="var(--accent)" fill="none" strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
      </svg>
      <ol className="dash-trend-labels" aria-label="Penggunaan anggaran per minggu">
        {points.map(point => <li key={point.label}><span className="metadata">{point.label}</span><strong>{point.percent}%</strong></li>)}
      </ol>
    </div>
  )
}

function Trends({ spending, spendingLabel, budget }: {
  spending: SpendingBar[]
  spendingLabel: string
  budget: BudgetLinePoint[] | undefined
}) {
  const [view, setView] = useState<'spending' | 'budget'>('spending')
  return (
    <section className="dash-section" aria-labelledby="dash-trend">
      <h2 id="dash-trend">Tren keuangan</h2>
      <div className="finara-segments dash-tabs" role="group" aria-label="Pilih grafik tren keuangan">
        <motion.button type="button" aria-pressed={view === 'spending'} whileTap={{ scale: .97 }} onClick={() => setView('spending')}>Pengeluaran</motion.button>
        <motion.button type="button" aria-pressed={view === 'budget'} whileTap={{ scale: .97 }} onClick={() => setView('budget')}>Tren anggaran</motion.button>
      </div>
      {view === 'spending' ? (
        <>
          <p className="dash-description">{spendingLabel}</p>
          {spending.some(item => item.value > 0)
            ? <SpendingChart items={spending} />
            : <p className="dash-description">Belum ada pengeluaran pada periode ini.</p>}
        </>
      ) : (
        <>
          <p className="dash-description">Penggunaan anggaran per minggu bulan ini</p>
          {budget ? <BudgetTrend points={budget} /> : <p className="dash-description">Grafik anggaran belum tersedia.</p>}
        </>
      )}
    </section>
  )
}

export default function InsightSection({ children, spending, spendingLabel }: {
  children: ReactNode
  spending: SpendingBar[]
  spendingLabel: string
}) {
  const [insight, setInsight] = useState<InsightResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [analytics, setAnalytics] = useState<AnalyticsResponse | null>(null)
  const [budgets, setBudgets] = useState<BudgetItem[] | null>(null)
  const request = useRef<AbortController | null>(null)

  async function loadInsight(force: boolean, signal: AbortSignal) {
    try {
      const res = await fetch(force ? '/api/dashboard/insight?refresh=1' : '/api/dashboard/insight', { signal })
      if (!res.ok) throw new Error('Insight unavailable')
      setInsight(await res.json())
    } catch {
      if (!signal.aborted) setInsight(null)
    } finally {
      if (!signal.aborted) setLoading(false)
    }
  }

  useEffect(() => {
    const controller = new AbortController()
    request.current = controller
    const { signal } = controller
    const initialInsight = setTimeout(() => { void loadInsight(false, signal) }, 0)
    fetch('/api/dashboard/analytics', { signal })
      .then(async res => { if (res.ok) setAnalytics(await res.json()) })
      .catch(() => {})
    fetch('/api/budgets', { signal })
      .then(async res => { if (res.ok) setBudgets((await res.json()).budgets) })
      .catch(() => {})
    return () => {
      clearTimeout(initialInsight)
      controller.abort()
      request.current?.abort()
    }
  }, [])

  function refresh() {
    request.current?.abort()
    const controller = new AbortController()
    request.current = controller
    setLoading(true)
    void loadInsight(true, controller.signal)
  }

  const hasInsights = Boolean(insight?.insights.length)
  return (
    <>
      <div className="dash-detail-grid">
        <Trends spending={spending} spendingLabel={spendingLabel} budget={analytics?.budget_line} />
        {children}
      </div>
      <div className="dash-detail-grid">
        <section className="dash-section" aria-labelledby="dash-budgets">
          <div className="dash-section-head">
            <h2 id="dash-budgets">Anggaran bulan ini</h2>
            <Link className="finara-text-link" href="/budgets">Detail <ArrowUpRight size={15} /></Link>
          </div>
          {budgets ? <BudgetProgress budgets={budgets} /> : <p className="dash-description">Anggaran belum tersedia.</p>}
        </section>
        <section className="dash-section" aria-labelledby="dash-insight">
          <div className="dash-section-head">
            <div className="flex items-center gap-2">
              <MascotOrb size={40} state={loading ? 'thinking' : hasInsights ? 'idle' : 'error'} />
              <div>
                <h2 id="dash-insight">Insight Finara</h2>
                <p className="metadata">Bulan ini</p>
              </div>
            </div>
            <button className="icon-button" disabled={loading} type="button" aria-label="Perbarui insight" title="Perbarui insight" onClick={refresh}>
              <RotateCcw size={18} />
            </button>
          </div>
          {loading ? <p className="dash-description" role="status">Menganalisis keuangan…</p> : hasInsights ? (
            <>
              {insight?.generated_at && <p className="metadata">Diperbarui {new Date(insight.generated_at).toLocaleString('id-ID', {
                day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta',
              })} WIB</p>}
              <div className="dash-insights">
                {insight?.insights.map((card, index) => <InsightCard key={index} card={card} index={index} />)}
              </div>
            </>
          ) : <p className="dash-description">Insight belum tersedia. Coba perbarui.</p>}
        </section>
      </div>
    </>
  )
}
