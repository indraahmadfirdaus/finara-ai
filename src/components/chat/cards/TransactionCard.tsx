'use client'

import { motion } from 'framer-motion'
import { ArrowDownLeft, ArrowUpRight } from 'lucide-react'
import { formatIDR } from '@/lib/utils/currency'
import { formatDateShort } from '@/lib/utils/date'

interface TransactionCardData {
  id?: string
  type: 'income' | 'expense'
  amount: number
  category: string
  note?: string
  date?: string
  _action?: 'created' | 'updated' | 'deleted'
}

export default function TransactionCard({ data }: { data: TransactionCardData }) {
  const isIncome = data.type === 'income'
  const accentColor = isIncome ? 'var(--success)' : 'var(--danger)'
  const Direction = isIncome ? ArrowDownLeft : ArrowUpRight
  const actionLabel = { created: 'Dicatat', updated: 'Diperbarui', deleted: 'Dihapus' }

  return (
    <motion.div
      initial={{ y: 10, opacity: 0, scale: 0.97 }}
      animate={{ y: 0, opacity: 1, scale: 1 }}
      transition={{ type: 'spring', stiffness: 320, damping: 24 }}
      className="mt-2 px-4 py-3 rounded-md flex flex-wrap items-center gap-3"
      style={{
        background: 'var(--bg-surface)',
        border: '1px solid var(--border)',
      }}
    >
      <Direction size={19} aria-hidden="true" style={{ color: accentColor }} />
      <div className="flex-1 min-w-24">
        <p className="text-sm font-semibold leading-tight">
          {data.note || data.category}
        </p>
        <p className="metadata mt-1">
          {data._action ? `${actionLabel[data._action]} · ` : ''}{data.category}{data.date ? ` · ${formatDateShort(data.date)}` : ''}
        </p>
      </div>

      {/* Amount */}
      <p
        className="text-base font-bold tabular-nums"
        style={{ color: accentColor }}
      >
        {isIncome ? '+' : '-'}{formatIDR(data.amount)}
      </p>
    </motion.div>
  )
}
