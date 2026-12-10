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

export function AppProvider({ children }) {
  const [session, setSession] = useState(null)
  const [authReady, setAuthReady] = useState(DEMO_MODE)
  const [memberships, setMemberships] = useState(
    DEMO_MODE ? DEMO_CLUBS.map((club) => ({ club, role: 'admin' })) : [],
  )
  const [clubId, setClubId] = useState(DEMO_MODE ? DEMO_DEFAULT_CLUB_ID : null)
  const [demoRole, setDemoRole] = useState('admin')
  const [membershipError, setMembershipError] = useState(null)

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
    if (DEMO_MODE || !session) return
    let cancelled = false
    supabase
      .from('club_members')
      .select('role, club:clubs(*)')
      .eq('user_id', session.user.id)
      .then(({ data, error }) => {
        if (cancelled) return
        if (error) return setMembershipError(error)
        const rows = (data || []).filter((m) => m.club)
        setMemberships(rows)
        setClubId((current) => current ?? rows[0]?.club.id ?? null)
      })
    return () => {
      cancelled = true
    }
  }, [session])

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
      user,
      clubs: memberships.map((m) => m.club),
      club: active?.club ?? null,
      clubId,
      setClubId,
      role: DEMO_MODE ? demoRole : (active?.role ?? 'member'),
      /** Demo only: preview the UI as another role. No-op in Supabase mode. */
      setDemoRole: DEMO_MODE ? setDemoRole : () => {},
      membershipError,
      signOut,
    }
  }, [authReady, session, memberships, clubId, demoRole, membershipError, signOut])

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

export function useApp() {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useApp must be used inside <AppProvider>')
  return ctx
}
