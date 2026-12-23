import type { ReactNode } from 'react'
import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'

export default function WorkspacePage({
  title, action, back, children,
}: {
  title: string
  action?: ReactNode
  back?: { href: string; label: string }
  children: ReactNode
}) {
  return (
    <div className="workspace-page">
      {back && <Link href={back.href} className="finara-text-link"><ArrowLeft size={16} />{back.label}</Link>}
      <header className="workspace-heading">
        <h1>{title}<span>.</span></h1>
        {action}
      </header>
      <div className="workspace-body">{children}</div>
    </div>
  )
}
