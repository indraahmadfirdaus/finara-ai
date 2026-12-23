'use client'

import { useEffect, useRef } from 'react'
import styles from './landing.module.css'

const items = [
  { concept: 'receipt', title: 'Catat transaksi', detail: 'Ketik atau foto struk.' },
  { concept: 'chart', title: 'Cek pengeluaran', detail: 'Lihat belanja per kategori.' },
  { concept: 'savings', title: 'Atur anggaran', detail: 'Pantau batas belanja dan tabungan.' },
] as const

export default function LandingCapabilities() {
  const list = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!list.current || !('IntersectionObserver' in window)) return
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting && entry.intersectionRatio >= .6) {
          entry.target.setAttribute('data-entered', '')
          observer.unobserve(entry.target)
        }
      }
    }, { threshold: .6 })
    list.current.querySelectorAll('figure').forEach(item => observer.observe(item))
    return () => observer.disconnect()
  }, [])

  return (
    <section id="fitur" className={styles.capabilities}>
      <h2>Fitur Finara<span>.</span></h2>
      <div className={styles.capabilityGrid} ref={list}>
        {items.map(({ concept, title, detail }) => (
          <article key={concept}>
            <div><h3>{title}</h3><p>{detail}</p></div>
            <figure>
              <svg viewBox="0 0 132 110" fill="none" aria-hidden="true">
                <g stroke="var(--art-ink)" strokeWidth="1.5" strokeLinejoin="round">
                  <path d="m9 76 55-28 59 28v8l-57 28L9 84Z" fill="var(--art-edge)" />
                  <path d="m9 76 55-28 59 28-57 28z" fill="var(--art-paper)" />
                  <g className={styles.artLayer} data-concept={concept}>
                    {concept === 'receipt' && <>
                      <path d="m35 32 33-17 33 16-34 18zm0 0 32 17v43l-5-7-7 1-6-8-7 1-7-7z" fill="var(--bg-surface)" />
                      <path d="m67 49 34-18v38L67 92z" fill="var(--art-cover)" />
                      <path d="m43 47 16 8m-16 2 12 6m-12 3 16 8" stroke="var(--art-indigo)" strokeLinecap="round" />
                      <path d="m49 33 18-9 17 8-18 9z" fill="var(--art-edge)" />
                    </>}
                    {concept === 'chart' && <>
                      <path d="m29 66 13-7 13 6v17l-13 7-13-7z" fill="var(--art-edge)" />
                      <path d="m48 44 14-8 14 7v34l-14 8-14-7z" fill="var(--art-cover)" />
                      <path d="m72 28 15-8 15 7v44l-15 8-15-7z" fill="var(--art-indigo)" />
                      <path d="m29 66 13 7 13-8-13-6zm19-22 14 7 14-8-14-7zm24-16 15 7 15-8-15-7z" fill="var(--bg-surface)" />
                      <path d="M42 73v16m20-38v34m25-50v44" />
                    </>}
                    {concept === 'savings' && <>
                      <path d="m30 47 34-17 40 18v29L65 96 30 79z" fill="var(--art-indigo)" />
                      <path d="m30 47 34-17 40 18-39 19z" fill="var(--art-cover)" />
                      <path d="m30 47 35 20v29L30 79z" fill="var(--art-edge)" />
                      <path d="m54 51 19-10 7 3-19 10z" fill="var(--art-ink)" />
                      <ellipse cx="66" cy="28" rx="14" ry="13" fill="var(--art-gold)" />
                      <path d="M61 29h10m-5-6v11" strokeLinecap="round" />
                    </>}
                  </g>
                </g>
              </svg>
            </figure>
          </article>
        ))}
      </div>
    </section>
  )
}
