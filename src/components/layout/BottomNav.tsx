'use client'

import { useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { ArrowUpRight, LayoutDashboard, List, MessageCircle, User, X } from 'lucide-react'
import WorkspaceDialog from './WorkspaceDialog'
import { listLinks } from './navigation'

const pages = [
  { href: '/chat', label: 'Chat', icon: MessageCircle },
  { href: '/dashboard', label: 'Ringkasan', icon: LayoutDashboard },
]

export default function BottomNav() {
  const pathname = usePathname()
  const [openedOn, setOpenedOn] = useState<string | null>(null)
  const open = openedOn === pathname
  const inList = listLinks.some(link => link.href === pathname)

  return (
    <>
      {open && (
        <WorkspaceDialog label="Daftar keuangan" placement="bottom" onClose={() => setOpenedOn(null)}>
          <div className="flex items-center justify-between gap-3">
            <h3>Daftar keuangan</h3>
            <button className="icon-button" aria-label="Tutup" type="button" onClick={() => setOpenedOn(null)}><X size={19} /></button>
          </div>
          <ul className="workspace-ledger mobile-list">
            {listLinks.map(({ href, icon: Icon, label }) => (
              <li key={href}>
                <Link href={href} aria-current={pathname === href ? 'page' : undefined} onClick={() => setOpenedOn(null)}>
                  <Icon size={18} aria-hidden="true" /> <span>{label}</span> <ArrowUpRight size={15} aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </WorkspaceDialog>
      )}

      <nav className="app-bottom-nav" aria-label="Navigasi utama">
        <div className="mobile-nav-tabs">
          {pages.map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href} aria-current={pathname === href ? 'page' : undefined}>
              <span className="mobile-nav-icon"><Icon size={22} aria-hidden="true" /></span>
              <span>{label}</span>
            </Link>
          ))}
          <button type="button" onClick={() => setOpenedOn(pathname)} aria-expanded={open} data-active={inList || open}>
            <span className="mobile-nav-icon"><List size={22} aria-hidden="true" /></span>
            <span>Daftar</span>
          </button>
          <Link href="/profile" aria-current={pathname === '/profile' ? 'page' : undefined}>
            <span className="mobile-nav-icon"><User size={22} aria-hidden="true" /></span>
            <span>Profil</span>
          </Link>
        </div>
      </nav>
    </>
  )
}
