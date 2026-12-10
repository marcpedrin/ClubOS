#!/usr/bin/env node
/**
 * Live Row Level Security tests against the Supabase project, using real sign-ins and the
 * public anon/publishable key, exactly like the browser.  Run: npm run test:rls
 *
 * Needs .env.local (VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY) and .env.test.local with
 * TEST_OWNER_*, TEST_COACH_*, TEST_ATHLETE_*, TEST_RIVERSIDE_ADMIN_* (email + password).
 * Requires `npm run seed:live` first (owner account owns both demo clubs).
 *
 * Setup (as owner) makes: coach -> Northfield coach, athlete -> Northfield athlete
 * (linked to an athlete row via profile_id), riverside admin -> Riverside admin only.
 */
import { buildDemoData, demoId } from '../src/lib/demo-data.js'
import { client, loadEnv, requireEnv } from './_env.mjs'

loadEnv()
const ROLES = ['OWNER', 'COACH', 'ATHLETE', 'RIVERSIDE_ADMIN', 'MEMBER']
requireEnv('VITE_SUPABASE_URL', 'VITE_SUPABASE_ANON_KEY', ...ROLES.flatMap((r) => [`TEST_${r}_EMAIL`, `TEST_${r}_PASSWORD`]))

const NORTHFIELD = demoId('clubs', 1)
const RIVERSIDE = demoId('clubs', 2)
const demo = buildDemoData()
const count = (table, club) => demo[table].filter((r) => r.club_id === club).length
const LINKED_ATHLETE = demo.athletes.find((a) => a.club_id === NORTHFIELD)

const sign = (role) => client(process.env[`TEST_${role}_EMAIL`], process.env[`TEST_${role}_PASSWORD`])
const uid = async (sb) => (await sb.auth.getUser()).data.user.id

let passed = 0
let failed = 0
function check(name, ok, detail = '') {
  if (ok) passed++
  else failed++
  console.log(`${ok ? '  ✓' : '  ✗'} ${name}${ok || !detail ? '' : `  (${detail})`}`)
}
async function rows(sb, table, filter = (q) => q) {
  const { data, error } = await filter(sb.from(table).select('*'))
  if (error) throw new Error(`${table}: ${error.message}`)
  return data
}
/** A write is "blocked" when it errors (RLS violation) or affects zero rows. */
async function blocked(promise) {
  const { data, error } = await promise
  return Boolean(error) || (Array.isArray(data) && data.length === 0)
}

// ---------------------------------------------------------------- setup
const owner = await sign('OWNER')
const ids = {}
for (const r of ROLES) ids[r] = await uid(await sign(r))
const memberships = [
  { club_id: NORTHFIELD, user_id: ids.COACH, role: 'coach' },
  { club_id: NORTHFIELD, user_id: ids.ATHLETE, role: 'athlete' },
  { club_id: RIVERSIDE, user_id: ids.RIVERSIDE_ADMIN, role: 'admin' },
]
{
  const { error } = await owner.from('club_members').upsert(memberships, { onConflict: 'club_id,user_id' })
  if (error) throw new Error(`setup club_members: ${error.message}`)
  const link = await owner.from('athletes').update({ profile_id: ids.ATHLETE }).eq('id', LINKED_ATHLETE.id)
  if (link.error) throw new Error(`setup athlete link: ${link.error.message}`)
}

const anon = await client()
const coach = await sign('COACH')
const athlete = await sign('ATHLETE')
const rivAdmin = await sign('RIVERSIDE_ADMIN')

// ---------------------------------------------------------------- tests
console.log('\nAnonymous (not signed in)')
check('sees no clubs', (await rows(anon, 'clubs')).length === 0)
check('sees no athletes', (await rows(anon, 'athletes')).length === 0)
check('cannot insert an announcement', await blocked(anon.from('announcements').insert({ club_id: NORTHFIELD, title: 'x', body: 'x' }).select()))

console.log('\nOwner (both clubs)')
check('sees both clubs', (await rows(owner, 'clubs')).length === 2)
check('reads all transactions', (await rows(owner, 'transactions')).length === demo.transactions.length)

