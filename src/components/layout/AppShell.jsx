import { useState } from 'react'
import { Sidebar } from './Sidebar'
import { Topbar } from './Topbar'
import { MainContent } from './MainContent'

/**
 * Sidebar + Topbar + padded main area. Rendered once by App.jsx around the router outlet.
 * Modules render ONLY their page content; they never render the shell.
 */
export function AppShell({ title, children }) {
  const [menuOpen, setMenuOpen] = useState(false)
  return (
    <div className="min-h-screen bg-canvas">
      <Sidebar open={menuOpen} onClose={() => setMenuOpen(false)} />
      <div className="lg:pl-[var(--spacing-sidebar)]">
        <Topbar title={title} onOpenMenu={() => setMenuOpen(true)} />
        <MainContent>{children}</MainContent>
      </div>
    </div>
  )
}
