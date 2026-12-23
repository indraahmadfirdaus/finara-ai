'use client'

import dynamic from 'next/dynamic'
import { useState } from 'react'
import { motion } from 'framer-motion'
import { formatIDR } from '@/lib/utils/currency'
import { getCategoryMeta } from '@/lib/utils/categoryIcon'

const SpendingChart = dynamic(() => import('@/components/dashboard/SpendingChart'), {
  ssr: false,
  loading: () => (
    <div className="dash-category-chart grid place-items-center" aria-hidden="true">
      <div className="shimmer size-36 rounded-full" />
    </div>
  ),
})

const views = [
  { id: 'bar', label: 'Batang' },
  { id: 'pie', label: 'Pie' },
  { id: 'donut', label: 'Donat' },
] as const
type View = typeof views[number]['id']

const listVariants = { animate: { transition: { staggerChildren: 0.035 } } }
const rowVariants = { initial: { opacity: 0, y: 3 }, animate: { opacity: 1, y: 0 } }
const percent = new Intl.NumberFormat('id-ID', { style: 'percent', maximumFractionDigits: 1 })

export default function SpendingChartClient({
  data,
}: {
  data: { category: string; amount: number }[]
}) {
  const [view, setView] = useState<View>('bar')
  const total = data.reduce((sum, entry) => sum + Math.max(entry.amount, 0), 0)
  const items = data.map(entry => ({ ...entry, fill: getCategoryMeta(entry.category, 'expense').color }))
  const activeView = total > 0 ? view : 'bar'

  return (
    <>
      {total > 0 && (
        <div className="dash-tabs" role="group" aria-label="Tampilan grafik pengeluaran">
          {views.map(({ id, label }) => (
            <button key={id} type="button" aria-pressed={activeView === id} onClick={() => setView(id)}>{label}</button>
          ))}
        </div>
      )}
      {activeView !== 'bar' && <SpendingChart data={items.filter(entry => entry.amount > 0)} view={activeView} total={total} />}
      <motion.ul className="dash-categories" aria-label="Nominal pengeluaran per kategori"
        variants={listVariants} initial="initial" animate="animate">
        {items.map(({ category, amount, fill }) => {
          const share = total > 0 ? Math.max(amount, 0) / total : 0
          return (
            <motion.li key={category} variants={rowVariants}>
              <p>
                <span className="dash-category-label">
                  {activeView !== 'bar' && <span className="dash-category-dot" style={{ backgroundColor: fill }} aria-hidden="true" />}
                  {category}
                </span>
                <span className="dash-category-amount">
                  <strong>{formatIDR(amount)}</strong>
                  {activeView !== 'bar' && <span className="metadata">{percent.format(share)}</span>}
                </span>
              </p>
              {activeView === 'bar' && (
                <div className="dash-category-track" aria-hidden="true">
                  <div style={{ width: `${share * 100}%` }} />
                </div>
              )}
            </motion.li>
          )
        })}
      </motion.ul>
    </>
  )
}