console.log('\nCoach (Northfield only)')
const coachClubs = await rows(coach, 'clubs')
check('sees exactly 1 club (Northfield)', coachClubs.length === 1 && coachClubs[0].id === NORTHFIELD)
check(`reads Northfield athletes (${count('athletes', NORTHFIELD)})`, (await rows(coach, 'athletes')).length === count('athletes', NORTHFIELD))
check('reads 0 Riverside athletes', (await rows(coach, 'athletes', (q) => q.eq('club_id', RIVERSIDE))).length === 0)
check('reads 0 transactions (finance is admin-only)', (await rows(coach, 'transactions')).length === 0)
check('reads 0 memberships', (await rows(coach, 'memberships')).length === 0)
{
  const session = {
    club_id: NORTHFIELD, title: 'RLS test session', sport: 'football',
    start_time: new Date(Date.now() + 864e5).toISOString(), end_time: new Date(Date.now() + 864e5 + 36e5).toISOString(),
  }
  const ins = await coach.from('training_sessions').insert(session).select()
  check('can create a Northfield training session', !ins.error && ins.data?.length === 1, ins.error?.message)
  if (ins.data?.[0]) {
    const del = await coach.from('training_sessions').delete().eq('id', ins.data[0].id).select()
    check('can delete that session', !del.error && del.data?.length === 1, del.error?.message)
  }
  check('cannot create a session in Riverside', await blocked(coach.from('training_sessions').insert({ ...session, club_id: RIVERSIDE }).select()))
}
check('cannot add a coach (admin-only table)', await blocked(coach.from('coaches').insert({ club_id: NORTHFIELD, full_name: 'X', sport: 'football' }).select()))
check('cannot promote self to admin', await blocked(coach.from('club_members').update({ role: 'admin' }).eq('user_id', ids.COACH).select()))
check('cannot add self to Riverside', await blocked(coach.from('club_members').insert({ club_id: RIVERSIDE, user_id: ids.COACH, role: 'admin' }).select()))
check('cannot edit the club record', await blocked(coach.from('clubs').update({ city: 'Hacked' }).eq('id', NORTHFIELD).select()))

console.log('\nAthlete (Northfield, linked to an athlete record)')
check('reads training sessions', (await rows(athlete, 'training_sessions')).length === count('training_sessions', NORTHFIELD))
const ownTx = await rows(athlete, 'transactions')
check('reads only own transactions', ownTx.length > 0 && ownTx.every((t) => t.athlete_id === LINKED_ATHLETE.id), `${ownTx.length} rows`)
const ownMs = await rows(athlete, 'memberships')
check('reads only own membership', ownMs.length === 1 && ownMs[0].athlete_id === LINKED_ATHLETE.id, `${ownMs.length} rows`)
check('cannot post an announcement', await blocked(athlete.from('announcements').insert({ club_id: NORTHFIELD, title: 'x', body: 'x' }).select()))
check('cannot record attendance', await blocked(athlete.from('attendance').insert({ club_id: NORTHFIELD, session_id: demo.training_sessions[0].id, athlete_id: LINKED_ATHLETE.id, status: 'present' }).select()))
check('cannot change own membership status', await blocked(athlete.from('athletes').update({ membership_status: 'active', skill_level: 'elite' }).eq('id', LINKED_ATHLETE.id).select()))

console.log('\nRiverside admin (Riverside only)')
check(`reads Riverside athletes only (${count('athletes', RIVERSIDE)})`, (await rows(rivAdmin, 'athletes')).length === count('athletes', RIVERSIDE))
check('reads 0 Northfield training sessions', (await rows(rivAdmin, 'training_sessions', (q) => q.eq('club_id', NORTHFIELD))).length === 0)
check(`reads Riverside transactions only (${count('transactions', RIVERSIDE)})`, (await rows(rivAdmin, 'transactions')).length === count('transactions', RIVERSIDE))
check('cannot update a Northfield athlete', await blocked(rivAdmin.from('athletes').update({ full_name: 'Hacked' }).eq('id', LINKED_ATHLETE.id).select()))
check('cannot insert into Northfield', await blocked(rivAdmin.from('announcements').insert({ club_id: NORTHFIELD, title: 'x', body: 'x' }).select()))
{
  const rivAthlete = demo.athletes.find((a) => a.club_id === RIVERSIDE)
  check('cannot move a Riverside row into Northfield', await blocked(rivAdmin.from('athletes').update({ club_id: NORTHFIELD }).eq('id', rivAthlete.id).select()))
}
check("cannot see Northfield members' profiles", (await rows(rivAdmin, 'profiles', (q) => q.eq('id', ids.COACH))).length === 0)
check('can see own profile', (await rows(rivAdmin, 'profiles', (q) => q.eq('id', ids.RIVERSIDE_ADMIN))).length === 1)

