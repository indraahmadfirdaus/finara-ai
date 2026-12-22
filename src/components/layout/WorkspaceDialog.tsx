'use client'

import { useEffect, useRef, type ReactNode } from 'react'

export default function WorkspaceDialog({
  label, onClose, children, placement = 'center', error,
}: {
  label: string
  onClose: () => void
  children: ReactNode
  placement?: 'center' | 'bottom'
  error?: string
}) {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = ref.current
    const trigger = document.activeElement
    if (!dialog) return
    dialog.showModal()
    return () => {
      dialog.close()
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus({ preventScroll: true })
    }
  }, [])

  return (
    <dialog
      ref={ref}
      className="workspace-dialog"
      data-placement={placement}
      aria-label={label}
      onCancel={event => { event.preventDefault(); onClose() }}
      onClick={event => { if (event.target === event.currentTarget) onClose() }}
    >
      <div className="workspace-dialog-content">
        {children}
        {error && <p className="workspace-feedback" role="alert">{error}</p>}
      </div>
    </dialog>
  )
}
