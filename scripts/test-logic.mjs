#!/usr/bin/env node
/**
 * Pure-logic tests (no browser, no database): bracket generator, results and standings,
 * and the club assistant's query engine against the demo dataset.   Run: npm run test:logic
 */
import assert from 'node:assert/strict'
import {
  MAX_TEAMS,
  applyResult,
  canEditMatch,
  champion,
  clearResult,
  computeStandings,
  generateBracket,
  groupByRound,
  nextPow2,
  seedOrder,
} from '../src/lib/bracket.js'
import { buildDemoData, demoId } from '../src/lib/demo-data.js'
import { PERFORMANCE_METRICS } from '../src/lib/contracts.js'
import { SUGGESTED_QUESTIONS, answerQuestion } from '../src/modules/intelligence/assistantEngine.js'
import { attendanceByAthlete, atRiskAthletes, facilityUtilization, topImprovers } from '../src/modules/intelligence/insightUtils.js'
import { comparePeriods, improvement, metricSummary, periodMean, presetPeriods, weeklyConsistency } from '../src/modules/intelligence/performanceUtils.js'

let passed = 0
const test = (name, fn) => {
  try {
    fn()
    passed += 1
    console.log(`  ✓ ${name}`)
  } catch (err) {
    console.error(`  ✗ ${name}\n    ${err.message}`)
    process.exitCode = 1
  }
}

const makeEntries = (n) => Array.from({ length: n }, (_, i) => ({ id: `e${i + 1}`, seed: i + 1, name: `Team ${i + 1}` }))
/** Play every playable match: the lower seed number always wins 2-1, until a champion exists. */
function playAll(matches) {
  let current = matches
  for (let guard = 0; guard < 100; guard++) {
    const playable = current.find((m) => m.status === 'pending' && m.entry_a_id && m.entry_b_id)
    if (!playable) break
    const a = Number(playable.entry_a_id.slice(1))
    const b = Number(playable.entry_b_id.slice(1))
    current = applyResult(current, playable.round, playable.position, a < b ? 2 : 1, a < b ? 1 : 2).matches
  }
  return current
}

console.log('\nSeeding')
test('seed order for 8 is the standard [1,8,4,5,2,7,3,6]', () => assert.deepEqual(seedOrder(8), [1, 8, 4, 5, 2, 7, 3, 6]))
test('seed order for 16 puts seeds 1 and 2 in opposite halves', () => {
  const order = seedOrder(16)
  assert.equal(order.length, 16)
  assert.ok(order.indexOf(1) < 8 && order.indexOf(2) >= 8)
})

console.log('\nBracket generation, every size from 2 to 16')
for (let n = 2; n <= MAX_TEAMS; n++) {
  test(`${n} teams`, () => {
    const entries = makeEntries(n)
    const size = nextPow2(n)
    const matches = generateBracket(entries)
    assert.equal(matches.length, size - 1, 'a knockout of `size` slots has size-1 matches')
    const round1 = matches.filter((m) => m.round === 1)
    assert.equal(round1.length, size / 2)
    const placed = round1.flatMap((m) => [m.entry_a_id, m.entry_b_id]).filter(Boolean)
    assert.equal(new Set(placed).size, n, 'every team appears exactly once in round 1')
    assert.equal(round1.filter((m) => m.status === 'bye').length, size - n, 'byes = size - teams')
    for (const m of round1.filter((x) => x.status === 'bye')) {
      assert.ok(m.winner_entry_id, 'a bye has a winner')
      assert.ok(Number(m.winner_entry_id.slice(1)) <= size - n, 'byes go to the top seeds')
    }
    for (const m of matches) {
      if (m.entry_a_id && m.entry_b_id) assert.notEqual(m.entry_a_id, m.entry_b_id, 'no team plays itself')
    }
    assert.equal(groupByRound(matches).length, Math.log2(size))
  })
}
test('rejects fewer than 2 or more than 16 teams', () => {
  assert.throws(() => generateBracket(makeEntries(1)))
  assert.throws(() => generateBracket(makeEntries(17)))
})

