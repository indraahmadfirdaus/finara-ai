import { ArrowUpRight, ChevronDown, Smartphone } from 'lucide-react'
import MascotOrb from '@/components/landing/MascotOrb'

const hints = [
  { label: 'Catat pengeluaran', text: 'beli makan siang 25k' },
  { label: 'Rekap bulan ini', text: 'rekap keuangan bulan ini' },
  { label: 'Buat anggaran', text: 'bantu aku buat anggaran bulanan' },
  { label: 'Cek saldo', text: 'berapa saldo saya?' },
  { label: 'Tujuan tabungan', text: 'lihat goals tabungan saya' },
  { label: 'Hutang saya', text: 'hutang aku ke siapa saja?' },
  { label: 'Analisis pengeluaran', text: 'analisis pengeluaran saya minggu ini' },
  { label: 'Fitur Finara', text: 'fitur-fitur Finara ada apa saja?' },
  { label: 'Pasang di HP', text: 'cara install Finara di HP', icon: Smartphone },
]

export default function ChatWelcome({ onHint, disabled }: { onHint: (h: string) => void; disabled: boolean }) {
  const renderHint = (hint: typeof hints[number]) => {
    const Icon = hint.icon ?? ArrowUpRight
    return (
      <button key={hint.text} onClick={() => onHint(hint.text)} disabled={disabled}>
        {hint.label} <Icon size={14} aria-hidden="true" />
      </button>
    )
  }

  return (
    <section className="chat-welcome chat-width" aria-labelledby="chat-welcome-title">
      <div className="chat-welcome-perch"><MascotOrb state="wave" size={86} /></div>
      <h2 id="chat-welcome-title">Halo, aku Finara<span>.</span></h2>
      <p>Mau catat transaksi atau cek pengeluaran?</p>
      <div className="chat-hints">{hints.slice(0, 3).map(renderHint)}</div>
      <details className="chat-more-hints">
        <summary>Pertanyaan lain <ChevronDown size={16} aria-hidden="true" /></summary>
        <div className="chat-hints">{hints.slice(3).map(renderHint)}</div>
      </details>
    </section>
  )
}
