'use client'

import { Moon, Sun } from 'lucide-react'
import { useTheme } from '@/lib/theme'

export function ThemeButton() {
  const { theme, toggle } = useTheme()
  const label = theme === 'dark' ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'
  return (
    <button type="button" className="icon-button" onClick={toggle} aria-label={label} title={label}>
      {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
    </button>
  )
}
