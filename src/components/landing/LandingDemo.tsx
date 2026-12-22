'use client'

import { useState } from 'react'
import { RotateCcw } from 'lucide-react'
import { formatIDR } from '@/lib/utils/currency'
import MascotOrb from './MascotOrb'
import styles from './landing.module.css'

const scenarios = [
  {
    label: 'Catat transaksi',
    prompt: 'Tadi beli kopi Rp28.000.',
    reply: 'Sudah kucatat sebagai pengeluaran hari ini.',
    heading: 'Kopi',
    amount: 28_000,
    detail: 'Makanan & minuman',
    rows: [],
    mood: 'happy',
  },
  {
    label: 'Lihat pengeluaran',
    prompt: 'Bulan ini aku paling banyak belanja apa?',
    reply: 'Pengeluaran terbesar bulan ini ada di makanan dan minuman.',
    heading: 'Pengeluaran bulan ini',
    amount: 2_450_000,
    detail: '',
    rows: [{ label: 'Makanan & minuman', amount: 1_200_000 }, { label: 'Transportasi', amount: 750_000 }, { label: 'Lainnya', amount: 500_000 }],
    mood: 'idle',
  },
  {
    label: 'Cek anggaran',
    prompt: 'Anggaran makan bulan ini masih cukup?',
    reply: 'Anggaran makan sudah terpakai 85%.',
    heading: 'Sisa anggaran makan',
    amount: 150_000,
    detail: 'Dari anggaran Rp 1.000.000',
    rows: [{ label: 'Terpakai', amount: 850_000 }],
    mood: 'worried',
  },
] as const

export default function LandingDemo() {
  const [selected, setSelected] = useState(1)
  const [revision, setRevision] = useState(0)
  const example = scenarios[selected]

  return (
    <div className={styles.demo}>
      <div className={styles.demoHeader}>
        <span className="metadata">Demo · Data contoh</span>
        <button type="button" className="icon-button" aria-label="Putar ulang contoh" title="Putar ulang contoh" onClick={() => setRevision(n => n + 1)}>
          <RotateCcw size={16} />
        </button>
      </div>
      <div className={styles.demoChoices} aria-label="Contoh percakapan" role="group">
        {scenarios.map((scenario, index) => (
          <button key={scenario.label} type="button" aria-pressed={selected === index} onClick={() => setSelected(index)}>
            {scenario.label}
          </button>
        ))}
      </div>
      <div className={styles.demoStage} aria-live="polite">
        <div className={styles.demoExchange} key={`${selected}-${revision}`}>
          <p className={styles.demoQuestion}>{example.prompt}</p>
          <div className={styles.demoAssistant}>
            <MascotOrb size={36} state={example.mood} />
            <p>{example.reply}</p>
          </div>
          <div className={styles.demoResult}>
            <p>{example.heading}</p>
            <strong>{formatIDR(example.amount)}</strong>
            {example.detail && <p>{example.detail}</p>}
            {example.rows.length > 0 && (
              <ul>
                {example.rows.map(row => (
                  <li key={row.label}>
                    <span>{row.label}</span>
                    <span>{formatIDR(row.amount)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
