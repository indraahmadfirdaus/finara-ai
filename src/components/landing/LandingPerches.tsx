'use client'

import { useLayoutEffect, useRef, type ReactNode } from 'react'
import MascotOrb from './MascotOrb'
import styles from './landing.module.css'

export default function LandingPerches({ children }: { children: ReactNode }) {
  const area = useRef<HTMLDivElement>(null)
  const flyer = useRef<HTMLSpanElement>(null)

  useLayoutEffect(() => {
    const region = area.current
    const owl = flyer.current
    if (!region || !owl) return
    const perches = Array.from(region.querySelectorAll<HTMLElement>('[data-perch]'))
    let current = perches[0]
    if (!current) return
    let flight: Animation | undefined
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')

    function locate(perch: HTMLElement) {
      const edge = region!.getBoundingClientRect()
      const anchor = perch.getBoundingClientRect()
      return { x: anchor.left - edge.left, y: anchor.top - edge.top, scale: anchor.width / 86 }
    }

    function move(to: HTMLElement, animated: boolean) {
      const sprite = owl!
      const from = locate(current)
      const next = locate(to)
      current = to
      flight?.cancel()
      delete sprite.dataset.flying
      const end = `translate3d(${next.x}px, ${next.y}px, 0) scale(${next.scale})`
      sprite.style.transform = end
      sprite.hidden = false
      if (!animated || reduced.matches || document.hidden) return
      const midpoint = Math.min(region!.clientWidth - 86, Math.max(from.x, next.x) + 28)
      sprite.dataset.flying = ''
      const animation = sprite.animate([
        { transform: `translate3d(${from.x}px, ${from.y}px, 0) scale(${from.scale})` },
        { transform: `translate3d(${midpoint}px, ${(from.y + next.y) / 2 - 26}px, 0) scale(${(from.scale + next.scale) / 2})` },
        { transform: end },
      ], { duration: 620, easing: 'cubic-bezier(.27,.12,.25,1)' })
      flight = animation
      animation.onfinish = () => { if (flight === animation) delete sprite.dataset.flying }
    }

    function reset() { move(current, false) }
    reset()
    const visibility = new IntersectionObserver(entries => {
      const target = entries.find(entry => entry.isIntersecting && entry.intersectionRatio >= .55)?.target
      if (target && target !== current) move(target as HTMLElement, true)
    }, { threshold: .55, rootMargin: '-12% 0px -13% 0px' })
    const layout = new ResizeObserver(reset)
    layout.observe(region)
    perches.forEach(perch => { visibility.observe(perch); layout.observe(perch) })
    reduced.addEventListener('change', reset)
    document.addEventListener('visibilitychange', reset)
    return () => {
      visibility.disconnect()
      layout.disconnect()
      flight?.cancel()
      reduced.removeEventListener('change', reset)
      document.removeEventListener('visibilitychange', reset)
    }
  }, [])

  return (
    <div ref={area} className={styles.perches}>
      {children}
      <span ref={flyer} className={styles.flyer} hidden>
        <MascotOrb state="idle" size={86} />
      </span>
    </div>
  )
}

export function LandingPerch({ name }: { name: 'hero' | 'demo' }) {
  return <span aria-hidden="true" data-perch={name} className={styles.perch} />
}
