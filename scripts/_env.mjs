/** Tiny .env loader for Node scripts (no dependency). Real env vars win over file values. */
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { createClient } from '@supabase/supabase-js'

const root = fileURLToPath(new URL('..', import.meta.url))

export function loadEnv(files = ['.env', '.env.local', '.env.test.local']) {
  for (const file of files) {
    const path = root + file
    if (!existsSync(path)) continue
    for (const line of readFileSync(path, 'utf8').split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
      if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2]
    }
  }
  return process.env
}

export function requireEnv(...keys) {
  const missing = keys.filter((k) => !process.env[k])
  if (missing.length) {
    console.error(`Missing ${missing.join(', ')}. Set them in .env.local / .env.test.local (see DEVELOPMENT.md §8).`)
    process.exit(1)
  }
}

/** A fresh anon-key client (no session persistence), optionally signed in. */
export async function client(email, password) {
  const sb = createClient(process.env.VITE_SUPABASE_URL, process.env.VITE_SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  if (email) {
    const { error } = await sb.auth.signInWithPassword({ email, password })
    if (error) throw new Error(`Sign-in failed for ${email}: ${error.message}`)
  }
  return sb
}
