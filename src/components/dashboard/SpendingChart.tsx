'use client'

import { PieChart, Pie, Tooltip, ResponsiveContainer } from 'recharts'
import { formatCompactIDR, formatIDR } from '@/lib/utils/currency'

interface SpendingChartProps {
  data: { category: string; amount: number; fill: string }[]
  view: 'pie' | 'donut'
  total: number
}

interface TooltipProps {
  active?: boolean
  payload?: ReadonlyArray<{ name?: string; value?: number | string }>
}

function SpendingTooltip({ active, payload }: TooltipProps) {
  const entry = payload?.[0]
  if (!active || typeof entry?.value !== 'number') return null

  return (
    <div className="dash-category-tooltip">
      <p>{entry.name}</p>
      <strong>{formatIDR(entry.value)}</strong>
    </div>
  )
}

export default function SpendingChart({ data, view, total }: SpendingChartProps) {
  return (
    <div className="dash-category-chart" aria-hidden="true">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart accessibilityLayer={false}>
          <Pie data={data} dataKey="amount" nameKey="category" cx="50%" cy="50%" outerRadius="95%"
            innerRadius={view === 'donut' ? '59%' : 0} stroke="var(--bg-base)"
            strokeWidth={data.length > 1 ? 1.5 : 0} isAnimationActive={false} />
          <Tooltip content={<SpendingTooltip />} />
        </PieChart>
      </ResponsiveContainer>
      {view === 'donut' && (
        <div className="dash-category-chart-total">
          <span className="metadata">Total</span>
          <strong>{formatCompactIDR(total)}</strong>
        </div>
      )}
    </div>
  )
}
