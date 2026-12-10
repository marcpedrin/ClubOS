/**
 * App-wide context: current user, club, role and demo flag. OWNED BY DEVELOPER 1.
 * Read it with `useApp()` from '@/hooks'.
 *
 * SECURITY: `role` is a UX hint only (show/hide buttons). Real authorization is enforced by
 * Supabase Row Level Security. The demo role switcher does not exist in Supabase mode.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { DEMO_MODE, supabase } from '@/lib/supabase'
import { buildDemoData, DEMO_DEFAULT_CLUB_ID, DEMO_USER } from '@/lib/demo-data'

const AppContext = createContext(null)
const DEMO_CLUBS = buildDemoData().clubs
const THEME_STORAGE_KEY = 'clubos-theme'

function readStoredTheme() {
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY)
    return saved === 'light' || saved === 'night' ? saved : 'night'
  } catch {
    return 'night'
  }
}

export function AppProvider({ children }) {
  const [session, setSession] = useState(null)
  const [authReady, setAuthReady] = useState(DEMO_MODE)
  const [memberships, setMemberships] = useState(
    DEMO_MODE ? DEMO_CLUBS.map((club) => ({ club, role: 'admin' })) : [],
  )
  const [clubId, setClubId] = useState(DEMO_MODE ? DEMO_DEFAULT_CLUB_ID : null)
  const [demoRole, setDemoRole] = useState('admin')
  const [theme, setThemeState] = useState(readStoredTheme)
  const [membershipError, setMembershipError] = useState(null)
  // Supabase mode: true once the signed-in user's club memberships have been fetched.
  const [membershipsLoaded, setMembershipsLoaded] = useState(DEMO_MODE)

  // Supabase auth session
  useEffect(() => {
    if (DEMO_MODE) return
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setAuthReady(true)
    })
    const { data: sub } = supabase.auth.onAuthStateChange((_event, next) => setSession(next))
    return () => sub.subscription.unsubscribe()
  }, [])

  // Clubs the signed-in user belongs to (RLS returns only their own memberships)
  useEffect(() => {
    if (DEMO_MODE) return
    if (!session) {
      setMemberships([])
      setClubId(null)
      setMembershipsLoaded(false)
      return
    }
    let cancelled = false
    setMembershipsLoaded(false)
    supabase
      .from('club_members')
      .select('role, club:clubs(*)')
      .eq('user_id', session.user.id)
      .then(({ data, error }) => {
        if (cancelled) return
        setMembershipsLoaded(true)
        if (error) return setMembershipError(error)
        setMembershipError(null)
        const rows = (data || []).filter((m) => m.club)
        setMemberships(rows)
        setClubId((current) => (rows.some((m) => m.club.id === current) ? current : (rows[0]?.club.id ?? null)))
      })
    return () => {
      cancelled = true
    }
  }, [session?.user?.id])

  const setTheme = useCallback((next) => {
    setThemeState(next === 'light' ? 'light' : 'night')
  }, [])

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => (prev === 'light' ? 'night' : 'light'))
  }, [])

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.dataset.theme = theme
      document.documentElement.style.colorScheme = theme === 'light' ? 'light' : 'dark'
    }
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme)
    } catch {
      // Ignore storage errors (private browsing / restricted context)
    }
  }, [theme])

  const signOut = useCallback(async () => {
    if (!DEMO_MODE) await supabase.auth.signOut()
  }, [])

  const value = useMemo(() => {
    const active = memberships.find((m) => m.club.id === clubId)
    const user = DEMO_MODE
      ? DEMO_USER
      : session && {
          id: session.user.id,
          email: session.user.email,
          full_name: session.user.user_metadata?.full_name || session.user.email,
        }
    return {
      demoMode: DEMO_MODE,
      authReady,
      membershipsLoaded,
      user,
      clubs: memberships.map((m) => m.club),
      club: active?.club ?? null,
      clubId,
      setClubId,
      role: DEMO_MODE ? demoRole : (active?.role ?? 'member'),
      /** Demo only: preview the UI as another role. No-op in Supabase mode. */
      setDemoRole: DEMO_MODE ? setDemoRole : () => {},
      theme,
      setTheme,
      toggleTheme,
      membershipError,
      signOut,
    }
  }, [authReady, membershipsLoaded, session, memberships, clubId, demoRole, theme, setTheme, toggleTheme, membershipError, signOut])

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

export function useApp() {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useApp must be used inside <AppProvider>')
  return ctx
}
