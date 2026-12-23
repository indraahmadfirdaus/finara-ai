'use client'

import { useState, useEffect, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { formatIDR } from '@/lib/utils/currency'
import { formatDate } from '@/lib/utils/date'
import { Plus, X, Loader2, Landmark, TrendingUp, Home, Car, Package, Clock, ArrowRight, Wrench } from 'lucide-react'
import AssetMaintenanceDialog from '@/components/assets/AssetMaintenanceDialog'
import WorkspacePage from '@/components/layout/WorkspacePage'
import WorkspaceDialog from '@/components/layout/WorkspaceDialog'
import WorkspaceError from '@/components/shared/WorkspaceError'
import SkeletonLoader from '@/components/shared/SkeletonLoader'
import EmptyState from '@/components/shared/EmptyState'
import { ASSET_TYPES, getMaintenanceOptions, type AssetType } from '@/lib/assets/categories'

interface Asset {
  id: string
  name: string
  type: AssetType
  institution: string | null
  value: number
  note: string | null
}

interface ValueLog {
  id: string
  old_value: number
  new_value: number
  note: string | null
  created_at: string
}

const TYPE_META: Record<AssetType, { label: string; icon: typeof Landmark; accent: string; iconBg: string; iconColor: string }> = {
  bank:       { label: 'Rekening & Tabungan', icon: Landmark,   accent: 'var(--accent)',         iconBg: 'var(--accent-dim)',       iconColor: 'var(--accent-light)' },
  investment: { label: 'Investasi',           icon: TrendingUp, accent: 'var(--success)',         iconBg: 'rgba(34,197,94,0.12)',    iconColor: 'var(--success)' },
  property:   { label: 'Properti',            icon: Home,       accent: '#F59E0B',                iconBg: 'rgba(245,158,11,0.12)',   iconColor: '#F59E0B' },
  vehicle:    { label: 'Kendaraan',           icon: Car,        accent: 'var(--text-secondary)',  iconBg: 'var(--bg-elevated)',      iconColor: 'var(--text-secondary)' },
  other:      { label: 'Lainnya',             icon: Package,    accent: 'var(--text-muted)',      iconBg: 'var(--bg-elevated)',      iconColor: 'var(--text-muted)' },
}

const containerVariants = { animate: { transition: { staggerChildren: 0.05, delayChildren: 0.1 } } }
const itemVariants = {
  initial: { opacity: 0, x: -6 },
  animate: { opacity: 1, x: 0, transition: { type: 'spring' as const, stiffness: 400, damping: 28 } },
}

export default function AssetsPage() {
  const [assets, setAssets] = useState<Asset[]>([])
  const [totalAssets, setTotalAssets] = useState(0)
  const [totalDebts, setTotalDebts] = useState(0)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [saveError, setSaveError] = useState('')

  const [showAddModal, setShowAddModal] = useState(false)
  const [formName, setFormName] = useState('')
  const [formType, setFormType] = useState<AssetType>('bank')
  const [formInstitution, setFormInstitution] = useState('')
  const [formValue, setFormValue] = useState('')
  const [formNote, setFormNote] = useState('')
  const [saving, setSaving] = useState(false)

  const [updateAsset, setUpdateAsset] = useState<Asset | null>(null)
  const [updateValue, setUpdateValue] = useState('')
  const [updateNote, setUpdateNote] = useState('')
  const [updating, setUpdating] = useState(false)

  const [logAsset, setLogAsset] = useState<Asset | null>(null)
  const [logs, setLogs] = useState<ValueLog[]>([])
  const [logsLoading, setLogsLoading] = useState(false)
  const [maintenanceAsset, setMaintenanceAsset] = useState<Asset | null>(null)

  const fetchAssets = useCallback(async (signal?: AbortSignal) => {
    try {
      const [assetsRes, debtsRes] = await Promise.all([
        fetch('/api/assets', { signal }),
        fetch('/api/debts?settled=false', { signal }),
      ])
      if (!assetsRes.ok || !debtsRes.ok) throw new Error("Data unavailable")
      const assetsData = await assetsRes.json()
      const debtsData = await debtsRes.json()
      if (signal?.aborted) return
      setAssets(assetsData.assets ?? [])
      setTotalAssets(assetsData.total ?? 0)
      const debtTotal = (debtsData.debts ?? [])
        .filter((d: { type: string }) => d.type === 'owe')
        .reduce((s: number, d: { amount: number }) => s + d.amount, 0)
      setTotalDebts(debtTotal)
      setLoadError(false)
    } catch {
      if (!signal?.aborted) setLoadError(true)
    } finally {
      if (!signal?.aborted) setLoading(false)
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    const start = setTimeout(() => { void fetchAssets(controller.signal) }, 0)
    return () => { clearTimeout(start); controller.abort() }
  }, [fetchAssets])

  async function handleCreate() {
    if (!formName || !formValue) return
    setSaveError('')
    setSaving(true)
    try {
      const response = await fetch('/api/assets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: formName,
          type: formType,
          institution: formInstitution || undefined,
          value: Math.round(parseFloat(formValue)),
          note: formNote || undefined,
        }),
      })
      if (!response.ok) throw new Error('Perubahan ditolak')
      await fetchAssets()
      setShowAddModal(false)
      setFormName(''); setFormType('bank'); setFormInstitution(''); setFormValue(''); setFormNote('')
    } catch {
      setSaveError('Perubahan gagal disimpan. Periksa isian lalu coba lagi.')
    } finally {
      setSaving(false)
    }
  }

  async function handleUpdate() {
    if (!updateAsset || !updateValue) return
    setSaveError('')
    setUpdating(true)
    try {
      const response = await fetch('/api/assets', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: updateAsset.id,
          value: Math.round(parseFloat(updateValue)),
          log_note: updateNote || undefined,
        }),
      })
      if (!response.ok) throw new Error('Perubahan ditolak')
      await fetchAssets()
      setUpdateAsset(null)
      setUpdateValue(''); setUpdateNote('')
    } catch {
      setSaveError('Perubahan gagal disimpan. Periksa isian lalu coba lagi.')
    } finally {
      setUpdating(false)
    }
  }

  async function handleShowLogs(asset: Asset) {
    setLogAsset(asset)
    setLogsLoading(true)
    const res = await fetch(`/api/assets/logs?asset_id=${asset.id}`)
    const data = await res.json()
    setLogs(data.logs ?? [])
    setLogsLoading(false)
  }

  const grouped = ASSET_TYPES.reduce<Record<AssetType, Asset[]>>((acc, t) => {
    acc[t] = assets.filter((a) => a.type === t)
    return acc
  }, { bank: [], investment: [], property: [], vehicle: [], other: [] })

  const netWorth = totalAssets - totalDebts

  return (
    <WorkspacePage title="Aset" action={<button type="button" className="finara-button" onClick={() => { setSaveError(''); setShowAddModal(true) }}><Plus size={17} />Tambah aset</button>}>

      <div className="min-w-0">
        <section className="workspace-summary asset-summary" aria-label="Ringkasan aset">
          <div>
            <h2 className="workspace-subtitle">Kekayaan bersih</h2>
            <p className="workspace-hero-value" style={{ color: netWorth < 0 ? 'var(--danger)' : undefined }}>
              {loading || loadError ? '—' : formatIDR(netWorth)}
            </p>
          </div>
          <dl>
            <div><dt>Total aset</dt><dd>{loading || loadError ? '\u2014' : formatIDR(totalAssets)}</dd></div>
            <div><dt>Hutang aktif</dt><dd>{loading || loadError ? '\u2014' : formatIDR(totalDebts)}</dd></div>
          </dl>
        </section>

        {loadError ? <WorkspaceError onRetry={() => { setLoading(true); setLoadError(false); void fetchAssets() }} /> : loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => <SkeletonLoader key={i} variant="card" />)}
          </div>
        ) : assets.length === 0 ? (
          <EmptyState
            title="Belum ada aset"
            description="Catat aset kamu — rekening, investasi, properti, dan lainnya"
            concept="assets"
          />
        ) : (
          <div className="space-y-5">
            {ASSET_TYPES.map((type) => {
              const group = grouped[type]
              if (group.length === 0) return null
              const meta = TYPE_META[type]
              const Icon = meta.icon
              const maintenance = getMaintenanceOptions(type)
              return (
                <div key={type}>
                  <div className="flex items-center gap-2 mb-2">
                    <Icon size={13} style={{ color: meta.accent }} />
                    <p className="text-xs font-semibold uppercase tracking-widest" style={{ color: 'var(--text-muted)' }}>
                      {meta.label}
                    </p>
                  </div>
                  <motion.div variants={containerVariants} initial={false} animate="animate" className="workspace-ledger">
                    {group.map((asset) => (
                      <motion.div
                        key={asset.id}
                        variants={itemVariants}
                        className="min-w-0"
                      >
                        <div className="flex items-stretch">

                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-3 min-w-0">
                              <div
                                className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
                                style={{ background: meta.iconBg }}
                              >
                                <Icon size={15} style={{ color: meta.iconColor }} />
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="text-sm font-semibold truncate" style={{ color: 'var(--text-primary)' }}>
                                  {asset.name}
                                </p>
                                {asset.institution && (
                                  <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                                    {asset.institution}
                                  </p>
                                )}
                                {maintenance && (
                                  <button type="button" className="finara-text-link mt-1"
                                    aria-label={`Biaya perawatan ${asset.name}`}
                                    onClick={() => setMaintenanceAsset(asset)}>
                                    <Wrench size={13} /> Perawatan
                                  </button>
                                )}
                              </div>
                              <div className="text-right max-w-[48%] break-words">
                                <p className="text-base font-semibold">
                                  {formatIDR(asset.value)}
                                </p>
                                <div className="flex items-center justify-end gap-1.5 mt-1">
                                  <motion.button
                                    whileTap={{ scale: 0.9 }}
                                    onClick={() => handleShowLogs(asset)}
                                    aria-label={`Riwayat nilai ${asset.name}`}
                                    className="p-1 rounded-lg"
                                    style={{ background: 'var(--bg-surface)' }}
                                  >
                                    <Clock size={11} style={{ color: 'var(--text-muted)' }} />
                                  </motion.button>
                                  <motion.button
                                    whileTap={{ scale: 0.9 }}
                                    onClick={() => { setUpdateAsset(asset); setUpdateValue(String(asset.value)) }}
                                    className="text-xs px-3 py-2 rounded-lg font-medium"
                                    style={{ background: 'var(--accent-dim)', color: 'var(--accent-light)' }}
                                  >
                                    Update
                                  </motion.button>
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      </motion.div>
                    ))}
                  </motion.div>
                </div>
              )
            })}
          </div>
        )}
      </div>


      {/* Modals */}
      <AnimatePresence>
        {/* Add Asset Modal */}
        {showAddModal && (
          <WorkspaceDialog label="Tambah Aset" error={saveError} onClose={() => { setSaveError(''); setShowAddModal(false) }}>
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-bold" style={{ color: 'var(--text-primary)' }}>Tambah Aset</h3>
            <button type="button" aria-label="Tutup" onClick={() => setShowAddModal(false)} style={{ color: 'var(--text-muted)' }}><X size={18} /></button>
          </div>
          <div className="space-y-3">
            <label className="workspace-label" htmlFor="assets-form-name">Nama aset</label>
            <input id="assets-form-name" type="text" value={formName} onChange={(e) => setFormName(e.target.value)}
              placeholder="Nama aset (misal: BCA Tahapan)"
              className="w-full px-4 py-3 rounded-xl text-sm outline-none"
              style={{ background: 'var(--bg-elevated)', color: 'var(--text-primary)', border: '1px solid var(--border)' }} />
            <label className="workspace-label" htmlFor="assets-form-type">Jenis aset</label>
            <select id="assets-form-type" value={formType} onChange={(e) => setFormType(e.target.value as AssetType)}
              className="w-full px-4 py-3 rounded-xl text-sm outline-none"
              style={{ background: 'var(--bg-elevated)', color: 'var(--text-primary)', border: '1px solid var(--border)' }}>
              {ASSET_TYPES.map(type => (
                <option key={type} value={type}>{TYPE_META[type].label}</option>
              ))}
            </select>
            <label className="workspace-label" htmlFor="assets-form-institution">Institusi (opsional)</label>
            <input id="assets-form-institution" type="text" value={formInstitution} onChange={(e) => setFormInstitution(e.target.value)}
              placeholder="Institusi/platform (opsional)"
              className="w-full px-4 py-3 rounded-xl text-sm outline-none"
              style={{ background: 'var(--bg-elevated)', color: 'var(--text-primary)', border: '1px solid var(--border)' }} />
            <label className="workspace-label" htmlFor="assets-form-value">Nilai (Rp)</label>
            <input id="assets-form-value" inputMode="numeric" type="number" value={formValue} onChange={(e) => setFormValue(e.target.value)}
              placeholder="Nilai (Rp)"
              className="w-full px-4 py-3 rounded-xl text-sm outline-none"
              style={{ background: 'var(--bg-elevated)', color: 'var(--text-primary)', border: '1px solid var(--border)' }} />
            <label className="workspace-label" htmlFor="assets-form-note">Catatan (opsional)</label>
            <input id="assets-form-note" type="text" value={formNote} onChange={(e) => setFormNote(e.target.value)}
              placeholder="Catatan (opsional)"
              className="w-full px-4 py-3 rounded-xl text-sm outline-none"
              style={{ background: 'var(--bg-elevated)', color: 'var(--text-primary)', border: '1px solid var(--border)' }} />
            <motion.button whileTap={{ scale: 0.97 }} onClick={handleCreate}
              disabled={saving || !formName || !formValue}
              className="finara-button">
              {saving ? <Loader2 size={15} className="animate-spin" /> : null}
              Simpan Aset
            </motion.button>
          </div>
        </WorkspaceDialog>
        )}

        {/* Update Value Modal */}
        {updateAsset && (
          <WorkspaceDialog label="Ubah nilai" error={saveError} onClose={() => { setSaveError(''); setUpdateAsset(null) }}>
          <div className="flex items-center justify-between mb-1">
            <h3 className="text-base font-bold" style={{ color: 'var(--text-primary)' }}>Ubah nilai</h3>
            <button type="button" aria-label="Tutup" onClick={() => setUpdateAsset(null)} style={{ color: 'var(--text-muted)' }}><X size={18} /></button>
          </div>
          <p className="text-xs mb-4" style={{ color: 'var(--text-muted)' }}>{updateAsset.name}</p>
          <div className="space-y-3">
            <label className="workspace-label" htmlFor="assets-update-value">Nilai baru (Rp)</label>
            <input id="assets-update-value" inputMode="numeric" type="number" value={updateValue} onChange={(e) => setUpdateValue(e.target.value)}
              placeholder="Nilai baru (Rp)"
              className="w-full px-4 py-3 rounded-xl text-sm outline-none"
              style={{ background: 'var(--bg-elevated)', color: 'var(--text-primary)', border: '1px solid var(--border)' }} />
            <label className="workspace-label" htmlFor="assets-update-note">Alasan perubahan (opsional)</label>
            <input id="assets-update-note" type="text" value={updateNote} onChange={(e) => setUpdateNote(e.target.value)}
              placeholder="Alasan update (opsional)"
              className="w-full px-4 py-3 rounded-xl text-sm outline-none"
              style={{ background: 'var(--bg-elevated)', color: 'var(--text-primary)', border: '1px solid var(--border)' }} />
            <motion.button whileTap={{ scale: 0.97 }} onClick={handleUpdate}
              disabled={updating || !updateValue}
              className="finara-button">
              {updating ? <Loader2 size={15} className="animate-spin" /> : null}
              Simpan Perubahan
            </motion.button>
          </div>
        </WorkspaceDialog>
        )}

        {/* Value Log Bottom Sheet */}
        {logAsset && (
          <WorkspaceDialog label="Histori Nilai" onClose={() => setLogAsset(null)}>
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold" style={{ color: 'var(--text-primary)' }}>Riwayat nilai</h3>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{logAsset.name}</p>
            </div>
            <button type="button" aria-label="Tutup" onClick={() => setLogAsset(null)} style={{ color: 'var(--text-muted)' }}><X size={18} /></button>
          </div>
          {logsLoading ? (
            <div className="space-y-2">
              {[1, 2].map((i) => <SkeletonLoader key={i} variant="card" />)}
            </div>
          ) : logs.length === 0 ? (
            <p className="text-sm text-center py-6" style={{ color: 'var(--text-muted)' }}>
              Belum ada histori perubahan nilai
            </p>
          ) : (
            <div className="space-y-2">
              {logs.map((log) => (
                <div key={log.id} className="p-3 rounded-xl" style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-light)' }}>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-xs font-semibold" style={{ color: 'var(--danger)' }}>
                      {formatIDR(log.old_value)}
                    </span>
                    <ArrowRight size={10} style={{ color: 'var(--text-muted)' }} />
                    <span className="text-xs font-semibold" style={{ color: 'var(--success)' }}>
                      {formatIDR(log.new_value)}
                    </span>
                  </div>
                  {log.note && (
                    <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>{log.note}</p>
                  )}
                  <p className="text-[10px] mt-1" style={{ color: 'var(--text-muted)' }}>
                    {formatDate(log.created_at)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </WorkspaceDialog>
        )}
      </AnimatePresence>
      {maintenanceAsset && (
        <AssetMaintenanceDialog key={maintenanceAsset.id} asset={maintenanceAsset}
          categories={getMaintenanceOptions(maintenanceAsset.type)?.categories ?? []}
          vehicle={maintenanceAsset.type === 'vehicle'}
          onClose={() => setMaintenanceAsset(null)} />
      )}
    </WorkspacePage>
  )
}
