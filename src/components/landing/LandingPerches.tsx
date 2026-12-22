'use client'

import { useEffect, useState, type ReactNode } from 'react'
import MascotOrb from './MascotOrb'
import styles from './landing.module.css'

export default function LandingPerches({ children }: { children: ReactNode }) {
  const [perch, setPerch] = useState('hero')

  useEffect(() => {
    const observer = new IntersectionObserver((entries) => {
      const visible = entries.find((entry) => entry.isIntersecting)
      if (visible) setPerch((visible.target as HTMLElement).dataset.perch!)
    }, { rootMargin: '-18% 0px -25% 0px' })
    document.querySelectorAll('[data-perch]').forEach((anchor) => observer.observe(anchor))
    return () => observer.disconnect()
  }, [])

  return (
    <div data-active-perch={perch} className={styles.perches}>
      {children}
    </div>
  )
}

export function LandingPerch({ name }: { name: 'hero' | 'demo' }) {
  return (
    <span data-perch={name} className={styles.perch}>
      <MascotOrb state={name === 'hero' ? 'wave' : 'idle'} size={86} />
    </span>
  )
}
