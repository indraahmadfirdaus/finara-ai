import { getMonthRange, getPeriodRange, shiftDateKey } from '../utils/date.ts'

export const dashboardPeriods = [
  { id: 'week', label: '7 hari terakhir', chartLabel: 'Total per hari' },
  { id: 'month', label: 'Bulan ini', chartLabel: 'Total per minggu' },
  { id: 'last-month', label: 'Bulan lalu', chartLabel: 'Total per minggu' },
  { id: 'year', label: 'Tahun ini', chartLabel: 'Total per triwulan' },
] as const

type Period = typeof dashboardPeriods[number]
type DateRange = ReturnType<typeof getPeriodRange>

export function getDashboardPeriod(value: unknown, now = new Date()) {
  const period = dashboardPeriods.find(option => option.id === value) ?? dashboardPeriods[1]
  if (period.id === 'last-month') {
    const thisMonth = getPeriodRange('month', now)
    const previousMonth = shiftDateKey(thisMonth.start, -1).slice(0, 7)
    return { ...period, range: getMonthRange(previousMonth) }
  }
  return { ...period, range: getPeriodRange(period.id, now) }
}

type DashboardTransaction = {
  amount: number
  date: string
  type: string
  category: string | null
  movement: string | null
}

const weekday = new Intl.DateTimeFormat('id-ID', { weekday: 'short', timeZone: 'UTC' })
const quarters = ['Jan–Mar', 'Apr–Jun', 'Jul–Sep', 'Okt–Des']

function spendingBuckets(period: Period['id'], range: DateRange) {
  if (period === 'year') {
    return quarters.slice(0, Math.ceil(Number(range.end.slice(5, 7)) / 3))
  }
  if (period === 'week') {
    return Array.from({ length: 7 }, (_, index) =>
      weekday.format(new Date(shiftDateKey(range.start, index))),
    )
  }
  const lastDay = Number(range.end.slice(8))
  return Array.from({ length: Math.ceil(lastDay / 7) }, (_, index) =>
    `${index * 7 + 1}–${Math.min((index + 1) * 7, lastDay)}`,
  )
}

function bucketIndex(period: Period['id'], date: string, start: string) {
  if (period === 'year') return Math.floor((Number(date.slice(5, 7)) - 1) / 3)
  if (period === 'week') return (Date.parse(date) - Date.parse(start)) / 86_400_000
  return Math.floor((Number(date.slice(8)) - 1) / 7)
}

export function summarizeDashboard(rows: DashboardTransaction[], period: Period['id'], range: DateRange) {
  const spending = spendingBuckets(period, range).map(label => ({ label, value: 0 }))
  const categoryTotals = new Map<string, number>()
  let income = 0
  let expense = 0
  let otherCash = 0

  for (const row of rows) {
    if (row.date < range.start || row.date > range.end) continue
    if (row.movement === 'asset_purchase' || row.movement === 'debt_principal') {
      otherCash += row.type === 'income' ? row.amount : -row.amount
    }
    if (row.movement !== 'ordinary') continue
    if (row.type === 'income') {
      income += row.amount
      continue
    }
    if (row.type !== 'expense') continue
    expense += row.amount
    const category = row.category || 'Tanpa kategori'
    categoryTotals.set(category, (categoryTotals.get(category) ?? 0) + row.amount)
    spending[bucketIndex(period, row.date, range.start)].value += row.amount
  }

  const peak = Math.max(0, ...spending.map(item => item.value))
  return {
    income,
    expense,
    balance: income - expense + otherCash,
    categories: [...categoryTotals].sort((a, b) => b[1] - a[1]),
    spending: spending.map(item => ({
      ...item,
      percent: peak > 0 ? Math.round(item.value / peak * 100) : 0,
      isMax: peak > 0 && item.value === peak,
    })),
  }
}

export type SpendingBar = ReturnType<typeof summarizeDashboard>['spending'][number]
