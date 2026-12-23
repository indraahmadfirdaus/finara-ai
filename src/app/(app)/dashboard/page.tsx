export const dynamic = 'force-dynamic'

import { createClient } from '@/lib/supabase/server'
import { getPeriodRange } from '@/lib/utils/date'
import BalanceHero from '@/components/dashboard/BalanceHero'
import InsightSection from '@/components/dashboard/InsightSection'
import { formatIDR } from '@/lib/utils/currency'
import FinanceIllustration from '@/components/shared/FinanceIllustration'
import '@/components/dashboard/dashboard.css'

async function getDashboardData() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  const userId = user?.id
  if (!userId) return null

  const range = getPeriodRange('month')

  const { data: txRows } = await supabase
    .from('transactions')
    .select('amount, type, category, movement')
    .eq('user_id', userId)
    .gte('date', range.start)
    .lte('date', range.end)
    .is('deleted_at', null)

  const rows = (txRows ?? []).filter(row => row.movement === 'ordinary')
  const otherCash = (txRows ?? []).filter(row => row.movement === 'asset_purchase' || row.movement === 'debt_principal')
    .reduce((sum, row) => sum + (row.type === 'income' ? row.amount : -row.amount), 0)
  const income = rows.filter(r => r.type === 'income').reduce((s, r) => s + r.amount, 0)
  const expenses = rows.filter(r => r.type === 'expense')
  const expense = expenses.reduce((s, r) => s + r.amount, 0)
  const categoryTotals = new Map<string, number>()
  for (const row of expenses) {
    const category = row.category || 'Tanpa kategori'
    categoryTotals.set(category, (categoryTotals.get(category) ?? 0) + row.amount)
  }

  const categories = [...categoryTotals].sort((a, b) => b[1] - a[1])
  return { income, expense, balance: income - expense + otherCash, categories, monthStart: range.start }
}

export default async function DashboardPage() {
  const data = await getDashboardData()
  const month = data && new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric', timeZone: 'UTC' })
    .format(new Date(data.monthStart))

  return (
    <div className="dash-page">
      <header className="dash-title">
        <h1>Ringkasan keuangan<span>.</span></h1>
        <p className="metadata">{month ?? 'Bulan ini'}</p>
      </header>
      <BalanceHero income={data?.income ?? 0} expense={data?.expense ?? 0} balance={data?.balance ?? 0} />
      <div className="dash-details">
        <InsightSection>
          <section className="dash-section" aria-labelledby="dash-categories">
            <h2 id="dash-categories">Pengeluaran per kategori</h2>
            {data?.categories.length ? (
              <ul className="dash-categories">
                {data.categories.map(([category, amount]) => (
                  <li key={category}>
                    <p><span>{category}</span><strong>{formatIDR(amount)}</strong></p>
                    <div className="dash-category-track" aria-hidden="true">
                      <div style={{ width: `${data.expense > 0 ? amount / data.expense * 100 : 0}%` }} />
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="dash-empty">
                <FinanceIllustration concept="receipt" />
                <p>Belum ada pengeluaran bulan ini.</p>
              </div>
            )}
          </section>
        </InsightSection>
      </div>
    </div>
  )
}
