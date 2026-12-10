/**
 * Single-elimination bracket logic. OWNED BY DEVELOPER 1 (shared, pure, no React).
 * Used by demo-data.js and by src/modules/intelligence (tournaments).
 *
 * Model: a tournament has entries [{ id, seed, name }] (2 to 16) and matches
 * [{ round, position, entry_a_id, entry_b_id, score_a, score_b, winner_entry_id, status }].
 *   status: 'pending' (waiting or ready), 'completed' (played), 'bye' (one side empty in round 1)
 * Round 1 has size/2 matches, where size is the next power of two at or above the entry count.
 * Match (round r, position p) feeds slot A of (r+1, p/2) when p is even, slot B when odd.
 * Top seeds get the byes. Ties are not allowed: single elimination needs a winner.
 */

export const MAX_TEAMS = 16
export const MIN_TEAMS = 2

export function nextPow2(n) {
  let size = 1
  while (size < n) size *= 2
  return size
}

export const totalRounds = (entryCount) => Math.log2(nextPow2(entryCount))

/** Standard seeding positions for a bracket of `size` (power of two): 8 -> [1,8,4,5,2,7,3,6]. */
export function seedOrder(size) {
  let order = [1, 2]
  while (order.length < size) {
    const n = order.length * 2
    order = order.flatMap((s) => [s, n + 1 - s])
  }
  return order.slice(0, size)
}

export function roundName(round, rounds) {
  const fromEnd = rounds - round
  if (fromEnd === 0) return 'Final'
  if (fromEnd === 1) return 'Semi-finals'
  if (fromEnd === 2) return 'Quarter-finals'
  if (fromEnd === 3) return 'Round of 16'
  return `Round ${round}`
}

const keyOf = (round, position) => `${round}:${position}`

/**
 * Build the full set of matches for a draw.
 * @param {{ id: string, seed: number }[]} entries
 * @returns {object[]} matches (without ids or club/tournament fields), byes already advanced
 */
export function generateBracket(entries) {
  const n = entries.length
  if (n < MIN_TEAMS || n > MAX_TEAMS) throw new Error(`A knockout needs between ${MIN_TEAMS} and ${MAX_TEAMS} teams (got ${n}).`)
  const size = nextPow2(n)
  const rounds = Math.log2(size)
  const bySeed = new Map([...entries].sort((a, b) => a.seed - b.seed).map((e, i) => [i + 1, e]))
  const order = seedOrder(size)

  const matches = []
  for (let round = 1; round <= rounds; round++) {
    const count = size / 2 ** round
    for (let position = 0; position < count; position++) {
      matches.push({ round, position, entry_a_id: null, entry_b_id: null, score_a: null, score_b: null, winner_entry_id: null, status: 'pending' })
    }
  }
  const find = (round, position) => matches.find((m) => m.round === round && m.position === position)
  for (let i = 0; i < size / 2; i++) {
    const m = find(1, i)
    m.entry_a_id = bySeed.get(order[2 * i])?.id ?? null
    m.entry_b_id = bySeed.get(order[2 * i + 1])?.id ?? null
    if (m.entry_a_id && !m.entry_b_id) Object.assign(m, { status: 'bye', winner_entry_id: m.entry_a_id })
    else if (!m.entry_a_id && m.entry_b_id) Object.assign(m, { status: 'bye', winner_entry_id: m.entry_b_id })
  }
  return recompute(matches)
}

/** Re-derive every later-round slot from the winners of the round before. Pure: returns a new array. */
export function recompute(matches) {
  const next = matches.map((m) => ({ ...m }))
  const index = new Map(next.map((m) => [keyOf(m.round, m.position), m]))
  const rounds = Math.max(...next.map((m) => m.round))
  for (let round = 1; round < rounds; round++) {
    for (const m of next.filter((x) => x.round === round)) {
      const target = index.get(keyOf(round + 1, Math.floor(m.position / 2)))
      if (!target) continue
      target[m.position % 2 === 0 ? 'entry_a_id' : 'entry_b_id'] = m.winner_entry_id ?? null
    }
  }
  return next
}

const nextMatchOf = (matches, m) => matches.find((x) => x.round === m.round + 1 && x.position === Math.floor(m.position / 2)) ?? null

/** A result can be entered when both sides are known, and edited while the following match is unplayed. */
export function canEditMatch(matches, match) {
  if (!match.entry_a_id || !match.entry_b_id || match.status === 'bye') return false
  const following = nextMatchOf(matches, match)
  return !following || following.status !== 'completed'
}

function validScore(v) {
  return Number.isInteger(v) && v >= 0
}

/**
 * Record a result. Returns the updated matches and the list of matches that changed (for persistence).
 * Throws a readable Error for ties, bad scores, unknown sides or when a later match was already played.
 */
