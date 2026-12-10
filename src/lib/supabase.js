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
 * True when the app runs on the in-memory sample dataset. Only for local development without credentials
 * (or VITE_DEMO_MODE=true). A production build never falls back to it: see AuthGate.
 */
export const DEMO_MODE = forceDemo || !isSupabaseConfigured
/** A production build without Supabase credentials is a misconfiguration, not a demo. */
export const MISCONFIGURED = Boolean(import.meta.env.PROD) && !isSupabaseConfigured && !forceDemo

export const supabase = DEMO_MODE
  ? null
  : createClient(url, anonKey, {
      auth: { persistSession: true, autoRefreshToken: true },
    })
