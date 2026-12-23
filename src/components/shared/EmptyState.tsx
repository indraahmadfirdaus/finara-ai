'use client'

import FinanceIllustration, { type FinanceConcept } from './FinanceIllustration'

interface EmptyStateProps {
  title: string
  description?: string
  icon?: React.ReactNode
  concept?: FinanceConcept
}

export default function EmptyState({ title, description, icon, concept }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center py-12 px-5 text-center">
      {concept ? (
        <FinanceIllustration concept={concept} className="mb-3 w-20" />
      ) : icon && (
        <div className="mb-3 text-3xl" aria-hidden="true">{icon}</div>
      )}
      <h3 className="text-base font-semibold mb-1" style={{ color: 'var(--text-primary)' }}>
        {title}
      </h3>
      {description && (
        <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
          {description}
        </p>
      )}
    </div>
  )
}
