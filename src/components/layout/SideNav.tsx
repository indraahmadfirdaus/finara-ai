'use client'

import { useState } from 'react'
import MascotOrb from '@/components/landing/MascotOrb'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { motion, AnimatePresence } from 'framer-motion'
import {
  MessageCircle, LayoutDashboard, List, Target, User, LogOut,
  Sun, Moon, HandCoins, ChevronDown, PieChart, Coffee, PanelLeftClose, PanelLeftOpen, Landmark, CalendarDays,
} from 'lucide-react'
import { useTheme } from '@/lib/theme'
import { createClient } from '@/lib/supabase/client'
import { useSideNav } from '@/lib/sidenavContext'

const LIST_SUBS = [
  { href: '/transactions', icon: List, label: 'Transaksi' },
  { href: '/budgets', icon: PieChart, label: 'Anggaran' },
  { href: '/goals', icon: Target, label: 'Goals' },
  { href: '/debts', icon: HandCoins, label: 'Hutang' },
  { href: '/assets', icon: Landmark, label: 'Aset' },
  { href: '/calendar', icon: CalendarDays, label: 'Kalender' },
]

const TOP_TABS = [
  { href: '/chat', icon: MessageCircle, label: 'Chat' },
  { href: '/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
]

const BOTTOM_TABS = [
  { href: '/profile', icon: User, label: 'Profil' },
  { href: '/support', icon: Coffee, label: 'Dukung Dev' },
]

export default function SideNav() {
  const pathname = usePathname()
  const router = useRouter()
  const { theme, toggle } = useTheme()
  const [listOpen, setListOpen] = useState(LIST_SUBS.some((s) => pathname === s.href))
  const { collapsed, toggle: toggleCollapsed } = useSideNav()

  const isListActive = LIST_SUBS.some((s) => pathname === s.href)

  async function handleLogout() {
    const supabase = createClient()
    await supabase.auth.signOut()
    router.push('/login')
  }

  function NavItem({ href, icon: Icon, label }: { href: string; icon: typeof MessageCircle; label: string }) {
    const isActive = pathname === href
    return (
      <Link
        href={href}
        title={collapsed ? label : undefined}
        className="flex items-center gap-3 px-3 py-2.5 rounded-md relative transition-colors group"
        style={{ color: isActive ? 'var(--accent-light)' : 'var(--text-secondary)' }}
      >
        {isActive && (
          <motion.div
            layoutId="side-pill"
            className="absolute inset-0 rounded-md"
            style={{ background: 'var(--accent-dim)' }}
            transition={{ type: 'spring', stiffness: 400, damping: 30 }}
          />
        )}
        <Icon
          size={18}
          strokeWidth={isActive ? 2.5 : 1.8}
          style={{ color: isActive ? 'var(--accent-light)' : 'var(--text-muted)', flexShrink: 0, position: 'relative' }}
        />
        <AnimatePresence initial={false}>
          {!collapsed && (
            <motion.span
              initial={{ opacity: 0, width: 0 }}
              animate={{ opacity: 1, width: 'auto' }}
              exit={{ opacity: 0, width: 0 }}
              transition={{ duration: 0.18, ease: 'easeInOut' }}
              className="text-sm font-medium relative overflow-hidden whitespace-nowrap"
              style={{ color: isActive ? 'var(--accent-light)' : 'var(--text-secondary)' }}
            >
              {label}
            </motion.span>
          )}
        </AnimatePresence>
      </Link>
    )
  }

  return (
    <aside
      className="hidden lg:flex flex-col flex-shrink-0 sticky top-0 h-dvh overflow-hidden"
      style={{ width: collapsed ? 64 : 218, background: 'var(--bg-surface)', borderRight: '1px solid var(--border)' }}
    >
      {/* Logo + toggle */}
      <div
        className="flex items-center px-3 py-5 flex-shrink-0"
        style={{ borderBottom: '1px solid var(--border-light)', minHeight: 72 }}
      >
        {!collapsed && (
          <Link href="/chat" className="flex items-center gap-2 flex-1 pl-1" aria-label="Finara, obrolan">
            <MascotOrb state="idle" size={32} />
            <span className="finara-wordmark">finara<span>.</span></span>
          </Link>
        )}

        <motion.button
          onClick={toggleCollapsed}
          whileTap={{ scale: 0.9 }}
          className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 transition-colors"
          style={{ color: 'var(--text-muted)' }}
          onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--bg-elevated)')}
          onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
          aria-label={collapsed ? 'Bentangkan navigasi' : 'Ciutkan navigasi'}
          title={collapsed ? 'Bentangkan navigasi' : 'Ciutkan navigasi'}
        >
          {collapsed
            ? <PanelLeftOpen size={16} strokeWidth={1.8} />
            : <PanelLeftClose size={16} strokeWidth={1.8} />
          }
        </motion.button>
      </div>

      {/* Nav items */}
      <nav aria-label="Navigasi aplikasi" className="flex-1 px-2 py-4 space-y-0.5 overflow-y-auto overflow-x-hidden">
        {TOP_TABS.map((tab) => (
          <NavItem key={tab.href} {...tab} />
        ))}

        {/* Daftar group — hidden when collapsed, show individual icons */}
        {collapsed ? (
          <div className="flex flex-col gap-0.5">
            {LIST_SUBS.map((sub) => {
              const isActive = pathname === sub.href
              return (
                <Link
                  key={sub.href}
                  href={sub.href}
                  title={sub.label}
                  className="flex items-center justify-center px-3 py-2.5 rounded-md relative"
                  style={{ color: isActive ? 'var(--accent-light)' : 'var(--text-secondary)' }}
                >
                  {isActive && (
                    <motion.div
                      layoutId="side-pill"
                      className="absolute inset-0 rounded-md"
                      style={{ background: 'var(--accent-dim)' }}
                      transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                    />
                  )}
                  <sub.icon
                    size={18}
                    strokeWidth={isActive ? 2.5 : 1.8}
                    style={{ color: isActive ? 'var(--accent-light)' : 'var(--text-muted)', position: 'relative' }}
                  />
                </Link>
              )
            })}
          </div>
        ) : (
          <div>
            <button
              onClick={() => setListOpen((v) => !v)}
              className="w-full flex items-center gap-3 px-3 py-2.5 rounded-md transition-colors"
              style={{
                background: isListActive ? 'var(--accent-dim)' : 'transparent',
                color: isListActive ? 'var(--accent-light)' : 'var(--text-secondary)',
              }}
              onMouseEnter={(e) => { if (!isListActive) e.currentTarget.style.background = 'var(--bg-elevated)' }}
              onMouseLeave={(e) => { if (!isListActive) e.currentTarget.style.background = isListActive ? 'var(--accent-dim)' : 'transparent' }}
            >
              <List
                size={18}
                strokeWidth={isListActive ? 2.5 : 1.8}
                style={{ color: isListActive ? 'var(--accent-light)' : 'var(--text-muted)', flexShrink: 0 }}
              />
              <span className="text-sm font-medium flex-1 text-left" style={{ color: isListActive ? 'var(--accent-light)' : 'var(--text-secondary)' }}>
                Daftar
              </span>
              <motion.div
                animate={{ rotate: listOpen ? 180 : 0 }}
                transition={{ type: 'spring', stiffness: 400, damping: 28 }}
              >
                <ChevronDown size={14} style={{ color: 'var(--text-muted)' }} />
              </motion.div>
            </button>

            <AnimatePresence initial={false}>
              {listOpen && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ type: 'spring', stiffness: 400, damping: 34, opacity: { duration: 0.15 } }}
                  className="overflow-hidden"
                >
                  <div className="pl-4 pt-1 pb-1 flex flex-col gap-0.5">
                    {LIST_SUBS.map((sub, i) => {
                      const isActive = pathname === sub.href
                      return (
                        <motion.div
                          key={sub.href}
                          initial={{ opacity: 0, x: -6 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: i * 0.04, type: 'spring', stiffness: 400, damping: 28 }}
                        >
                          <Link
                            href={sub.href}
                            className="flex items-center gap-3 px-3 py-2 rounded-md relative"
                            style={{ color: isActive ? 'var(--accent-light)' : 'var(--text-secondary)', transition: 'background 0.15s ease' }}
                            onMouseEnter={(e) => { if (!isActive) (e.currentTarget as HTMLElement).style.background = 'var(--bg-elevated)' }}
                            onMouseLeave={(e) => { if (!isActive) (e.currentTarget as HTMLElement).style.background = 'transparent' }}
                          >
                            {isActive && (
                              <motion.div
                                layoutId="side-pill"
                                className="absolute inset-0 rounded-md"
                                style={{ background: 'var(--accent-dim)' }}
                                transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                              />
                            )}
                            <sub.icon
                              size={16}
                              strokeWidth={isActive ? 2.5 : 1.8}
                              style={{ color: isActive ? 'var(--accent-light)' : 'var(--text-muted)', flexShrink: 0, position: 'relative' }}
                            />
                            <span className="text-sm font-medium relative" style={{ color: isActive ? 'var(--accent-light)' : 'var(--text-secondary)' }}>
                              {sub.label}
                            </span>
                          </Link>
                        </motion.div>
                      )
                    })}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}

        {BOTTOM_TABS.map((tab) => (
          <NavItem key={tab.href} {...tab} />
        ))}
      </nav>

      {/* Bottom actions */}
      <div className="px-2 py-4 space-y-0.5 flex-shrink-0" style={{ borderTop: '1px solid var(--border-light)' }}>
        <button
          onClick={toggle}
          title={collapsed ? (theme === 'dark' ? 'Light mode' : 'Dark mode') : undefined}
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-md transition-colors"
          style={{ color: 'var(--text-secondary)', justifyContent: collapsed ? 'center' : undefined }}
          onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--bg-elevated)')}
          onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
        >
          {theme === 'dark'
            ? <Sun size={18} strokeWidth={1.8} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
            : <Moon size={18} strokeWidth={1.8} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
          }
          <AnimatePresence initial={false}>
            {!collapsed && (
              <motion.span
                initial={{ opacity: 0, width: 0 }}
                animate={{ opacity: 1, width: 'auto' }}
                exit={{ opacity: 0, width: 0 }}
                transition={{ duration: 0.15 }}
                className="text-sm font-medium overflow-hidden whitespace-nowrap"
              >
                {theme === 'dark' ? 'Mode Terang' : 'Mode Gelap'}
              </motion.span>
            )}
          </AnimatePresence>
        </button>

        <button
          onClick={handleLogout}
          title={collapsed ? 'Keluar' : undefined}
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-md transition-colors"
          style={{ justifyContent: collapsed ? 'center' : undefined }}
          onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(239,68,68,0.08)')}
          onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
        >
          <LogOut size={18} strokeWidth={1.8} style={{ color: 'var(--danger)', flexShrink: 0 }} />
          <AnimatePresence initial={false}>
            {!collapsed && (
              <motion.span
                initial={{ opacity: 0, width: 0 }}
                animate={{ opacity: 1, width: 'auto' }}
                exit={{ opacity: 0, width: 0 }}
                transition={{ duration: 0.15 }}
                className="text-sm font-medium overflow-hidden whitespace-nowrap"
                style={{ color: 'var(--danger)' }}
              >
                Keluar
              </motion.span>
            )}
          </AnimatePresence>
        </button>
      </div>
    </aside>
  )
}
