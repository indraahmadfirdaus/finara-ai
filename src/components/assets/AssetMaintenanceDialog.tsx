'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import { motion } from 'framer-motion'
import { ArrowLeft, Link2, Plus, X } from 'lucide-react'
import WorkspaceDialog from '@/components/layout/WorkspaceDialog'
import { MAINTENANCE_CATEGORIES, type MaintenanceCategory } from '@/lib/assets/categories'
import { formatIDR } from '@/lib/utils/currency'
import { formatDate, getTodayKey } from '@/lib/utils/date'

type Expense = { transaction_id: string; note: string | null; amount: number; date: string }
type Candidate = Expense & { category: string }
type Maintenance = Expense & {
  id: string; category: MaintenanceCategory; expense_category: string; provider: string | null; odometer: number | null
}
type Page<Entry> = { entries: Entry[]; has_more: boolean }
type History = Page<Maintenance> & { total: number; purchased_on: string | null; purchase_price: number | null }
type Mode = 'history' | 'record' | 'link' | 'purchase'

const api = '/api/assets/maintenance'
const fieldClass = 'w-full border border-[var(--border)] bg-[var(--bg-elevated)] px-3 py-2'
const listVariants = { show: { transition: { staggerChildren: 0.04 } } }
const rowVariants = { initial: { opacity: 0, y: 4 }, show: { opacity: 1, y: 0 } }

async function request<Result>(url: string, init?: RequestInit): Promise<Result> {
  const response = await fetch(url, init)
  const result = await response.json().catch(() => null)
  if (!response.ok) throw new Error(result?.error ?? 'Data perawatan belum bisa diproses.')
  return result
}

function errorText(error: unknown) {
  return error instanceof Error ? error.message : 'Data perawatan belum bisa diproses.'
}

