const LOCALE = 'id-ID'
const WIB = 'Asia/Jakarta'
const DAY_MS = 86_400_000

export function formatDate(date: string | Date): string {
  const d = typeof date === 'string' ? new Date(date) : date
  return d.toLocaleDateString(LOCALE, { timeZone: WIB, day: 'numeric', month: 'long', year: 'numeric' })
}

export function formatDateShort(date: string | Date): string {
  const d = typeof date === 'string' ? new Date(date) : date
  return d.toLocaleDateString(LOCALE, { timeZone: WIB, day: 'numeric', month: 'short' })
}

export function shiftDateKey(key: string, days: number): string {
  return new Date(Date.parse(key) + days * DAY_MS).toISOString().slice(0, 10)
}

export function formatRelative(date: string | Date): string {
  const target = getTodayKey(typeof date === 'string' ? new Date(date) : date)
  const diffDays = (Date.parse(getTodayKey()) - Date.parse(target)) / DAY_MS
  if (diffDays === 0) return 'Hari ini'
  if (diffDays === 1) return 'Kemarin'
  if (diffDays > 1 && diffDays < 7) return `${diffDays} hari lalu`
  return formatDateShort(date)
}

export function getMonthKey(date = new Date()): string {
  return getTodayKey(date).slice(0, 7)
}

export function getMonthLabel(monthKey: string): string {
  return new Date(monthKey + '-01').toLocaleDateString(LOCALE, { timeZone: WIB, month: 'long', year: 'numeric' })
}

export function getTodayKey(date = new Date()): string {
  return new Date(date.getTime() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10)
}

export function getMonthRange(month: string) {
  const start = month + '-01'
  const next = new Date(start)
  next.setUTCMonth(next.getUTCMonth() + 1)
  return { start, end: shiftDateKey(next.toISOString().slice(0, 10), -1) }
}

export function getPeriodRange(period: 'today' | 'week' | 'month' | 'year', now = new Date()) {
  const end = getTodayKey(now)
  switch (period) {
    case 'today': return { start: end, end }
    case 'week': return { start: shiftDateKey(end, -6), end }
    case 'month': return { start: end.slice(0, 7) + '-01', end }
    case 'year': return { start: end.slice(0, 4) + '-01-01', end }
  }
}
