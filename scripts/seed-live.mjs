#!/usr/bin/env node
/**
 * Loads the demo dataset into the live Supabase project THROUGH RLS, using the public
 * anon/publishable key and a signed-in account. No service-role key needed.
 *
 *   npm run seed:live
 *
 * Needs VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY (.env.local) and
 * SEED_EMAIL / SEED_PASSWORD (defaults to TEST_OWNER_* in .env.test.local).
 * The seeding account becomes OWNER of both demo clubs (trigger on clubs insert).
 * Re-running is safe: rows are upserted by id.
 */
import { buildDemoData } from '../src/lib/demo-data.js'
import { client, loadEnv, requireEnv } from './_env.mjs'

const ORDER = [
  'clubs', 'sports', 'coaches', 'teams', 'athletes', 'memberships', 'facilities', 'training_sessions',
  'tournaments', 'tournament_entries', 'tournament_matches',
  'athlete_contacts', 'athlete_notes',
  'attendance', 'bookings', 'performance_records', 'events', 'achievements', 'transactions', 'announcements',
]

loadEnv()
process.env.SEED_EMAIL ||= process.env.TEST_OWNER_EMAIL
process.env.SEED_PASSWORD ||= process.env.TEST_OWNER_PASSWORD
requireEnv('VITE_SUPABASE_URL', 'VITE_SUPABASE_ANON_KEY', 'SEED_EMAIL', 'SEED_PASSWORD')

const sb = await client(process.env.SEED_EMAIL, process.env.SEED_PASSWORD)
const db = buildDemoData()

for (const table of ORDER) {
  const rows = db[table]
  if (table === 'clubs') {
    // Plain insert per club: the owner membership is created by an AFTER INSERT trigger, so the
    // seeder can't pass the clubs SELECT/UPDATE policies until the row exists. Skip existing clubs.
    for (const club of rows) {
      const { error } = await sb.from('clubs').insert(club)
      if (error && error.code !== '23505') {
        console.error(`✗ clubs: ${error.message}`)
        process.exit(1)
      }
    }
    console.log(`✓ ${table.padEnd(20)} ${rows.length}`)
    continue
  }
  for (let i = 0; i < rows.length; i += 250) {
    const { error } = await sb.from(table).upsert(rows.slice(i, i + 250), { onConflict: 'id' })
    if (error) {
      console.error(`✗ ${table}: ${error.message}`)
      if (table === 'clubs') console.error('  (A club with this id may already exist and belong to another owner.)')
      process.exit(1)
    }
  }
  console.log(`✓ ${table.padEnd(20)} ${rows.length}`)
}
console.log(`\nSeeded as ${process.env.SEED_EMAIL}. Dates are relative to now; re-run before a demo to refresh them.`)
