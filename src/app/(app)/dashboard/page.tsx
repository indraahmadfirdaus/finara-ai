export const dynamic = 'force-dynamic'

import { createClient } from '@/lib/supabase/server'
import { getDashboardPeriod, summarizeDashboard } from '@/lib/dashboard/summary'
import BalanceHero from '@/components/dashboard/BalanceHero'
import InsightSection from '@/components/dashboard/InsightSection'
import DashboardPeriodView from './DashboardPeriodView'
import SpendingChartClient from './SpendingChartClient'
import FinanceIllustration from '@/components/shared/FinanceIllustration'
import '@/components/dashboard/dashboard.css'

const pageSize = 1000
const rangeFormat = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeZone: 'UTC' })

async function getDashboardData(period: ReturnType<typeof getDashboardPeriod>) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null

  const { range } = period
  const rows: Parameters<typeof summarizeDashboard>[0] = []
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await supabase
      .from('transactions')
      .select('amount, type, category, movement, date')
      .eq('user_id', user.id)
      .gte('date', range.start)
      .lte('date', range.end)
      .is('deleted_at', null)
      .order('date')
      .order('id')
      .range(offset, offset + pageSize - 1)

    if (error) throw new Error('Ringkasan keuangan belum bisa dimuat.')
    rows.push(...data)
    if (data.length < pageSize) break
  }

  return summarizeDashboard(rows, period.id, range)
}

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ period?: string | string[] }>
}) {
  const period = getDashboardPeriod((await searchParams).period)
  const data = await getDashboardData(period)
  const range = rangeFormat.formatRange(new Date(period.range.start), new Date(period.range.end))

  return (
    <DashboardPeriodView period={period.id} range={range}>
      <BalanceHero income={data?.income ?? 0} expense={data?.expense ?? 0} balance={data?.balance ?? 0} />
      <div className="dash-details">
        <InsightSection spending={data?.spending ?? []} spendingLabel={period.chartLabel}>
          <section className="dash-section" aria-labelledby="dash-categories">
            <h2 id="dash-categories">Pengeluaran per kategori</h2>
            {data?.categories.length ? (
              <SpendingChartClient data={data.categories.map(([category, amount]) => ({ category, amount }))} />
            ) : (
              <div className="dash-empty">
                <FinanceIllustration concept="receipt" />
                <p>Belum ada pengeluaran pada periode ini.</p>
              </div>
            )}
          </section>
        </InsightSection>
      </div>
    </DashboardPeriodView>
  )
}
