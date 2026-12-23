'use client'

import { useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import {
  ChevronDown, Coffee, LayoutDashboard, List, LogOut, MessageCircle, Moon,
  PanelLeftClose, PanelLeftOpen, Sun, User,
} from 'lucide-react'
import MascotOrb from '@/components/landing/MascotOrb'
import { listLinks } from './navigation'
import { useSideNav } from '@/lib/sidenavContext'
import { useTheme } from '@/lib/theme'
import { createClient } from '@/lib/supabase/client'

const mainLinks = [
  { href: '/chat', label: 'Chat', icon: MessageCircle },
  { href: '/dashboard', label: 'Ringkasan', icon: LayoutDashboard },
]
const otherLinks = [
  { href: '/profile', label: 'Profil', icon: User },
  { href: '/support', label: 'Dukung Dev', icon: Coffee },
]

export default function SideNav() {
  const pathname = usePathname()
  const router = useRouter()
  const { theme, toggle } = useTheme()
  const { collapsed, toggle: toggleCollapsed } = useSideNav()
  const inList = listLinks.some(link => pathname === link.href)
  const [listOpen, setListOpen] = useState(inList)

  async function handleLogout() {
    const supabase = createClient()
    await supabase.auth.signOut()
    router.push('/login')
  }

  function renderLink({ href, label, icon: Icon }: (typeof mainLinks)[number]) {
    return (
      <Link className="side-nav-item" key={href} href={href} title={collapsed ? label : undefined} aria-label={label}
        aria-current={pathname === href ? 'page' : undefined}>
        <Icon size={18} aria-hidden="true" />
        {!collapsed && <span>{label}</span>}
      </Link>
    )
  }

  const toggleLabel = collapsed ? 'Bentangkan navigasi' : 'Ciutkan navigasi'
  const themeLabel = theme === 'dark' ? 'Mode terang' : 'Mode gelap'
  return (
    <aside className="side-nav" data-collapsed={collapsed}>
      <div className="side-nav-brand">
        {!collapsed && <Link href="/chat" className="finara-wordmark" aria-label="Finara, obrolan"><MascotOrb state="idle" size={30} />finara<span>.</span></Link>}
        <button className="icon-button" type="button" onClick={toggleCollapsed} aria-label={toggleLabel} title={toggleLabel}>
          {collapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
        </button>
      </div>

      <nav aria-label="Navigasi aplikasi">
        {mainLinks.map(renderLink)}
        {collapsed ? listLinks.map(renderLink) : (
          <>
            <button className="side-nav-item" type="button" onClick={() => setListOpen(!listOpen)} aria-expanded={listOpen} data-active={inList}>
              <List size={18} aria-hidden="true" />
              <span>Daftar</span>
              <ChevronDown size={15} className={listOpen ? 'rotate-180' : undefined} aria-hidden="true" />
            </button>
            {listOpen && <div className="side-nav-sub">{listLinks.map(renderLink)}</div>}
          </>
        )}
        {otherLinks.map(renderLink)}
      </nav>

      <div className="side-nav-footer">
        <button type="button" className="side-nav-item" onClick={toggle} aria-label={themeLabel} title={collapsed ? themeLabel : undefined}>
          {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
          {!collapsed && <span>{themeLabel}</span>}
        </button>
        <button type="button" className="side-nav-item side-nav-logout" onClick={handleLogout} aria-label="Keluar" title={collapsed ? 'Keluar' : undefined}>
          <LogOut size={18} />
          {!collapsed && <span>Keluar</span>}
        </button>
      </div>
    </aside>
  )
}