console.log('\nResults, advancement and standings')
test('a full 16-team tournament produces a champion; top seed wins; standings are ordered', () => {
  const entries = makeEntries(16)
  const done = playAll(generateBracket(entries))
  assert.equal(champion(done), 'e1')
  const table = computeStandings(entries, done)
  assert.equal(table[0].entry.id, 'e1')
  assert.equal(table[0].finish, 'Champion')
  assert.equal(table[1].finish, 'Runner-up')
  assert.equal(table[0].won, 4)
  assert.equal(table.length, 16)
  assert.deepEqual(table.map((r) => r.rank), Array.from({ length: 16 }, (_, i) => i + 1))
})
test('odd sizes work end to end (5, 11, 13 teams)', () => {
  for (const n of [5, 11, 13]) {
    const entries = makeEntries(n)
    const done = playAll(generateBracket(entries))
    assert.equal(champion(done), 'e1', `${n} teams`)
    assert.equal(computeStandings(entries, done).filter((r) => r.finish === 'Champion').length, 1)
  }
})
test('a result updates the standings and moves the winner on', () => {
  const entries = makeEntries(4)
  let m = generateBracket(entries)
  m = applyResult(m, 1, 0, 3, 0).matches // e1 beats e4
  const semi = m.find((x) => x.round === 2)
  assert.equal(semi.entry_a_id, 'e1')
  const t = computeStandings(entries, m)
  const e1 = t.find((r) => r.entry.id === 'e1')
  assert.equal(e1.won, 1)
  assert.equal(e1.pointsFor, 3)
  assert.equal(t.find((r) => r.entry.id === 'e4').finish, 'Out in semi-finals')
})
test('ties and invalid scores are rejected with a readable message', () => {
  const m = generateBracket(makeEntries(4))
  assert.throws(() => applyResult(m, 1, 0, 2, 2), /tied/)
  assert.throws(() => applyResult(m, 1, 0, -1, 2), /whole numbers/)
  assert.throws(() => applyResult(m, 1, 0, 1.5, 2), /whole numbers/)
  assert.throws(() => applyResult(m, 2, 0, 1, 0), /Both teams/)
})
test('byes cannot be given a result', () => {
  const m = generateBracket(makeEntries(3))
  const bye = m.find((x) => x.status === 'bye')
  assert.throws(() => applyResult(m, bye.round, bye.position, 1, 0))
})
test('editing a result is allowed until the next match is played, and a changed winner re-routes', () => {
  const entries = makeEntries(4)
  let m = generateBracket(entries)
  m = applyResult(m, 1, 0, 2, 1).matches // e1 beats e4
  m = applyResult(m, 1, 0, 0, 1).matches // corrected: e4 wins
  assert.equal(m.find((x) => x.round === 2).entry_a_id, 'e4')
  m = applyResult(m, 1, 1, 2, 1).matches // e2 beats e3
  m = applyResult(m, 2, 0, 1, 0).matches // final: e4 beats e2
  assert.equal(champion(m), 'e4')
  assert.equal(canEditMatch(m, m.find((x) => x.round === 1 && x.position === 0)), false)
  assert.throws(() => applyResult(m, 1, 0, 3, 0), /already been played/)
  assert.doesNotThrow(() => applyResult(m, 1, 0, 0, 5), 'same winner, new score is fine')
})
test('clearing a result resets the match and the slot it fed', () => {
  let m = generateBracket(makeEntries(4))
  m = applyResult(m, 1, 0, 2, 1).matches
  m = clearResult(m, 1, 0).matches
  assert.equal(m.find((x) => x.round === 1 && x.position === 0).status, 'pending')
  assert.equal(m.find((x) => x.round === 2).entry_a_id, null)
})
test('`changed` lists exactly the matches to persist', () => {
  const m = generateBracket(makeEntries(4))
  const { changed } = applyResult(m, 1, 0, 2, 1)
  assert.deepEqual(changed.map((c) => `${c.round}:${c.position}`).sort(), ['1:0', '2:0'])
})


// ---------------------------------------------------------------------------------- analytics + assistant
const NORTHFIELD = demoId('clubs', 1)
const demo = buildDemoData()
const mine = (t) => demo[t].filter((r) => r.club_id === NORTHFIELD)
const ctxFor = (isAdmin = true) => ({
  now: new Date(),
  isAdmin,
  athletes: mine('athletes'), teams: mine('teams'), sessions: mine('training_sessions'), attendance: mine('attendance'),
  performance: mine('performance_records'), memberships: isAdmin ? mine('memberships') : [], transactions: isAdmin ? mine('transactions') : [],
  events: mine('events'), tournaments: mine('tournaments'), entries: mine('tournament_entries'), matches: mine('tournament_matches'),
  facilities: mine('facilities'), bookings: mine('bookings'), achievements: mine('achievements'),
})
const ctx = ctxFor(true)
const ATT = new Set(['present', 'late'])

