/**
 * App root — OWNED BY DEVELOPER 1.
 *
 *  BrowserRouter
 *   └ AppProvider        user, club, role, demoMode   (useApp)
 *      └ DataProvider    demo or Supabase adapter     (useCollection / useDataActions)
 *         └ AuthGate     sign-in screen in Supabase mode only
 *            └ AppShell  Sidebar + Topbar + MainContent
 *               └ AppRoutes -> lazy module per NAV_ITEMS entry
 */
import { BrowserRouter, useLocation } from 'react-router-dom'
import { AppProvider } from './AppProvider'
import { AuthGate } from './AuthGate'
import { AppRoutes } from './routes'
import { findNavItem } from './navigation'
import { DataProvider } from '@/lib/data-provider'
import { AppShell } from '@/components/layout'

function Shell() {
  const { pathname } = useLocation()
  const item = findNavItem(pathname)
  return (
    <AppShell title={item?.label ?? 'Overview'}>
      <AppRoutes />
    </AppShell>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <AppProvider>
        <DataProvider>
          <AuthGate>
            <Shell />
          </AuthGate>
        </DataProvider>
      </AppProvider>
    </BrowserRouter>
  )
}
