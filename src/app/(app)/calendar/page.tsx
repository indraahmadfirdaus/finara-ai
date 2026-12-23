'use client'

import { useState, useEffect, useCallback } from 'react'
import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import { formatIDR, formatCompactIDR } from '@/lib/utils/currency'
import { formatDate, getMonthLabel, getTodayKey } from '@/lib/utils/date'
import { getCategoryMeta } from '@/lib/utils/categoryIcon'
import WorkspacePage from '@/components/layout/WorkspacePage'
import WorkspaceDialog from '@/components/layout/WorkspaceDialog'
import WorkspaceError from '@/components/shared/WorkspaceError'

interface Transaction {
  id: string
  amount: number
  type: 'income' | 'expense'
  category: string
  note: string | null
  date: string
}

interface DayData {
  income: number
  expense: number
  txs: Transaction[]
}

const DAY_LABELS = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab']

function getMonthRange(date: Date): { dateFrom: string; dateTo: string } {
  const y = date.getFullYear()
  const m = date.getMonth()
  const first = new Date(y, m, 1)
  const last = new Date(y, m + 1, 0)
  const pad = (n: number) => String(n).padStart(2, '0')
  return {
    dateFrom: `${first.getFullYear()}-${pad(first.getMonth() + 1)}-01`,
    dateTo: `${last.getFullYear()}-${pad(last.getMonth() + 1)}-${pad(last.getDate())}`,
  }
}

function buildTxMap(txs: Transaction[]): Map<string, DayData> {
  const map = new Map<string, DayData>()
  for (const tx of txs) {
    const existing = map.get(tx.date) ?? { income: 0, expense: 0, txs: [] }
    if (tx.type === 'income') existing.income += tx.amount
    else existing.expense += tx.amount
    existing.txs.push(tx)
    map.set(tx.date, existing)
  }
  return map
}