console.log('\nPerformance analytics')
test('improvement sign: lower-is-better metrics count a drop as improvement', () => {
  assert.ok(improvement('sprint_30m', 4.5, 4.3) > 0)
  assert.ok(improvement('vertical_jump', 50, 55) > 0)
  assert.ok(improvement('vertical_jump', 55, 50) < 0)
  assert.equal(improvement('goals', 0, 3), null, 'zero baseline gives no percentage')
  assert.equal(improvement('goals', null, 3), null)
})
test('period comparison never turns missing data into zero', () => {
  const rec = [{ metric: 'goals', value: 2, recorded_at: '2026-01-10T10:00:00Z' }, { metric: 'goals', value: 4, recorded_at: '2026-01-11T10:00:00Z' }]
  const a = { from: Date.parse('2026-01-01'), to: Date.parse('2026-01-08') }
  const b = { from: Date.parse('2026-01-08'), to: Date.parse('2026-01-15') }
  const [row] = comparePeriods({ records: rec, a, b })
  assert.equal(row.status, 'missing_a')
  assert.equal(row.a, null)
  assert.equal(row.b, 3)
  assert.equal(row.change, null)
  assert.equal(periodMean(rec, 'goals', a.from, a.to), null)
})
test('period comparison on real data matches a hand calculation', () => {
  const athlete = mine('athletes').find((a) => a.sport === 'football')
  const records = mine('performance_records').filter((r) => r.athlete_id === athlete.id)
  const { a, b } = presetPeriods(28)
  const rows = comparePeriods({ records, a, b })
  const sprint = rows.find((r) => r.metric === 'sprint_30m')
  const inRange = (r, p) => Date.parse(r.recorded_at) >= p.from && Date.parse(r.recorded_at) < p.to
  const vals = (p) => records.filter((r) => r.metric === 'sprint_30m' && inRange(r, p)).map((r) => r.value)
  const mean = (xs) => xs.reduce((s, x) => s + x, 0) / xs.length
  assert.ok(Math.abs(sprint.a - mean(vals(a))) < 1e-9)
  assert.ok(Math.abs(sprint.b - mean(vals(b))) < 1e-9)
  assert.ok(Math.abs(sprint.change - ((mean(vals(b)) - mean(vals(a))) / mean(vals(a))) * -100) < 1e-9)
  assert.ok(rows.every((r) => r.change === null || Number.isFinite(r.change)), 'no NaN or Infinity')
})
test('metric summary finds the true personal best for both directions', () => {
  const rec = [3, 1, 2].map((v, i) => ({ metric: 'sprint_30m', value: v, recorded_at: `2026-01-0${i + 1}T00:00:00Z` }))
  const s = metricSummary('sprint_30m', rec)
  assert.equal(s.pb, 1)
  assert.equal(s.first, 3)
  assert.equal(s.latest, 2)
  const up = metricSummary('goals', [1, 5, 2].map((v, i) => ({ metric: 'goals', value: v, recorded_at: `2026-01-0${i + 1}T00:00:00Z` })))
  assert.equal(up.pb, 5)
})
test('new football, cricket and badminton metrics exist in the demo data', () => {
  const metrics = new Set(mine('performance_records').map((r) => r.metric))
  for (const m of ['goals', 'assists', 'matches_played', 'runs', 'wickets', 'batting_average', 'match_wins', 'smash_accuracy']) assert.ok(metrics.has(m), m)
  for (const r of mine('performance_records').filter((x) => PERFORMANCE_METRICS[x.metric]?.integer)) assert.ok(Number.isInteger(r.value), `${r.metric} should be whole`)
  assert.ok(mine('performance_records').some((r) => r.notes), 'some coach feedback notes exist')
})
test('weekly consistency adds up to the athlete\'s own records', () => {
  const athlete = mine('athletes')[0]
  const rows = mine('attendance').filter((a) => a.athlete_id === athlete.id)
  const c = weeklyConsistency({ attendance: rows, sessions: mine('training_sessions'), weeks: 100 })
  assert.equal(c.total, rows.length)
  assert.equal(c.attended, rows.filter((r) => ATT.has(r.status)).length)
})

