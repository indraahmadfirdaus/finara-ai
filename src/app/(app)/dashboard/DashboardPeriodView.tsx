'use client'

import { useOptimistic, useTransition, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { CalendarDays, ChevronDown, LoaderCircle } from 'lucide-react'
import { dashboardPeriods } from '@/lib/dashboard/summary'

type PeriodId = typeof dashboardPeriods[number]['id']

export default function DashboardPeriodView({ period, range, children }: {
  period: PeriodId
  range: string
  children: ReactNode
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [selected, setSelected] = useOptimistic(period)

  function changePeriod(value: string) {
    const option = dashboardPeriods.find(item => item.id === value)
    if (pending || !option || option.id === period) return

    startTransition(() => {
      setSelected(option.id)
      router.push(option.id === 'month' ? '/dashboard' : `/dashboard?period=${option.id}`, { scroll: false })
    })
  }

  return (
    <div className="dash-page">
      <header className="dash-title">
        <h1>Ringkasan keuangan<span>.</span></h1>
        <div className="dash-period">
          <div className="dash-period-control">
            <CalendarDays className="dash-period-calendar" size={18} aria-hidden="true" />
            <select
              aria-label="Periode ringkasan keuangan"
              value={selected}
              onChange={event => changePeriod(event.target.value)}
              disabled={pending}
            >
              {dashboardPeriods.map(option => <option key={option.id} value={option.id}>{option.label}</option>)}
            </select>
            <ChevronDown className="dash-period-chevron" size={18} aria-hidden="true" />
          </div>
          <p className="dash-period-status" role="status" data-pending={pending}>
            {pending && <LoaderCircle size={15} aria-hidden="true" />}
            {pending ? 'Memuat ringkasan…' : range}
          </p>
        </div>
      </header>
      <div aria-busy={pending}>{children}</div>
    </div>
  )
}
