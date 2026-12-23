import { formatCompactIDR, formatIDR } from '@/lib/utils/currency'

interface SpendingChartProps {
  data: { category: string; fill: string; share: number }[]
  view: 'pie' | 'donut'
  total: number
  selected: string | null
  onSelect: (category: string) => void
}

function point(radius: number, turn: number) {
  const angle = (turn - .25) * Math.PI * 2
  return `${100 + radius * Math.cos(angle)} ${100 + radius * Math.sin(angle)}`
}

function sector(start: number, end: number, inner: number) {
  const middle = (start + end) / 2
  const outer = 96
  // Two arcs also cover a full circle when there is only one category.
  const edge = `M ${point(outer, start)} A ${outer} ${outer} 0 0 1 ${point(outer, middle)} A ${outer} ${outer} 0 0 1 ${point(outer, end)}`
  if (!inner) return `${edge} L 100 100 Z`
  return `${edge} L ${point(inner, end)} A ${inner} ${inner} 0 0 0 ${point(inner, middle)} A ${inner} ${inner} 0 0 0 ${point(inner, start)} Z`
}

function makeSegments(data: SpendingChartProps['data'], inner: number) {
  let offset = 0
  return data.map(item => {
    const start = offset
    offset += item.share
    const gap = data.length > 1 ? Math.min(.0025, item.share * .15) : 0
    return { ...item, path: sector(start + gap, offset - gap, inner) }
  })
}

export default function SpendingChart({ data, view, total, selected, onSelect }: SpendingChartProps) {
  const segments = makeSegments(data, view === 'donut' ? 58 : 0)
  return (
    <div className="dash-category-chart" data-view={view}>
      <svg viewBox="0 0 200 200" aria-hidden="true" data-filtered={selected !== null}>
        {segments.map(({ category, path, fill }) => (
          <path key={category} d={path} fill={fill} data-selected={category === selected}
            onClick={() => onSelect(category)} />
        ))}
      </svg>
      <div className="dash-category-chart-total">
        <span>Total pengeluaran</span>
        {view === 'donut' ? (
          <>
            <strong aria-hidden="true">{formatCompactIDR(total)}</strong>
            <span className="sr-only">{formatIDR(total)}</span>
          </>
        ) : <strong>{formatIDR(total)}</strong>}
      </div>
    </div>
  )
}
