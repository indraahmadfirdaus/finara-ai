'use client'

interface ProgressBarProps {
  percent: number
  height?: number
  className?: string
  showLabel?: boolean
  color?: string
  label?: string
}

function getColor(percent: number): string {
  if (percent >= 85) return 'var(--danger)'
  if (percent >= 60) return 'var(--warning)'
  return 'var(--success)'
}

export default function ProgressBar({
  percent,
  height = 6,
  className = '',
  showLabel = false,
  color: colorProp,
  label,
}: ProgressBarProps) {
  const clamped = Math.min(100, Math.max(0, percent))
  const color = colorProp ?? getColor(clamped)

  return (
    <div className={className}>
      <div
        className="w-full rounded-sm overflow-hidden"
        role={label ? 'progressbar' : undefined}
        aria-label={label}
        aria-valuenow={label ? clamped : undefined}
        style={{ height, background: 'var(--bg-elevated)' }}
      >
        <div
          className="progress-fill"
          style={{ transform: `scaleX(${clamped / 100})`, background: color }}
        />
      </div>
      {showLabel && (
        <span className="text-xs mt-1 block" style={{ color: 'var(--text-muted)' }}>
          {clamped.toFixed(0)}%
        </span>
      )}
    </div>
  )
}
