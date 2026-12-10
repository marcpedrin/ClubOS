/**
 * Supabase client — OWNED BY DEVELOPER 1. Modules must NOT import this directly;
 * go through the data provider hooks in src/hooks/ so demo mode keeps working.
 *
 * Only the public ANON key is used in the browser. Access control is enforced by
 * Row Level Security in supabase/migrations — never by the frontend.
 * NEVER put the service-role key in a VITE_ variable or anywhere in src/.
 */
import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY
const forceDemo = String(import.meta.env.VITE_DEMO_MODE).toLowerCase() === 'true'

export const isSupabaseConfigured = Boolean(url && anonKey)

/**
 * Runtime demo switch for a live deployment: open `/?demo=1` to browse sample data with no login,
 * `/?demo=0` to go back. Remembered for the browser tab (sessionStorage). Never needed in local dev.
 */
function runtimeDemo() {
  if (typeof window === 'undefined') return false
  try {
    const flag = new URLSearchParams(window.location.search).get('demo')
    if (flag === '1') window.sessionStorage.setItem('clubos-demo', '1')
    if (flag === '0') window.sessionStorage.removeItem('clubos-demo')
    return window.sessionStorage.getItem('clubos-demo') === '1'
  } catch {
    return false
  }
}

/** True when the app runs on the in-memory demo dataset. */
export const DEMO_MODE = forceDemo || !isSupabaseConfigured || runtimeDemo()
/** True when demo mode was chosen at runtime while a live backend is available (so we can offer a way back). */
export const CAN_GO_LIVE = DEMO_MODE && isSupabaseConfigured && !forceDemo

export const supabase = DEMO_MODE
  ? null
  : createClient(url, anonKey, {
      auth: { persistSession: true, autoRefreshToken: true },
    })
