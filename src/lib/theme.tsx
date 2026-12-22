'use client'

import { useSyncExternalStore } from 'react'
import { MotionConfig } from 'framer-motion'

type Theme = 'dark' | 'light'
const themeEvent = 'finara-theme-change'

function currentTheme(): Theme {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'
}

function subscribe(onChange: () => void) {
  const syncTabs = (event: StorageEvent) => {
    if (event.key !== 'finara-theme' && event.key !== null) return
    document.documentElement.dataset.theme = event.newValue === 'dark' ? 'dark' : 'light'
    onChange()
  }
  window.addEventListener(themeEvent, onChange)
  window.addEventListener('storage', syncTabs)
  return () => {
    window.removeEventListener(themeEvent, onChange)
    window.removeEventListener('storage', syncTabs)
  }
}

function toggle() {
  const next = currentTheme() === 'dark' ? 'light' : 'dark'
  document.documentElement.dataset.theme = next
  try { localStorage.setItem('finara-theme', next) } catch { /* theme applies for this page */ }
  window.dispatchEvent(new Event(themeEvent))
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>
}

export function useTheme() {
  const theme = useSyncExternalStore(subscribe, currentTheme, (): Theme => 'light')
  return { theme, toggle }
}
