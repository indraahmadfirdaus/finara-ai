import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import WorkspacePage from '@/components/layout/WorkspacePage'

const stack = [
  { label: "AI", value: "DeepSeek AI" },
  { label: "Framework", value: "Next.js 16 + React 19" },
  { label: "Styling", value: "Tailwind CSS v4" },
  { label: "Database", value: "Supabase (PostgreSQL)" },
  { label: "Auth", value: "Supabase Auth" },
  { label: "Animasi", value: "Framer Motion v12" },
  { label: "Grafik", value: "SVG dan CSS" },
];

const usage = [
  {
    q: "Catat pengeluaran",
    a: '"Beli bensin 50k" atau "makan siang 25rb di warteg"',
  },
  {
    q: "Catat pemasukan",
    a: '"Gaji masuk 5 juta" atau "terima transfer 200k dari Budi"',
  },
  { q: "Lihat rekap", a: '"Rekap bulan ini" atau "pengeluaran minggu ini"' },
  {
    q: "Kelola budget",
    a: '"Set budget makanan 1 juta bulan ini" atau "budget saya apa aja?"',
  },
  {
    q: "Goals tabungan",
    a: '"Buat goal liburan Bali target 5 juta" atau "tambah 200k ke goal Bali"',
  },
  {
    q: "Hutang & piutang",
    a: '"Catat hutang ke Budi 150k untuk kopi" atau "Budi sudah bayar"',
  },
  {
    q: "Cek aset",
    a: '"Berapa total aset saya?" atau "update saldo BCA jadi 3 juta"',
  },
  {
    q: "Navigasi",
    a: '"Buka dashboard" atau "lihat daftar transaksi bulan lalu"',
  },
];

export default function AboutPage() {
  return (
    <WorkspacePage title="Tentang Finara" back={{ href: '/profile', label: 'Profil' }}>
      <div className="workspace-reading">
        <p className="text-base leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
          Finara adalah asisten keuangan pribadi dalam Bahasa Indonesia. Catat transaksi lewat chat atau foto struk, lalu cek pengeluaran, anggaran, tabungan, aset, dan hutang di satu tempat.
        </p>
        <Link href="/chat" className="finara-text-link my-3">Buka obrolan <ArrowUpRight size={16} /></Link>
        <section className="workspace-section">
          <h2>Contoh pertanyaan</h2>
          <dl className="workspace-ledger mt-3">
            {usage.map(({ q, a }) => (
              <div className="grid gap-1 sm:grid-cols-[1fr_2fr] sm:gap-4" key={q}>
                <dt className="font-medium text-sm">{q}</dt>
                <dd className="text-sm" style={{ color: 'var(--text-secondary)' }}>{a}</dd>
              </div>
            ))}
          </dl>
        </section>
        <section className="workspace-section">
          <h2>Teknologi</h2>
          <dl className="workspace-ledger mt-3">
            {stack.map(({ label, value }) => (
              <div className="flex justify-between gap-3 text-sm" key={label}>
                <dt style={{ color: 'var(--text-secondary)' }}>{label}</dt>
                <dd className="text-right font-medium">{value}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>
    </WorkspacePage>
  )
}