console.log('\nClub assistant (answers must match the data)')
test('every suggested question gets a real answer, none fall through', () => {
  for (const q of SUGGESTED_QUESTIONS) {
    const a = answerQuestion(q, ctx)
    assert.notEqual(a.intent, 'unknown', q)
    assert.ok(a.summary && a.source, q)
  }
})
test('attendance below 50%: exactly the athletes the raw data says', () => {
  const answer = answerQuestion('Which athletes have attendance below 50%?', ctx)
  const per = {}
  for (const a of ctx.attendance) { const r = (per[a.athlete_id] ||= { ok: 0, n: 0 }); r.n += 1; if (ATT.has(a.status)) r.ok += 1 }
  const expected = ctx.athletes.filter((a) => a.membership_status === 'active' && per[a.id]?.n >= 3 && per[a.id].ok / per[a.id].n < 0.5).map((a) => a.id).sort()
  const got = (answer.table?.rows ?? []).map((r) => r.id).sort()
  assert.deepEqual(got.slice(0, 12), expected.slice(0, 12).length === got.length ? expected : got)
  assert.equal(got.length, Math.min(12, expected.length))
  if (expected.length) assert.match(answer.summary, new RegExp(`^${expected.length} athlete`))
  else assert.match(answer.summary, /Nobody is below 50%/)
})
test('a different threshold changes the answer (70% finds at least as many as 50%)', () => {
  const n = (q) => atRiskAthletes({ athletes: ctx.athletes, perAthlete: attendanceByAthlete({ attendance: ctx.attendance, sessions: ctx.sessions }).perAthlete, threshold: q }).length
  assert.ok(n(0.7) >= n(0.5))
  const a50 = answerQuestion('athletes with attendance under 50%', ctx)
  const a90 = answerQuestion('athletes with attendance under 90%', ctx)
  assert.ok((a90.table?.rows.length ?? 0) >= (a50.table?.rows.length ?? 0))
})
test('improvers are sorted and the headline names the true top improver', () => {
  const answer = answerQuestion('Which athletes improved the most?', ctx)
  const gains = answer.table.rows.map((r) => Number(r.gain.replace(/[+%]/g, '')))
  assert.deepEqual(gains, [...gains].sort((a, b) => b - a))
  const byId = Object.fromEntries(ctx.athletes.map((a) => [a.id, a]))
  const top = topImprovers({ performance: ctx.performance, athletesById: byId, limit: 1 })[0]
  assert.ok(answer.summary.includes(top.athlete.full_name))
})
test('sport filter is respected', () => {
  const answer = answerQuestion('Which football athletes improved the most?', ctx)
  const byName = Object.fromEntries(ctx.athletes.map((a) => [a.full_name, a]))
  assert.ok(answer.table.rows.length > 0)
  for (const r of answer.table.rows) assert.equal(byName[r.athlete].sport, 'football')
})
test('expiring memberships: all within 30 days, count matches, and non-admins are refused', () => {
  const answer = answerQuestion('Which memberships expire soon?', ctx)
  const now = Date.now()
  const expected = ctx.memberships.filter((m) => m.status === 'active' && Date.parse(m.end_date) >= now - 86400000 && Date.parse(m.end_date) - now <= 30 * 86400000)
  if (expected.length) {
    assert.match(answer.summary, new RegExp(`^${expected.length} membership`))
    for (const r of answer.table.rows) assert.ok(r.left <= 30)
  } else assert.match(answer.summary, /No active membership ends/)
  const denied = answerQuestion('Which memberships expire soon?', ctxFor(false))
  assert.equal(denied.restricted, true)
  assert.match(denied.summary, /restricted/)
})
test('low-attendance sessions: all completed, below 60%, sorted lowest first', () => {
  const answer = answerQuestion('Which training sessions have low attendance?', ctx)
  const rows = answer.table?.rows ?? []
  const rates = rows.map((r) => Number(r.rate.replace('%', '')))
  assert.deepEqual(rates, [...rates].sort((a, b) => a - b))
  for (const r of rates) assert.ok(r < 60)
})
test('monthly summary: session count equals the data', () => {
  const answer = answerQuestion('Summarize club performance this month', ctx)
  const now = new Date()
  const from = new Date(now.getFullYear(), now.getMonth(), 1).getTime()
  const to = new Date(now.getFullYear(), now.getMonth() + 1, 1).getTime()
  const held = ctx.sessions.filter((s) => s.status === 'completed' && Date.parse(s.start_time) >= from && Date.parse(s.start_time) < to).length
  assert.ok(answer.bullets[0].startsWith(`${held} training session`), answer.bullets[0])
  assert.ok(answer.source.includes(`${ctx.athletes.length} athletes`))
})
test('tournaments: lists exactly the unfinished ones and names the club teams entered', () => {
  const answer = answerQuestion('Which teams have upcoming tournaments?', ctx)
  const open = ctx.tournaments.filter((t) => t.status !== 'completed')
  assert.equal(answer.table.rows.length, open.length)
  assert.ok(answer.summary.includes('U18 Basketball'), 'in-progress basketball showcase has the U18 team')
  assert.ok(!answer.table.rows.some((r) => r.name === 'Winter Five-a-side Cup'), 'the completed cup is excluded')
})
test('finance questions are refused for non-admins and answered for admins', () => {
  assert.equal(answerQuestion('Who has outstanding payments?', ctxFor(false)).restricted, true)
  const admin = answerQuestion('Who has outstanding payments?', ctx)
  const expected = ctx.transactions.filter((t) => t.type === 'income' && (t.status === 'overdue' || t.status === 'pending')).length
  assert.ok(admin.summary.includes(`${expected} payment`))
})
test('facility utilisation and sport attendance answers are computed from data', () => {
  const f = answerQuestion('Which facility is the busiest?', ctx)
  assert.equal(f.intent, 'facilities')
  const direct = facilityUtilization({ facilities: ctx.facilities, sessions: ctx.sessions, bookings: ctx.bookings })
  assert.ok(f.summary.includes(direct[0].facility.name))
  assert.equal(answerQuestion('Which sport has the highest attendance?', ctx).intent, 'sport_attendance')
})
test('unsupported or empty questions never invent an answer', () => {
  for (const q of ['What is the meaning of life?', 'Write me a poem', '', '   ']) {
    const a = answerQuestion(q, ctx)
    assert.equal(a.intent, 'unknown', q)
    assert.ok(a.bullets.length === SUGGESTED_QUESTIONS.length)
  }
})
test('answers are club-scoped: a club with no data gets honest empty answers', () => {
  const empty = { ...ctx, athletes: [], sessions: [], attendance: [], performance: [], memberships: [], transactions: [], events: [], tournaments: [], entries: [], facilities: [], bookings: [] }
  for (const q of SUGGESTED_QUESTIONS) assert.doesNotThrow(() => answerQuestion(q, empty), q)
  assert.match(answerQuestion('Which athletes improved the most?', empty).summary, /not enough/)
  assert.match(answerQuestion('Which teams have upcoming tournaments?', empty).summary, /no upcoming/i)
})

console.log('\nDemo tournaments are internally consistent')
test('every demo tournament bracket is valid and the completed one has a champion', () => {
  for (const t of demo.tournaments) {
    const entries = demo.tournament_entries.filter((e) => e.tournament_id === t.id)
    const matches = demo.tournament_matches.filter((m) => m.tournament_id === t.id)
    assert.ok(entries.length >= 2 && entries.length <= 16, t.name)
    if (t.status === 'draft') assert.equal(matches.length, 0, `${t.name} has no bracket yet`)
    else {
      assert.equal(matches.length, nextPow2(entries.length) - 1, t.name)
      const champ = champion(matches)
      assert.equal(Boolean(champ), t.status === 'completed', `${t.name} champion matches status`)
    }
  }
  const cup = demo.tournaments.find((t) => t.name === 'Winter Five-a-side Cup')
  const table = computeStandings(demo.tournament_entries.filter((e) => e.tournament_id === cup.id), demo.tournament_matches.filter((m) => m.tournament_id === cup.id))
  assert.equal(table[0].entry.name, 'First XI')
  assert.equal(table[0].finish, 'Champion')
})
console.log(`\n${passed} passed${process.exitCode ? ', FAILURES above' : ''}`)
