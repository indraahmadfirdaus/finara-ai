import Link from 'next/link'
import { ArrowDownLeft, ArrowUpRight } from 'lucide-react'
import { formatIDR } from '@/lib/utils/currency'

export default function BalanceHero({ income, expense, balance }: { income: number; expense: number; balance: number }) {
  return (
    <section className="dash-overview" aria-labelledby="cash-flow">
      <div className="dash-net">
        <h2 id="cash-flow">Arus kas bersih</h2>
        <p className="dash-net-amount" style={{ color: balance < 0 ? 'var(--danger)' : undefined }}>{formatIDR(balance)}</p>
        <p className="dash-description">Perubahan kas pada periode terpilih, di luar transfer antar rekening.</p>
        <Link href="/transactions" className="finara-text-link">Lihat transaksi <ArrowUpRight size={16} /></Link>
      </div>
      <dl className="dash-totals">
        <div>
          <dt><ArrowDownLeft size={17} style={{ color: 'var(--success)' }} /> Pemasukan</dt>
          <dd>{formatIDR(income)}</dd>
        </div>
        <div>
          <dt><ArrowUpRight size={17} style={{ color: 'var(--danger)' }} /> Pengeluaran</dt>
          <dd>{formatIDR(expense)}</dd>
        </div>
      </dl>
    </section>
  )
}
