'use client'

import { useState } from 'react'
import { motion } from 'framer-motion'
import { ChartBar, ChartPie, Donut } from 'lucide-react'
import SpendingChart from '@/components/dashboard/SpendingChart'
import { formatIDR } from '@/lib/utils/currency'

const views = [
  { id: 'bar', label: 'Bar', icon: ChartBar },
  { id: 'pie', label: 'Pie', icon: ChartPie },
  { id: 'donut', label: 'Donat', icon: Donut },
] as const
type View = typeof views[number]['id']

const palette = [
  'var(--accent)', 'var(--art-cover)', 'var(--art-gold)', 'var(--art-ink)',
  'var(--art-edge)', 'var(--warning)', 'var(--art-indigo)', 'var(--art-line)',
]
const listVariants = { animate: { transition: { staggerChildren: 0.035 } } }
const rowVariants = { initial: { opacity: 0, y: 3 }, animate: { opacity: 1, y: 0 } }
const percent = new Intl.NumberFormat('id-ID', { style: 'percent', maximumFractionDigits: 1 })

export default function SpendingChartClient({
  data,
}: {
  data: { category: string; amount: number }[]
}) {
  const [view, setView] = useState<View>('bar')
  const [selected, setSelected] = useState<string | null>(null)
  const total = data.reduce((sum, entry) => sum + Math.max(entry.amount, 0), 0)
  const items = data.map((entry, index) => ({
    ...entry,
    fill: palette[index % palette.length],
    share: total > 0 ? Math.max(entry.amount, 0) / total : 0,
  }))
  const activeView = total > 0 ? view : 'bar'
  const slices = items.filter(entry => entry.share > 0)
  const activeCategory = slices.some(item => item.category === selected) ? selected : null

  function toggleCategory(category: string) {
    setSelected(current => current === category ? null : category)
  }

  return (
    <>
      {total > 0 && (
        <div className="finara-segments dash-tabs" role="group" aria-label="Tampilan grafik pengeluaran">
          {views.map(({ id, label, icon: Icon }) => (
            <motion.button key={id} type="button" aria-pressed={activeView === id}
              onClick={() => setView(id)} whileTap={{ scale: .97 }}>
              <Icon size={18} aria-hidden="true" /> {label}
            </motion.button>
          ))}
        </div>
      )}
      {activeView !== 'bar' && (
        <SpendingChart data={slices} view={activeView} total={total} selected={activeCategory} onSelect={toggleCategory} />
      )}
      <motion.ul className="dash-categories" aria-label="Nominal pengeluaran per kategori"
        data-view={activeView} variants={listVariants} initial="initial" animate="animate">
        {items.map(({ category, amount, fill, share }) => {
          const values = (
            <>
              <span className="dash-category-label">
                {activeView !== 'bar' && <span className="dash-category-dot" style={{ backgroundColor: share > 0 ? fill : 'var(--border)' }} aria-hidden="true" />}
                {category}
              </span>
              <strong className="dash-category-amount">{formatIDR(amount)}</strong>
              {total > 0 && (
                <span className="dash-category-share">
                  {share > 0 && share < .0005 ? `<${percent.format(.001)}` : percent.format(share)}
                </span>
              )}
            </>
          )
          return (
            <motion.li key={category} variants={rowVariants}>
              {activeView !== 'bar' && share > 0 ? (
                <button className="dash-category-row" type="button" aria-pressed={activeCategory === category}
                  onClick={() => toggleCategory(category)}>{values}</button>
              ) : <div className="dash-category-row" data-has-share={total > 0}>{values}</div>}
              {activeView === 'bar' && (
                <div className="dash-category-track" aria-hidden="true">
                  <motion.div initial={{ scaleX: 0 }} animate={{ scaleX: 1 }}
                    style={{ width: `${share * 100}%`, background: fill }} />
                </div>
              )}
            </motion.li>
          )
        })}
      </motion.ul>
    </>
  )
}