function buildCalendarDays(activeMonth: Date): Array<{ date: Date; isCurrentMonth: boolean; key: string }> {
  const y = activeMonth.getFullYear()
  const m = activeMonth.getMonth()
  const firstDay = new Date(y, m, 1).getDay()
  const daysInMonth = new Date(y, m + 1, 0).getDate()
  const daysInPrevMonth = new Date(y, m, 0).getDate()
  const pad = (n: number) => String(n).padStart(2, '0')

  const cells: Array<{ date: Date; isCurrentMonth: boolean; key: string }> = []

  for (let i = firstDay - 1; i >= 0; i--) {
    const d = new Date(y, m - 1, daysInPrevMonth - i)
    cells.push({ date: d, isCurrentMonth: false, key: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` })
  }
  for (let i = 1; i <= daysInMonth; i++) {
    const d = new Date(y, m, i)
    cells.push({ date: d, isCurrentMonth: true, key: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(i)}` })
  }
  const remaining = 7 - (cells.length % 7)
  if (remaining < 7) {
    for (let i = 1; i <= remaining; i++) {
      const d = new Date(y, m + 1, i)
      cells.push({ date: d, isCurrentMonth: false, key: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(i)}` })
    }
  }

  return cells
}

export default function CalendarPage() {
  const [activeMonth, setActiveMonth] = useState(() => new Date())
  const [txMap, setTxMap] = useState<Map<string, DayData>>(new Map())
  const [loading, setLoading] = useState(true)
  const [selectedDate, setSelectedDate] = useState<string | null>(null)
  const [loadError, setLoadError] = useState(false)


  const fetchMonth = useCallback(async (month: Date, signal?: AbortSignal) => {
    try {
      const { dateFrom, dateTo } = getMonthRange(month)
      const res = await fetch(`/api/transactions?date_from=${dateFrom}&date_to=${dateTo}&limit=500`, { signal })
      if (!res.ok) throw new Error('Data unavailable')
      const data = await res.json()
      if (signal?.aborted) return
      setTxMap(buildTxMap(data.transactions ?? []))
      setLoadError(false)
    } catch {
      if (!signal?.aborted) setLoadError(true)
    } finally {
      if (!signal?.aborted) setLoading(false)
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    const start = setTimeout(() => { void fetchMonth(activeMonth, controller.signal) }, 0)
    return () => { clearTimeout(start); controller.abort() }
  }, [activeMonth, fetchMonth])

  function stepMonth(step: number) {
    setLoading(true)
    setLoadError(false)
    setSelectedDate(null)
    setActiveMonth(date => new Date(date.getFullYear(), date.getMonth() + step, 1))
  }

  const cells = buildCalendarDays(activeMonth)
  const today = getTodayKey()
  const monthLabel = getMonthLabel(`${activeMonth.getFullYear()}-${String(activeMonth.getMonth() + 1).padStart(2, '0')}`)
  const monthIncome = Array.from(txMap.values()).reduce((sum, day) => sum + day.income, 0)
  const monthExpense = Array.from(txMap.values()).reduce((sum, day) => sum + day.expense, 0)
  const net = monthIncome - monthExpense
  const drawerData = selectedDate ? txMap.get(selectedDate) : undefined

  return (
    <WorkspacePage title="Kalender">
      <div className="calendar-layout">
        <section aria-label="Kalender transaksi">
          <div className="calendar-month">
            <button className="icon-button" type="button" aria-label="Bulan sebelumnya" onClick={() => stepMonth(-1)}><ChevronLeft size={20} /></button>
            <h2 className="workspace-subtitle" aria-live="polite">{monthLabel}</h2>
            <button className="icon-button" type="button" aria-label="Bulan berikutnya" onClick={() => stepMonth(1)}><ChevronRight size={20} /></button>
          </div>
          {loadError && <WorkspaceError onRetry={() => { setLoading(true); setLoadError(false); void fetchMonth(activeMonth) }} />}
          <div className="calendar-weekdays" aria-hidden="true">
            {DAY_LABELS.map(label => <span key={label}>{label}</span>)}
          </div>
          <div className="calendar-days" aria-busy={loading || undefined}>
            {cells.map(cell => {
              const data = loading || loadError ? undefined : txMap.get(cell.key)
              const isToday = today === cell.key
              const balance = data ? data.income - data.expense : 0
              return (
                <button
                  type="button" key={cell.key} disabled={!cell.isCurrentMonth || loading || loadError}
                  aria-label={formatDate(cell.key)}
                  aria-current={isToday ? 'date' : undefined}
                  onClick={() => setSelectedDate(cell.key)}
                >
                  <span>{cell.date.getDate()}</span>
                  {data && <span className="calendar-indicators" aria-hidden="true">
                    {data.income > 0 && <i style={{ background: 'var(--success)' }} />}
                    {data.expense > 0 && <i style={{ background: 'var(--danger)' }} />}
                    <small className="calendar-day-amount" style={{ color: balance < 0 ? 'var(--danger)' : 'var(--text-secondary)' }}>{balance < 0 ? '−' : '+'}{formatCompactIDR(Math.abs(balance))}</small>
                  </span>}
                </button>
              )
            })}
          </div>
          <div className="calendar-key">
            <span><i style={{ background: 'var(--success)' }} /> Pemasukan</span>
            <span><i style={{ background: 'var(--danger)' }} /> Pengeluaran</span>
          </div>
        </section>
        <section className="workspace-section calendar-summary">
          <h2>Arus kas bulan ini</h2>
          <p className="workspace-value">{loading || loadError ? '—' : formatIDR(net)}</p>
          <dl className="workspace-ledger mt-3">
            <div><dt>Pemasukan</dt><dd>{loading || loadError ? '—' : formatIDR(monthIncome)}</dd></div>
            <div><dt>Pengeluaran</dt><dd>{loading || loadError ? '—' : formatIDR(monthExpense)}</dd></div>
          </dl>
        </section>
      </div>

      {selectedDate && (
        <WorkspaceDialog label="Transaksi harian" onClose={() => setSelectedDate(null)}>
          <div className="flex items-center justify-between gap-3">
            <h3>{formatDate(selectedDate)}</h3>
            <button type="button" className="icon-button" aria-label="Tutup" onClick={() => setSelectedDate(null)}><X size={19} /></button>
          </div>
          {drawerData ? <>
            <p className="text-sm mb-3">
              {drawerData.income > 0 && <span className="mr-3" style={{ color: 'var(--success)' }}>+{formatIDR(drawerData.income)}</span>}
              {drawerData.expense > 0 && <span style={{ color: 'var(--danger)' }}>−{formatIDR(drawerData.expense)}</span>}
            </p>
            <ul className="workspace-ledger">
              {drawerData.txs.map(tx => {
                const { icon: Icon } = getCategoryMeta(tx.category, tx.type)
                return (
                  <li className="calendar-entry" key={tx.id}>
                    <Icon size={17} aria-hidden="true" />
                    <div><p className="font-semibold">{tx.note || tx.category}</p><p className="text-xs" style={{ color: 'var(--text-secondary)' }}>{tx.category}</p></div>
                    <span style={{ color: tx.type === 'income' ? 'var(--success)' : 'var(--danger)' }}>{tx.type === 'income' ? '+' : '−'}{formatIDR(tx.amount)}</span>
                  </li>
                )
              })}
            </ul>
          </> : <p className="py-4 text-sm" style={{ color: 'var(--text-secondary)' }}>Tidak ada transaksi pada tanggal ini.</p>}
        </WorkspaceDialog>
      )}
    </WorkspacePage>
  )
}
