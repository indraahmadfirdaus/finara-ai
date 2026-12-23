'use client'

import { useEffect, useState } from 'react'

export type MascotState = 'idle' | 'wave' | 'thinking' | 'happy' | 'worried' | 'error' | 'sleep'

export default function MascotOrb({ state, size = 56 }: { state: MascotState; size?: number }) {
  const [resting, setResting] = useState(false)

  useEffect(() => {
    if (state !== 'idle' && state !== 'wave') return
    let timer: ReturnType<typeof setTimeout>
    function reset() {
      clearTimeout(timer)
      setResting(false)
      if (!document.hidden) timer = setTimeout(() => setResting(true), 45_000)
    }
    reset()
    document.addEventListener('pointerdown', reset)
    document.addEventListener('keydown', reset)
    document.addEventListener('visibilitychange', reset)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('pointerdown', reset)
      document.removeEventListener('keydown', reset)
      document.removeEventListener('visibilitychange', reset)
    }
  }, [state])

  const mood = resting && (state === 'idle' || state === 'wave') ? 'sleep' : state
  const softEyes = mood === 'sleep' || mood === 'happy' || mood === 'error'

  return (
    <svg className="finara-owl" data-mood={mood} width={size} height={size} viewBox="0 0 104 104" fill="none" aria-hidden="true">
      <ellipse cx="52" cy="95" rx="30" ry="3" fill="var(--art-ink)" opacity=".18" />
      <g className="owl-body" stroke="var(--art-ink)" strokeWidth="2.4" strokeLinejoin="round">
        <path d="M30 52Q16 62 24 79q8 13 28 13t28-13q8-17-6-27Z" fill="var(--art-cover)" />
        <path className="owl-wing" style={{ transformOrigin: '27px 58px' }} d="M27 58q-15 3-13 22 12 0 17-14" fill="var(--art-indigo)" />
        <path className="owl-wing owl-wing-right" style={{ transformOrigin: '77px 58px' }} d="M77 58q15 3 13 22-12 0-17-14" fill="var(--art-indigo)" />
        <path d="M34 69q18-13 36 0v10q-4 10-18 10t-18-10Z" fill="var(--art-cream)" />
        <path d="m43 72 4 3 5-3 5 3 4-3" fill="none" stroke="var(--art-line)" strokeLinecap="round" />
        <path d="M32 93q1-9 11-6l4 6Zm25 0 4-6q10-3 11 6Z" fill="var(--art-gold)" />
        <g className="owl-head">
          <path d="M19 36Q14 24 18 13l17 10q17-7 34 0l17-10q4 11-1 23 11 26-11 34-22 7-44 0Q8 62 19 36Z" fill="var(--art-cover)" />
          <path d="M52 43q-8-13-21-10-14 3-13 17 1 15 19 17l15 3 15-3q18-2 19-17 1-14-13-17-13-3-21 10Z" fill="var(--art-cream)" />
          {softEyes ? (
            <path d={mood === 'happy' ? 'M27 52q8-10 16 0m18 0q8-10 16 0' : 'M27 49q8 8 16 0m18 0q8 8 16 0'} strokeLinecap="round" />
          ) : (
            <g className="owl-eyes" stroke="none" fill="var(--art-ink)">
              <ellipse cx="35" cy="48" rx="7" ry="9" /><ellipse cx="69" cy="48" rx="7" ry="9" />
              <g fill="var(--art-cream)"><circle cx="33" cy="45" r="2.5" /><circle cx="67" cy="45" r="2.5" /></g>
            </g>
          )}
          {mood === 'worried' && <path d="m27 39 12-4m26 0 12 4" strokeLinecap="round" />}
          <path d="m46 56 6-4 6 4-6 7Z" fill="var(--art-gold)" />
        </g>
      </g>
      {mood === 'happy' && <path d="m9 15 2 5 5 2-5 2-2 5-2-5-5-2 5-2zm86-6 2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="var(--art-gold)" />}
      {mood === 'sleep' && <path d="M79 6h8l-8 8h8m5-12h8l-8 8h8" stroke="var(--accent-light)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />}
    </svg>
  )
}