console.log('\nTournaments (new tables)')
{
  const northfieldTournaments = demo.tournaments.filter((t) => t.club_id === NORTHFIELD).length
  const riversideTournaments = demo.tournaments.filter((t) => t.club_id === RIVERSIDE).length
  check(`coach reads Northfield tournaments (${northfieldTournaments})`, (await rows(coach, 'tournaments')).length === northfieldTournaments)
  check('athlete reads tournaments', (await rows(athlete, 'tournaments')).length === northfieldTournaments)
  check('anonymous reads no tournaments', (await rows(anon, 'tournaments')).length === 0)
  check(`riverside admin reads only Riverside tournaments (${riversideTournaments})`, (await rows(rivAdmin, 'tournaments')).length === riversideTournaments)
  check('riverside admin reads 0 Northfield tournament entries', (await rows(rivAdmin, 'tournament_entries', (q) => q.eq('club_id', NORTHFIELD))).length === 0)
  const draft = { club_id: NORTHFIELD, name: 'RLS test cup', sport: 'football', start_date: '2027-01-01' }
  const made = await coach.from('tournaments').insert(draft).select()
  check('coach can create a tournament', !made.error && made.data?.length === 1, made.error?.message)
  if (made.data?.[0]) {
    const id = made.data[0].id
    const entry = await coach.from('tournament_entries').insert({ club_id: NORTHFIELD, tournament_id: id, name: 'Test FC', seed: 1 }).select()
    check('coach can register a team', !entry.error && entry.data?.length === 1, entry.error?.message)
    check('athlete cannot edit that tournament', await blocked(athlete.from('tournaments').update({ name: 'Hacked' }).eq('id', id).select()))
    check('riverside admin cannot edit it', await blocked(rivAdmin.from('tournaments').update({ name: 'Hacked' }).eq('id', id).select()))
    const del = await coach.from('tournaments').delete().eq('id', id).select()
    check('coach can delete it (entries cascade)', !del.error && del.data?.length === 1, del.error?.message)
  }
  check('athlete cannot create a tournament', await blocked(athlete.from('tournaments').insert(draft).select()))
  check('riverside admin cannot create one in Northfield', await blocked(rivAdmin.from('tournaments').insert(draft).select()))
  check('coach cannot write tournament matches into Riverside', await blocked(coach.from('tournament_matches').insert({ club_id: RIVERSIDE, tournament_id: demo.tournaments.find((t) => t.club_id === RIVERSIDE).id, round: 1, position: 0 }).select()))
}

console.log('\nAthlete contacts and coach notes (private)')
{
  const nContacts = demo.athlete_contacts.filter((c) => c.club_id === NORTHFIELD).length
  const nNotes = demo.athlete_notes.filter((n) => n.club_id === NORTHFIELD).length
  check(`coach reads all contact details (${nContacts})`, (await rows(coach, 'athlete_contacts')).length === nContacts)
  check(`coach reads all coach notes (${nNotes})`, (await rows(coach, 'athlete_notes')).length === nNotes)
  const ownContacts = await rows(athlete, 'athlete_contacts')
  check('athlete reads only their own contact row', ownContacts.length === 1 && ownContacts[0].athlete_id === LINKED_ATHLETE.id, `${ownContacts.length} rows`)
  const member = await sign('MEMBER')
  check('member reads no contact details', (await rows(member, 'athlete_contacts')).length === 0)
  check('member reads no coach notes', (await rows(member, 'athlete_notes')).length === 0)
  check('anonymous reads no contact details', (await rows(anon, 'athlete_contacts')).length === 0)
  check('riverside admin reads only Riverside contacts', (await rows(rivAdmin, 'athlete_contacts')).every((c) => c.club_id === RIVERSIDE))
  check('athlete cannot add a contact row', await blocked(athlete.from('athlete_contacts').insert({ club_id: NORTHFIELD, athlete_id: demo.athletes[1].id, phone: 'x' }).select()))
  check('athlete cannot write a coach note', await blocked(athlete.from('athlete_notes').insert({ club_id: NORTHFIELD, athlete_id: LINKED_ATHLETE.id, body: 'x' }).select()))
  const note = await coach.from('athlete_notes').insert({ club_id: NORTHFIELD, athlete_id: LINKED_ATHLETE.id, author_name: 'RLS test', body: 'rls test note' }).select()
  check('coach can write a note', !note.error && note.data?.length === 1, note.error?.message)
  if (note.data?.[0]) {
    check('the athlete can read that note about themselves', (await rows(athlete, 'athlete_notes', (q) => q.eq('id', note.data[0].id))).length === 1)
    await coach.from('athlete_notes').delete().eq('id', note.data[0].id)
  }
  
}

console.log(`\n${passed} passed, ${failed} failed`)
process.exit(failed ? 1 : 0)
