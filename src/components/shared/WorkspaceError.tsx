export default function WorkspaceError({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="workspace-section flex flex-wrap items-center justify-between gap-3">
      <p role="alert" className="text-sm" style={{ color: 'var(--danger)' }}>Data gagal dimuat. Periksa koneksi dan coba lagi.</p>
      <button type="button" onClick={onRetry} className="public-choice">Muat ulang</button>
    </div>
  )
}
