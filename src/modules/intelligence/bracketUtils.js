const STORAGE_PREFIX = 'clubos:tournament_bracket:'

/**
 * Generate standard seeded order for a power-of-2 bracket size (2, 4, 8, 16).
 * Ensures seed 1 and seed 2 meet only in the Final.
 */
function seededOrder(size) {
  let order = [1, 2]
  while (order.length < size) {
    const nextSize = order.length * 2
    const expanded = []
    for (const seed of order) {
      expanded.push(seed, nextSize + 1 - seed)
    }
    order = expanded
  }
  return order
}

export function roundLabel(roundIndex, totalRounds) {
  const remaining = totalRounds - roundIndex
  if (remaining === 1) return 'Final'
  if (remaining === 2) return 'Semi-finals'
  if (remaining === 3) return 'Quarter-finals'
  if (remaining === 4) return 'Round of 16'
  return `Round ${roundIndex + 1}`
}

/**
 * Build a complete single-elimination bracket supporting 2..16 teams.
 * Automatically pads with BYE slots to next power of 2 and advances BYE winners.
 */
export function generateSingleEliminationBracket(inputTeams = []) {
  const teams = inputTeams.slice(0, 16).map((t, idx) => ({
    id: t.id || `team-${idx + 1}`,
    name: t.name.trim(),
    seed: t.seed ?? idx + 1,
    teamId: t.teamId ?? null,
  }))

  if (teams.length < 2) return null

  let size = 2
  while (size < teams.length) size *= 2
  const totalRounds = Math.log2(size)
  const slots = seededOrder(size).map((seed) => teams[seed - 1] ?? null)

  const rounds = []
  for (let r = 0; r < totalRounds; r++) {
    const matchCount = size / 2 ** (r + 1)
    const matches = []
    for (let m = 0; m < matchCount; m++) {
      const id = `r${r + 1}-m${m + 1}`
      const nextMatchId = r + 1 < totalRounds ? `r${r + 2}-m${Math.floor(m / 2) + 1}` : null
      const nextSlot = r + 1 < totalRounds ? (m % 2 === 0 ? 'teamAId' : 'teamBId') : null
      if (r === 0) {
        const a = slots[m * 2]
        const b = slots[m * 2 + 1]
        const isBye = !a || !b
        const autoWinner = isBye ? (a || b)?.id ?? null : null
        matches.push({
          id,
          roundIndex: r,
          matchIndex: m,
          label: `${roundLabel(r, totalRounds)} · Match ${m + 1}`,
          teamAId: a?.id ?? null,
          teamBId: b?.id ?? null,
          scoreA: null,
          scoreB: null,
          winnerId: autoWinner,
          status: isBye ? 'bye' : 'scheduled',
          nextMatchId,
          nextSlot,
        })
      } else {
        matches.push({
          id,
          roundIndex: r,
          matchIndex: m,
          label: `${roundLabel(r, totalRounds)} · Match ${m + 1}`,
          teamAId: null,
          teamBId: null,
          scoreA: null,
          scoreB: null,
          winnerId: null,
          status: 'scheduled',
          nextMatchId,
          nextSlot,
        })
      }
    }
    rounds.push({ index: r, name: roundLabel(r, totalRounds), matches })
  }

  // Propagate Round 1 BYE winners into Round 2
  const bracket = { size, totalRounds, teams, rounds, championId: null }
  return propagateByes(bracket)
}

function propagateByes(bracket) {
  const next = structuredClone(bracket)
  for (let r = 0; r < next.rounds.length - 1; r++) {
    for (const match of next.rounds[r].matches) {
      if (match.winnerId && match.nextMatchId && match.nextSlot) {
        const target = next.rounds[r + 1].matches.find((m) => m.id === match.nextMatchId)
        if (target) target[match.nextSlot] = match.winnerId
      }
    }
  }
  const finalRound = next.rounds[next.rounds.length - 1]
  next.championId = finalRound?.matches[0]?.winnerId ?? null
  return next
}

/**
 * Record or update a match score & winner and advance winner to next round.
 * Clears stale downstream results if the winner changed.
 */
