'use client'

import { motion } from 'framer-motion'
import { Wrench } from 'lucide-react'
import { MAINTENANCE_CATEGORIES, type MaintenanceCategory } from '@/lib/assets/categories'
import { formatIDR } from '@/lib/utils/currency'
import { formatDate } from '@/lib/utils/date'

type Entry = { id: string; note: string | null; date: string; amount: number; category: MaintenanceCategory }
type MaintenanceData = { asset_name: string } & (
  | { total: number; purchased_on: string | null; purchase_price: number | null; entries: Entry[] }
  | (Entry & { linked: boolean })
)

export default function MaintenanceCard({ data }: { data: MaintenanceData }) {
  return (
    <motion.section initial={{ y: 12, opacity: 0 }} animate={{ y: 0, opacity: 1 }}
      className="mt-2 space-y-2 rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] p-3"
      aria-label={`Perawatan ${data.asset_name}`}>
      <p className="flex items-center gap-2 break-words font-semibold text-[var(--text-primary)]">
        <Wrench size={15} className="shrink-0" /> {data.asset_name}
      </p>
      {'total' in data ? (
        <>
          <div>
            <p className="text-xs text-[var(--text-muted)]">
              {data.purchased_on ? `Perawatan sejak ${formatDate(data.purchased_on)}` : 'Total perawatan tercatat'}
            </p>
            <p className="font-semibold">{formatIDR(data.total)}</p>
          </div>
          {data.purchase_price !== null && (
            <p className="text-xs">Harga beli + perawatan tercatat · {formatIDR(data.purchase_price + data.total)}</p>
          )}
          {data.entries.map(entry => (
            <div key={entry.id} className="flex justify-between gap-2 border-t border-[var(--border)] pt-2 text-sm">
              <div className="min-w-0 break-words">
                <p>{entry.note || MAINTENANCE_CATEGORIES[entry.category]}</p>
                <p className="text-xs text-[var(--text-muted)]">{formatDate(entry.date)}</p>
              </div>
              <span className="shrink-0 font-semibold">{formatIDR(entry.amount)}</span>
            </div>
          ))}
        </>
      ) : (
        <>
          <p className="text-xs text-[var(--text-muted)]">{data.linked ? 'Transaksi terhubung' : 'Biaya perawatan tercatat'}</p>
          <div className="flex justify-between gap-2 text-sm">
            <div className="min-w-0 break-words">
              <p>{data.note || MAINTENANCE_CATEGORIES[data.category]}</p>
              <p className="text-xs text-[var(--text-muted)]">
                {MAINTENANCE_CATEGORIES[data.category]} · {formatDate(data.date)}
              </p>
            </div>
            <span className="shrink-0 font-semibold">{formatIDR(data.amount)}</span>
          </div>
        </>
      )}
    </motion.section>
  )
}