export function applyResult(matches, round, position, scoreA, scoreB) {
  const match = matches.find((m) => m.round === round && m.position === position)
  if (!match) throw new Error('Match not found.')
  if (!match.entry_a_id || !match.entry_b_id || match.status === 'bye') throw new Error('Both teams must be known before a result can be entered.')
  if (!validScore(scoreA) || !validScore(scoreB)) throw new Error('Scores must be whole numbers, 0 or more.')
  if (scoreA === scoreB) throw new Error('Scores can’t be tied: a knockout match needs a winner.')
  const following = nextMatchOf(matches, match)
  const winner = scoreA > scoreB ? match.entry_a_id : match.entry_b_id
  if (following?.status === 'completed' && winner !== match.winner_entry_id) {
    throw new Error('The next match has already been played. Clear that result first to change who advances.')
  }
  const before = new Map(matches.map((m) => [keyOf(m.round, m.position), JSON.stringify(m)]))
  const updated = recompute(
    matches.map((m) => (m === match ? { ...m, score_a: scoreA, score_b: scoreB, winner_entry_id: winner, status: 'completed' } : m)),
  )
  return { matches: updated, changed: updated.filter((m) => before.get(keyOf(m.round, m.position)) !== JSON.stringify(m)) }
}

/** Clear a played result (only while the following match is unplayed). */
export function clearResult(matches, round, position) {
  const match = matches.find((m) => m.round === round && m.position === position)
  if (!match || match.status !== 'completed') throw new Error('That match has no result to clear.')
  if (!canEditMatch(matches, match)) throw new Error('The next match has already been played. Clear that result first.')
  const before = new Map(matches.map((m) => [keyOf(m.round, m.position), JSON.stringify(m)]))
  const updated = recompute(
    matches.map((m) => (m === match ? { ...m, score_a: null, score_b: null, winner_entry_id: null, status: 'pending' } : m)),
  )
  return { matches: updated, changed: updated.filter((m) => before.get(keyOf(m.round, m.position)) !== JSON.stringify(m)) }
}

export function champion(matches) {
  if (!matches.length) return null
  const rounds = Math.max(...matches.map((m) => m.round))
  const final = matches.find((m) => m.round === rounds && m.position === 0)
  return final?.status === 'completed' ? final.winner_entry_id : null
}

export const isComplete = (matches) => champion(matches) != null

export function groupByRound(matches) {
  const rounds = {}
  for (const m of matches) (rounds[m.round] ||= []).push(m)
  return Object.entries(rounds)
    .map(([round, list]) => ({ round: Number(round), matches: list.sort((a, b) => a.position - b.position) }))
    .sort((a, b) => a.round - b.round)
}

/**
 * Standings for a knockout: champion first, runner-up second, then by the round each team reached.
 * @returns {{ entry, played, won, lost, pointsFor, pointsAgainst, diff, reached, finish, active, rank }[]}
 */
export function computeStandings(entries, matches) {
  const rounds = matches.length ? Math.max(...matches.map((m) => m.round)) : 0
  const champ = champion(matches)
  const rows = entries.map((entry) => {
    let played = 0
    let won = 0
    let lost = 0
    let pointsFor = 0
    let pointsAgainst = 0
    let reached = 0
    let eliminatedIn = null
    for (const m of matches) {
      const isA = m.entry_a_id === entry.id
      const isB = m.entry_b_id === entry.id
      if (!isA && !isB) continue
      reached = Math.max(reached, m.round)
      if (m.status !== 'completed') continue
      played += 1
      const mine = isA ? m.score_a : m.score_b
      const theirs = isA ? m.score_b : m.score_a
      pointsFor += mine ?? 0
      pointsAgainst += theirs ?? 0
      if (m.winner_entry_id === entry.id) won += 1
      else {
        lost += 1
        eliminatedIn = m.round
      }
    }
    const active = eliminatedIn == null && champ !== entry.id
    let finish
    if (champ === entry.id) finish = 'Champion'
    else if (eliminatedIn === rounds) finish = 'Runner-up'
    else if (eliminatedIn != null) finish = `Out in ${roundName(eliminatedIn, rounds).toLowerCase()}`
    else if (reached === 0) finish = 'Not drawn'
    else finish = `In ${roundName(reached, rounds).toLowerCase()}`
    const depth = champ === entry.id ? rounds + 1 : eliminatedIn != null ? eliminatedIn : reached + 0.5
    return { entry, played, won, lost, pointsFor, pointsAgainst, diff: pointsFor - pointsAgainst, reached, finish, active, depth }
  })
  rows.sort((a, b) => b.depth - a.depth || b.won - a.won || b.diff - a.diff || (a.entry.seed ?? 99) - (b.entry.seed ?? 99))
  return rows.map((r, i) => ({ ...r, rank: i + 1 }))
}