export function recordBracketMatchResult(bracket, matchId, { scoreA, scoreB, winnerId }) {
  const next = structuredClone(bracket)
  let targetMatch = null
  for (const round of next.rounds) {
    const found = round.matches.find((m) => m.id === matchId)
    if (found) {
      targetMatch = found
      break
    }
  }
  if (!targetMatch) return next

  const prevWinner = targetMatch.winnerId
  targetMatch.scoreA = scoreA !== '' && scoreA != null ? Number(scoreA) : null
  targetMatch.scoreB = scoreB !== '' && scoreB != null ? Number(scoreB) : null
  targetMatch.winnerId = winnerId
  targetMatch.status = 'completed'

  // Clear downstream if winner changed
  if (prevWinner && prevWinner !== winnerId) {
    let cursor = targetMatch
    while (cursor?.nextMatchId) {
      const nextRound = next.rounds[cursor.roundIndex + 1]
      const nextMatch = nextRound?.matches.find((m) => m.id === cursor.nextMatchId)
      if (!nextMatch) break
      if (nextMatch.teamAId === prevWinner) nextMatch.teamAId = null
      if (nextMatch.teamBId === prevWinner) nextMatch.teamBId = null
      if (nextMatch.winnerId === prevWinner) {
        nextMatch.winnerId = null
        nextMatch.scoreA = null
        nextMatch.scoreB = null
        nextMatch.status = 'scheduled'
      }
      cursor = nextMatch
    }
  }

  // Advance new winner into next match slot
  if (targetMatch.nextMatchId && targetMatch.nextSlot) {
    const nextRound = next.rounds[targetMatch.roundIndex + 1]
    const nextMatch = nextRound?.matches.find((m) => m.id === targetMatch.nextMatchId)
    if (nextMatch) {
      nextMatch[targetMatch.nextSlot] = winnerId
    }
  }

  const finalRound = next.rounds[next.rounds.length - 1]
  next.championId = finalRound?.matches[0]?.winnerId ?? null
  return next
}

/**
 * Compute standings across all registered teams from completed bracket matches.
 */
export function computeBracketStandings(bracket) {
  if (!bracket) return []
  const stats = Object.fromEntries(
    bracket.teams.map((t) => [
      t.id,
      {
        id: t.id,
        name: t.name,
        seed: t.seed,
        played: 0,
        won: 0,
        lost: 0,
        pointsFor: 0,
        pointsAgainst: 0,
        diff: 0,
        eliminatedRound: null,
        stage: 'Active',
        stageOrder: 100,
      },
    ]),
  )

  for (const round of bracket.rounds) {
    for (const m of round.matches) {
      if (m.status !== 'completed' || !m.teamAId || !m.teamBId || !m.winnerId) continue
      const a = stats[m.teamAId]
      const b = stats[m.teamBId]
      if (!a || !b) continue

      a.played += 1
      b.played += 1
      const sa = Number(m.scoreA ?? 0)
      const sb = Number(m.scoreB ?? 0)
      a.pointsFor += sa
      a.pointsAgainst += sb
      b.pointsFor += sb
      b.pointsAgainst += sa

      if (m.winnerId === m.teamAId) {
        a.won += 1
        b.lost += 1
        b.eliminatedRound = round.name
      } else {
        b.won += 1
        a.lost += 1
        a.eliminatedRound = round.name
      }
    }
  }

  const totalRounds = bracket.totalRounds
  for (const row of Object.values(stats)) {
    row.diff = row.pointsFor - row.pointsAgainst
    if (bracket.championId === row.id) {
      row.stage = 'Champion'
      row.stageOrder = 1000
    } else if (row.eliminatedRound === 'Final') {
      row.stage = 'Runner-up'
      row.stageOrder = 900
    } else if (row.eliminatedRound) {
      const roundIdx = bracket.rounds.findIndex((r) => r.name === row.eliminatedRound)
      row.stage = `${row.eliminatedRound}`
      row.stageOrder = 100 + roundIdx * 50
    } else {
      row.stage = totalRounds > 1 ? 'In contention' : 'Active'
      row.stageOrder = 500
    }
  }

  return Object.values(stats)
    .sort((a, b) => b.stageOrder - a.stageOrder || b.won - a.won || b.diff - a.diff || a.seed - b.seed)
    .map((row, idx) => ({ ...row, rank: idx + 1 }))
}

export function loadTournamentBracket(clubId, eventId) {
  if (!clubId || !eventId) return null
  try {
    const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${clubId}:${eventId}`)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

export function saveTournamentBracket(clubId, eventId, bracket) {
  if (!clubId || !eventId || !bracket) return
  try {
    window.localStorage.setItem(`${STORAGE_PREFIX}${clubId}:${eventId}`, JSON.stringify(bracket))
  } catch {
    // Ignore storage quota errors in restricted environments
  }
}