export default function AssetMaintenanceDialog({ asset, categories, vehicle, onClose }: {
  asset: { id: string; name: string }
  categories: readonly MaintenanceCategory[]
  vehicle: boolean
  onClose: () => void
}) {
  const [mode, setMode] = useState<Mode>('history')
  const [history, setHistory] = useState<History>()
  const [candidates, setCandidates] = useState<Page<Candidate>>({ entries: [], has_more: false })
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [activeQuery, setActiveQuery] = useState('')
  const [selected, setSelected] = useState('')
  const [category, setCategory] = useState(categories[0])
  const [note, setNote] = useState('')
  const [amount, setAmount] = useState('')
  const [paidOn, setPaidOn] = useState(getTodayKey)
  const [provider, setProvider] = useState('')
  const [odometer, setOdometer] = useState('')
  const [purchasePrice, setPurchasePrice] = useState('')
  const [purchasedOn, setPurchasedOn] = useState('')
  const pendingRequest = useRef<{ body: string; key: string } | null>(null)
  const saving = useRef(false)
  const url = `${api}?asset_id=${asset.id}`

  useEffect(() => {
    const controller = new AbortController()
    request<History>(url, { signal: controller.signal })
      .then(setHistory)
      .catch(problem => { if (!controller.signal.aborted) setError(errorText(problem)) })
      .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [url])

  async function loadHistory(offset = 0) {
    setLoading(true)
    setError('')
    try {
      const page = await request<History>(`${url}&offset=${offset}`)
      setHistory(previous => offset && previous
        ? { ...page, entries: [...previous.entries, ...page.entries] }
        : page)
    } catch (problem) {
      setError(errorText(problem))
    } finally {
      setLoading(false)
    }
  }

  async function loadCandidates(search: string, offset = 0) {
    setLoading(true)
    setError('')
    if (!offset) {
      setSelected('')
      setCandidates({ entries: [], has_more: false })
    }
    try {
      const page = await request<Page<Candidate>>(`${url}&available=true&offset=${offset}&query=${encodeURIComponent(search)}`)
      setActiveQuery(search)
      setCandidates(previous => offset
        ? { ...page, entries: [...previous.entries, ...page.entries] }
        : page)
    } catch (problem) {
      setError(errorText(problem))
    } finally {
      setLoading(false)
    }
  }

  function open(next: Mode) {
    setError('')
    setMode(next)
    if (next === 'purchase') {
      setPurchasedOn(history?.purchased_on ?? '')
      setPurchasePrice(history?.purchase_price?.toString() ?? '')
    }
    if (next === 'record') {
      setNote('')
      setAmount('')
      setPaidOn(getTodayKey())
    }
    if (next === 'record' || next === 'link') {
      setCategory(categories[0])
      setProvider('')
      setOdometer('')
    }
    if (next === 'link') {
      setQuery('')
      void loadCandidates('')
    }
  }

  async function mutate(method: 'POST' | 'PATCH' | 'DELETE', fields: object, endpoint = api) {
    if (saving.current) return
    saving.current = true
    setBusy(true)
    setError('')
    const body = JSON.stringify(fields)
    const headers: Record<string, string> = { 'Content-Type': 'application/json' }
    if (method === 'POST') {
      if (pendingRequest.current?.body !== body) pendingRequest.current = { body, key: crypto.randomUUID() }
      headers['Idempotency-Key'] = pendingRequest.current.key
    }
    try {
      await request(endpoint, { method, headers, body: method === 'DELETE' ? undefined : body })
      pendingRequest.current = null
      setMode('history')
      await loadHistory()
    } catch (problem) {
      setError(errorText(problem))
    } finally {
      saving.current = false
      setBusy(false)
    }
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy || loading) return
    const fields = {
      asset_id: asset.id, category, provider: provider.trim() || undefined,
      odometer: vehicle && odometer !== '' ? Number(odometer) : undefined,
    }
    if (mode === 'purchase') {
      void mutate('PATCH', {
        asset_id: asset.id, purchased_on: purchasedOn || null, purchase_price: purchasePrice === '' ? null : Number(purchasePrice),
      })
    } else if (mode === 'record') {
      void mutate('POST', { ...fields, note, amount: Number(amount), date: paidOn })
    } else if (mode === 'link' && selected) {
      void mutate('POST', { ...fields, transaction_id: selected })
    }
  }

  const categoryField = (
    <div>
      <label htmlFor="maintenance-category">Kategori perawatan</label>
      <select id="maintenance-category" className={fieldClass} value={category}
        onChange={event => setCategory(event.target.value as MaintenanceCategory)}>
        {categories.map(key => <option key={key} value={key}>{MAINTENANCE_CATEGORIES[key]}</option>)}
      </select>
    </div>
  )

  const titles: Record<Mode, string> = {
    history: 'Biaya perawatan', record: 'Catat biaya perawatan', link: 'Hubungkan transaksi', purchase: 'Info pembelian',
  }
  const title = titles[mode]
  const today = getTodayKey()

  return (
    <WorkspaceDialog label={`${title} · ${asset.name}`} error={error}
      onClose={() => { if (!busy) onClose() }}>
      <div className="mb-4 flex items-center justify-between gap-2">
        <div className="min-w-0">
          {mode !== 'history' && (
            <button type="button" className="finara-text-link -ml-1 mb-1" disabled={busy || loading}
              onClick={() => open('history')}><ArrowLeft size={15} /> Perawatan</button>
          )}
          <h3 className="text-lg">{title}</h3>
          <p className="break-words text-sm text-[var(--text-muted)]">{asset.name}</p>
        </div>
        <button type="button" className="icon-button shrink-0" aria-label="Tutup" disabled={busy} onClick={onClose}><X size={18} /></button>
      </div>

      {mode === 'history' && (
        <div className="space-y-4">
          {history && (
            <section className="workspace-summary space-y-2" aria-label="Ringkasan perawatan">
              <div>
                <p className="workspace-subtitle">{history.purchased_on ? 'Perawatan tercatat sejak beli' : 'Total perawatan tercatat'}</p>
                <p className="text-2xl font-semibold">{formatIDR(history.total)}</p>
              </div>
              {history.purchase_price !== null && (
                <div className="text-sm">
                  <p>Harga beli + perawatan tercatat</p>
                  <p className="font-semibold">{formatIDR(history.purchase_price + history.total)}</p>
                </div>
              )}
              <button type="button" className="finara-text-link" disabled={busy || loading} onClick={() => open('purchase')}>
                {history.purchased_on ? `Dibeli ${formatDate(history.purchased_on)} · Ubah info` : 'Isi info pembelian'}
              </button>
            </section>
          )}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <button type="button" className="finara-button compact !w-auto" disabled={busy || loading || !history} onClick={() => open('record')}>
              <Plus size={16} /> Catat biaya
            </button>
            <button type="button" className="finara-text-link" disabled={busy || loading || !history} onClick={() => open('link')}>
              <Link2 size={16} /> Hubungkan transaksi
            </button>
          </div>
          {loading && <p role="status" className="text-sm text-[var(--text-muted)]">Memuat perawatan…</p>}
          {!history && !loading && (
            <button type="button" className="finara-text-link" onClick={() => void loadHistory()}>Coba lagi</button>
          )}
          {history && !history.entries.length && !loading && (
            <p className="text-sm text-[var(--text-muted)]">Belum ada biaya perawatan tercatat.</p>
          )}
          {!!history?.entries.length && (
            <motion.ul className="workspace-ledger" variants={listVariants} initial="initial" animate="show">
              {history.entries.map(entry => (
                <motion.li key={entry.id} variants={rowVariants} className="flex flex-wrap justify-between gap-x-4 gap-y-1">
                  <div className="min-w-0 flex-1 break-words">
                    <p className="font-medium">{entry.note || entry.expense_category}</p>
                    <p className="text-xs text-[var(--text-muted)]">
                      {formatDate(entry.date)} · {MAINTENANCE_CATEGORIES[entry.category] ?? entry.category}
                    </p>
                    {(entry.provider || entry.odometer !== null) && (
                      <p className="text-xs text-[var(--text-muted)]">
                        {[entry.provider, entry.odometer !== null && `${entry.odometer.toLocaleString('id-ID')} km`]
                          .filter(Boolean).join(' · ')}
                      </p>
                    )}
                    {history.purchased_on && entry.date < history.purchased_on && (
                      <p className="text-xs text-[var(--text-muted)]">Sebelum tanggal beli</p>
                    )}
                  </div>
                  <div className="text-right text-sm">
                    <p className="font-semibold">{formatIDR(entry.amount)}</p>
                    <button type="button" className="finara-text-link" disabled={busy || loading}
                      aria-label={`Lepas tautan ${entry.note || entry.expense_category}`}
                      onClick={() => void mutate('DELETE', {}, `${api}?id=${entry.id}`)}>Lepas tautan</button>
                  </div>
                </motion.li>
              ))}
            </motion.ul>
          )}
          {history?.has_more && (
            <button type="button" className="finara-text-link" disabled={busy || loading}
              onClick={() => void loadHistory(history.entries.length)}>Muat lagi</button>
          )}
        </div>
      )}

      {mode === 'link' && (
        <div className="mb-4 space-y-2">
          <form className="flex items-end gap-2" onSubmit={event => { event.preventDefault(); void loadCandidates(query) }}>
            <div className="min-w-0 flex-1">
              <label htmlFor="maintenance-search">Cari pengeluaran</label>
              <input id="maintenance-search" type="search" className={fieldClass} placeholder="Deskripsi atau kategori"
                maxLength={120} value={query} onChange={event => setQuery(event.target.value)} />
            </div>
            <button type="submit" className="finara-text-link shrink-0" disabled={loading || busy}>Cari</button>
          </form>
          {loading && <p role="status" className="text-sm text-[var(--text-muted)]">Memuat pengeluaran…</p>}
          {!loading && !error && !candidates.entries.length && <p className="text-sm text-[var(--text-muted)]">Belum ada pengeluaran yang bisa dihubungkan.</p>}
          {candidates.entries.length > 0 && (
            <fieldset className="workspace-ledger max-h-52 overflow-y-auto">
              <legend className="sr-only">Pilih satu pengeluaran</legend>
              {candidates.entries.map(entry => (
                <label key={entry.transaction_id} className="!mb-0 !flex cursor-pointer items-center gap-2">
                  <input type="radio" name="maintenance-transaction" value={entry.transaction_id} checked={selected === entry.transaction_id}
                    disabled={busy || loading} onChange={() => setSelected(entry.transaction_id)} />
                  <span className="min-w-0 flex-1 break-words">
                    {entry.note || entry.category}
                    <span className="block text-xs text-[var(--text-muted)]">{formatDate(entry.date)} · {entry.category}</span>
                  </span>
                  <span>{formatIDR(entry.amount)}</span>
                </label>
              ))}
            </fieldset>
          )}
          {candidates.has_more && (
            <button type="button" className="finara-text-link" disabled={busy || loading}
              onClick={() => void loadCandidates(activeQuery, candidates.entries.length)}>Muat lagi</button>
          )}
        </div>
      )}

      {mode !== 'history' && (
        <form className="space-y-3" onSubmit={save}>
          {mode !== 'purchase' && categoryField}
          {mode === 'record' && (
            <>
              <div>
                <label htmlFor="maintenance-note">Deskripsi</label>
                <input id="maintenance-note" className={fieldClass} required maxLength={1000}
                  value={note} onChange={event => setNote(event.target.value)} />
              </div>
              <div>
                <label htmlFor="maintenance-amount">Nominal (Rp)</label>
                <input id="maintenance-amount" className={fieldClass} required min={1} inputMode="numeric" type="number"
                  value={amount} onChange={event => setAmount(event.target.value)} />
              </div>
              <div>
                <label htmlFor="maintenance-date">Tanggal bayar</label>
                <input id="maintenance-date" className={fieldClass} type="date" max={today} required
                  value={paidOn} onChange={event => setPaidOn(event.target.value)} />
              </div>
            </>
          )}
          {mode === 'purchase' && (
            <>
              <div>
                <label htmlFor="maintenance-purchased-on">Tanggal beli (opsional)</label>
                <input id="maintenance-purchased-on" className={fieldClass} type="date" max={today}
                  value={purchasedOn} onChange={event => setPurchasedOn(event.target.value)} />
              </div>
              <div>
                <label htmlFor="maintenance-price">Harga beli (Rp, opsional)</label>
                <input id="maintenance-price" className={fieldClass} type="number" inputMode="numeric" min={0}
                  value={purchasePrice} onChange={event => setPurchasePrice(event.target.value)} />
              </div>
            </>
          )}
          {mode !== 'purchase' && (
            <details>
              <summary className="cursor-pointer text-sm text-[var(--text-secondary)]">Detail opsional</summary>
              <label className="workspace-label" htmlFor="maintenance-provider">{vehicle ? 'Bengkel' : 'Penyedia jasa'}</label>
              <input id="maintenance-provider" className={fieldClass} maxLength={120}
                value={provider} onChange={event => setProvider(event.target.value)} />
              {vehicle && (
                <>
                  <label className="workspace-label" htmlFor="maintenance-odometer">Odometer (km)</label>
                  <input id="maintenance-odometer" className={fieldClass} type="number" inputMode="numeric" min={0} max={2_147_483_647}
                    value={odometer} onChange={event => setOdometer(event.target.value)} />
                </>
              )}
            </details>
          )}
          <motion.button whileTap={{ scale: 0.97 }} type="submit" className="finara-button"
            disabled={loading || busy || (mode === 'link' && !selected)}>
            {busy ? 'Menyimpan…' : mode === 'link' ? 'Hubungkan transaksi' : 'Simpan'}
          </motion.button>
        </form>
      )}
    </WorkspaceDialog>
  )
}
