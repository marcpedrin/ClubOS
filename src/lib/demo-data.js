/**
 * CLUBOS DEMO DATASET — OWNED BY DEVELOPER 1.
 *
 * The ONLY source of mock data in the app. Modules must never hardcode their own records:
 * read everything through the data provider hooks (src/hooks/useCollection.js).
 *
 * - Deterministic: a seeded PRNG gives the same IDs, names and relationships on every load.
 * - Relative dates: built around "today", so the demo always shows recent and upcoming activity.
 * - Plain ESM with no Vite imports, so scripts/generate-seed.mjs can turn it into supabase/seed.sql.
 * - Every row uses exactly the columns in contracts.js SCHEMA (the seed generator checks this).
 *
 * Need more demo records? Ask Developer 1, or open a PR against this file only.
 */
import { PERFORMANCE_METRICS } from './contracts.js'
import { applyResult, generateBracket } from './bracket.js'

// ---------------------------------------------------------------- deterministic helpers
function mulberry32(seed) {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Stable UUIDs: one numeric code per table, sequential per row. */
const TABLE_CODES = {
  clubs: 1, sports: 2, teams: 3, athletes: 4, coaches: 5, memberships: 6, facilities: 7,
  training_sessions: 8, attendance: 9, bookings: 10, performance_records: 11, events: 12,
  achievements: 13, transactions: 14, announcements: 15, profiles: 16, club_members: 17,
  tournaments: 18, tournament_entries: 19, tournament_matches: 20, athlete_contacts: 21, athlete_notes: 22,
}
export function demoId(table, n) {
  return `${String(TABLE_CODES[table]).padStart(8, '0')}-0000-4000-8000-${String(n).padStart(12, '0')}`
}

// ---------------------------------------------------------------- static catalog
const CLUBS = [
  {
    key: 'northfield',
    name: 'Northfield Athletic Club',
    slug: 'northfield-ac',
    city: 'Leeds',
    sports: ['football', 'cricket', 'basketball', 'swimming', 'athletics', 'badminton', 'tennis'],
  },
  {
    key: 'riverside',
    name: 'Riverside Racquets Academy',
    slug: 'riverside-racquets',
    city: 'Bristol',
    sports: ['tennis', 'badminton'],
  },
]

const SPORT_NAMES = {
  football: 'Football', cricket: 'Cricket', basketball: 'Basketball', swimming: 'Swimming',
  athletics: 'Athletics', badminton: 'Badminton', tennis: 'Tennis',
}

const COACHES = [
  ['northfield', 'Daniel Hartley', 'football', 'Head Coach, Senior Squad'],
  ['northfield', 'Priya Raman', 'cricket', 'Batting & Spin Bowling'],
  ['northfield', 'Marcus Bell', 'basketball', 'Player Development'],
  ['northfield', 'Elena Sokolova', 'swimming', 'Sprint Freestyle'],
  ['northfield', 'Tom Achebe', 'athletics', 'Sprints & Hurdles'],
  ['northfield', 'Grace Liu', 'badminton', 'Doubles Tactics'],
  ['northfield', 'Sam Whitaker', 'football', 'Goalkeeping & Youth'],
  ['northfield', 'Hannah Price', 'tennis', 'Junior Performance'],
  ['northfield', 'Ryan Cole', 'athletics', 'Strength & Conditioning'],
  ['riverside', 'Anika Shah', 'tennis', 'Head of Tennis'],
  ['riverside', 'Leo Fernandes', 'badminton', 'Singles Performance'],
  ['riverside', 'Chloe Martin', 'tennis', 'Mini Tennis & Foundations'],
]

// [club, name, sport, age group, head coach name, training weekdays (0=Sun), start hour, size]
const TEAMS = [
  ['northfield', 'First XI', 'football', 'Senior', 'Daniel Hartley', [2, 4], 19, 7],
  ['northfield', 'U16 Football', 'football', 'U16', 'Sam Whitaker', [1, 3], 17, 6],
  ['northfield', 'Senior Cricket XI', 'cricket', 'Senior', 'Priya Raman', [3, 6], 18, 6],
  ['northfield', 'U18 Basketball', 'basketball', 'U18', 'Marcus Bell', [1, 4], 18, 6],
  ['northfield', 'Swim Squad A', 'swimming', 'Senior', 'Elena Sokolova', [1, 3, 5], 6, 6],
  ['northfield', 'Sprint Group', 'athletics', 'Senior', 'Tom Achebe', [2, 5], 17, 6],
  ['northfield', 'Badminton Performance', 'badminton', 'Open', 'Grace Liu', [2, 6], 10, 6],
  ['northfield', 'Junior Tennis', 'tennis', 'U14', 'Hannah Price', [3, 6], 16, 5],
  ['riverside', 'Tennis Performance', 'tennis', 'Open', 'Anika Shah', [1, 3, 5], 17, 5],
  ['riverside', 'Badminton Squad', 'badminton', 'Open', 'Leo Fernandes', [2, 4], 19, 4],
  ['riverside', 'Mini Tennis', 'tennis', 'U10', 'Chloe Martin', [6], 9, 4],
]

// [club, name, type, sport, capacity, hourly rate, status]
const FACILITIES = [
  ['northfield', 'Main Pitch', 'pitch', 'football', 60, 95, 'available'],
  ['northfield', 'Training Pitch 3G', 'pitch', 'football', 40, 70, 'available'],
  ['northfield', 'Cricket Nets', 'nets', 'cricket', 16, 40, 'available'],
  ['northfield', 'Sports Hall', 'hall', 'basketball', 80, 60, 'available'],
  ['northfield', '25m Pool', 'pool', 'swimming', 30, 85, 'available'],
  ['northfield', 'Athletics Track', 'track', 'athletics', 50, 55, 'available'],
  ['northfield', 'Badminton Courts', 'court', 'badminton', 16, 24, 'available'],
  ['northfield', 'Tennis Courts', 'court', 'tennis', 12, 28, 'maintenance'],
  ['northfield', 'Performance Gym', 'gym', null, 20, 35, 'available'],
  ['riverside', 'Indoor Court 1', 'court', 'tennis', 6, 32, 'available'],
  ['riverside', 'Indoor Court 2', 'court', 'tennis', 6, 32, 'available'],
  ['riverside', 'Badminton Hall', 'hall', 'badminton', 24, 26, 'available'],
]

const FIRST_NAMES = [
  'Maya', 'Oliver', 'Amara', 'Jack', 'Isla', 'Noah', 'Zara', 'Leo', 'Freya', 'Kai', 'Aisha', 'Ethan',
  'Sofia', 'Arjun', 'Lily', 'Samuel', 'Chloe', 'Ibrahim', 'Grace', 'Theo', 'Hana', 'Lucas', 'Nia', 'Owen',
  'Priya', 'Max', 'Ella', 'Yusuf', 'Ava', 'Finn', 'Mei', 'Callum', 'Esme', 'Rohan', 'Ruby', 'Daniel',
]
const LAST_NAMES = [
  'Okafor', 'Bennett', 'Patel', 'Walsh', 'Nakamura', 'Hughes', 'Mensah', 'Clarke', 'Kowalski', 'Ahmed',
  'Fraser', 'Reyes', 'Lindqvist', 'Murphy', 'Chen', 'Doyle', 'Adeyemi', 'Shaw', 'Novak', 'Iqbal',
  'Harper', 'Silva', 'Brennan', 'Osei', 'Turner', 'Kaur', 'Moreau', 'Grant',
]

const SESSION_FOCUS = {
  football: ['Pressing & transitions', 'Finishing drills', 'Set pieces', 'Small-sided games'],
  cricket: ['Net session', 'Spin bowling', 'Fielding drills', 'Match scenarios'],
  basketball: ['Shooting mechanics', 'Defensive rotations', 'Fast break', 'Scrimmage'],
  swimming: ['Aerobic base', 'Sprint sets', 'Starts & turns', 'Technique'],
  athletics: ['Acceleration', 'Speed endurance', 'Block starts', 'Plyometrics'],
  badminton: ['Footwork', 'Doubles rotation', 'Net play', 'Match play'],
  tennis: ['Serve & return', 'Baseline consistency', 'Net approach', 'Match play'],
}

/** Metric keys per sport, from the shared catalog. */
const METRICS_BY_SPORT = Object.entries(PERFORMANCE_METRICS).reduce((acc, [key, m]) => {
  ;(acc[m.sport] ||= []).push(key)
  return acc
}, {})

/** Baseline values per metric: [starting mean, weekly improvement, noise]. */
const METRIC_BASELINES = {
  sprint_30m: [4.45, -0.02, 0.05],
  yo_yo_level: [16.8, 0.15, 0.2],
  bowling_speed: [112, 0.8, 2],
  vertical_jump: [58, 0.7, 1.5],
  free_throw_pct: [68, 0.9, 3],
  freestyle_100m: [63.5, -0.25, 0.4],
  sprint_100m: [11.6, -0.03, 0.06],
  smash_speed: [272, 2, 5],
  serve_speed: [152, 1.2, 3],
}

/** Match and season metrics: [starting mean, weekly trend, noise]. Generated with a separate PRNG. */
const EXTRA_BASELINES = {
  goals: [1.0, 0.05, 0.9],
  assists: [0.8, 0.04, 0.8],
  matches_played: [1.4, 0, 0.7],
  runs: [32, 1.5, 15],
  wickets: [1.2, 0.05, 1.0],
  batting_average: [28, 0.8, 2.5],
  match_wins: [2, 0.1, 1.0],
  smash_accuracy: [62, 0.6, 3],
}
const COACH_FEEDBACK = [
  'Excellent movement and decision making this week.',
  'Good intensity. Focus on finishing under pressure.',
  'Consistent attendance is showing in the results.',
  'Technique has improved. Keep working on weaker side.',
  'Strong leadership in training. Ready for more responsibility.',
  'Needs more rest between sessions; monitor workload.',
]

const PLANS = {
  Senior: ['Senior Monthly', 55],
  Open: ['Performance Monthly', 85],
  U18: ['Junior Monthly', 38],
  U16: ['Junior Monthly', 38],
  U14: ['Junior Monthly', 35],
  U10: ['Mini Monthly', 25],
}

const AGE_BY_GROUP = { Senior: 24, Open: 22, U18: 17, U16: 15, U14: 13, U10: 9 }

// ---------------------------------------------------------------- builder
/**
 * Build the full demo database.
 * @param {Date} now reference time; defaults to the current time
 * @returns {Record<string, object[]>} rows keyed by table name
 */
export function buildDemoData(now = new Date()) {
  const rand = mulberry32(20261210)
  const pick = (arr) => arr[Math.floor(rand() * arr.length)]
  const between = (min, max) => min + rand() * (max - min)
  const weighted = (pairs) => {
    let r = rand() * pairs.reduce((t, [, w]) => t + w, 0)
    for (const [value, w] of pairs) if ((r -= w) <= 0) return value
    return pairs[0][0]
  }

  const today = new Date(now)
  today.setHours(0, 0, 0, 0)
  const at = (dayOffset, hour = 0, minute = 0) => {
    const d = new Date(today)
    d.setDate(d.getDate() + dayOffset)
    d.setHours(hour, minute, 0, 0)
    return d
  }
  const iso = (d) => d.toISOString()
  const dateOnly = (d) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  const CREATED = iso(at(-200, 9))

  const db = {
    clubs: [], profiles: [], club_members: [], sports: [], teams: [], athletes: [], coaches: [],
    memberships: [], facilities: [], training_sessions: [], attendance: [], bookings: [],
    performance_records: [], events: [], achievements: [], transactions: [], announcements: [],
    tournaments: [], tournament_entries: [], tournament_matches: [], athlete_contacts: [], athlete_notes: [],
  }
  const counters = {}
  const nextId = (table) => demoId(table, (counters[table] = (counters[table] || 0) + 1))

  // clubs + sports
  const clubIds = {}
  for (const c of CLUBS) {
    const id = nextId('clubs')
    clubIds[c.key] = id
    db.clubs.push({ id, name: c.name, slug: c.slug, sports: c.sports, logo_url: null, city: c.city, created_at: CREATED })
    for (const slug of c.sports) {
      db.sports.push({ id: nextId('sports'), club_id: id, slug, name: SPORT_NAMES[slug], created_at: CREATED })
    }
  }

  // coaches
  const coachByName = {}
  for (const [club, full_name, sport, specialization] of COACHES) {
    const row = {
      id: nextId('coaches'),
      club_id: clubIds[club],
      profile_id: null,
      full_name,
      email: `${full_name.toLowerCase().replace(/\s+/g, '.')}@coaches.example.com`,
      sport,
      specialization,
      avatar_url: null,
      created_at: CREATED,
    }
    coachByName[full_name] = row
    db.coaches.push(row)
  }

  // facilities
  const facilitiesByClubSport = {}
  for (const [club, name, type, sport, capacity, hourly_rate, status] of FACILITIES) {
    const row = {
      id: nextId('facilities'), club_id: clubIds[club], name, type, sport, capacity, hourly_rate, status, created_at: CREATED,
    }
    db.facilities.push(row)
    if (sport) ((facilitiesByClubSport[`${club}:${sport}`] ||= []).push(row))
  }
  const facilityFor = (club, sport) => {
    const options = (facilitiesByClubSport[`${club}:${sport}`] || []).filter((f) => f.status === 'available')
    return options[0] || facilitiesByClubSport[`${club}:${sport}`]?.[0] || db.facilities.find((f) => f.club_id === clubIds[club])
  }

  // teams + athletes + memberships
  const usedNames = new Set()
  const uniqueName = () => {
    for (;;) {
      const name = `${pick(FIRST_NAMES)} ${pick(LAST_NAMES)}`
      if (!usedNames.has(name)) {
        usedNames.add(name)
        return name
      }
    }
  }
  const teamMeta = []
  for (const [club, name, sport, age_group, coachName, days, hour, size] of TEAMS) {
    const team = {
      id: nextId('teams'), club_id: clubIds[club], name, sport, age_group,
      head_coach_id: coachByName[coachName].id, created_at: CREATED,
    }
    db.teams.push(team)
    const roster = []
    for (let i = 0; i < size; i++) {
      const full_name = uniqueName()
      const membership_status = weighted([['active', 82], ['pending', 7], ['expired', 7], ['suspended', 4]])
      const joinedDaysAgo = Math.floor(between(30, 900))
      const age = AGE_BY_GROUP[age_group] + Math.floor(between(-1, 4))
      const dob = at(-Math.floor(age * 365.25 + between(0, 300)))
      const athlete = {
        id: nextId('athletes'),
        club_id: team.club_id,
        profile_id: null,
        full_name,
        email: `${full_name.toLowerCase().replace(/\s+/g, '.')}@members.example.com`,
        sport,
        team_id: team.id,
        skill_level:
          age_group === 'U10'
            ? 'beginner'
            : weighted([['beginner', 15], ['intermediate', 40], ['advanced', 33], ['elite', 12]]),
        membership_status,
        avatar_url: null,
        date_of_birth: dateOnly(dob),
        joined_at: iso(at(-joinedDaysAgo, 10)),
        created_at: iso(at(-joinedDaysAgo, 10)),
      }
      db.athletes.push(athlete)
      roster.push(athlete)

      const [plan, price] = PLANS[age_group]
      const start = at(-joinedDaysAgo)
      const end = membership_status === 'expired' ? at(-Math.floor(between(5, 40))) : at(Math.floor(between(20, 330)))
      db.memberships.push({
        id: nextId('memberships'), club_id: team.club_id, athlete_id: athlete.id, plan,
        status: membership_status, price, currency: 'GBP',
        start_date: dateOnly(start), end_date: dateOnly(end), created_at: athlete.created_at,
      })
    }
    teamMeta.push({ team, club, days, hour, roster, reliability: roster.map(() => between(0.7, 0.98)) })
  }

  // training sessions + attendance (3 weeks back, 2 weeks ahead)
  for (let offset = -21; offset <= 14; offset++) {
    const weekday = at(offset).getDay()
    for (const meta of teamMeta) {
      if (!meta.days.includes(weekday)) continue
      const { team, club, hour, roster, reliability } = meta
      const start = at(offset, hour, 0)
      const end = new Date(start.getTime() + 90 * 60000)
      const cancelled = offset < 0 && rand() < 0.05
      const status = cancelled
        ? 'cancelled'
        : end <= now
          ? 'completed'
          : start <= now
            ? 'in_progress'
            : 'scheduled'
      const session = {
        id: nextId('training_sessions'),
        club_id: team.club_id,
        title: `${team.name} · ${pick(SESSION_FOCUS[team.sport])}`,
        sport: team.sport,
        team_id: team.id,
        coach_id: team.head_coach_id,
        facility_id: facilityFor(club, team.sport).id,
        start_time: iso(start),
        end_time: iso(end),
        capacity: roster.length + 4,
        status,
        created_at: iso(at(offset - 14, 9)),
      }
      db.training_sessions.push(session)

      if (status === 'completed') {
        roster.forEach((athlete, i) => {
          if (athlete.membership_status !== 'active') return
          const r = rand()
          const p = reliability[i]
          const attendanceStatus = r < p ? (rand() < 0.1 ? 'late' : 'present') : rand() < 0.4 ? 'excused' : 'absent'
          db.attendance.push({
            id: nextId('attendance'), club_id: team.club_id, session_id: session.id,
            athlete_id: athlete.id, status: attendanceStatus, created_at: session.end_time,
          })
        })
      }
    }
  }

  // performance records: weekly tests for the last 8 weeks
  for (const meta of teamMeta) {
    for (const athlete of meta.roster) {
      const talent = { beginner: -1, intermediate: 0, advanced: 1, elite: 2 }[athlete.skill_level]
      for (const metric of (METRICS_BY_SPORT[athlete.sport] || []).filter((m) => METRIC_BASELINES[m])) {
        const [base, weekly, noise] = METRIC_BASELINES[metric]
        const { unit, better } = PERFORMANCE_METRICS[metric]
        const talentShift = talent * Math.abs(weekly) * 6 * (better === 'lower' ? -1 : 1)
        for (let week = 7; week >= 0; week--) {
          const weeksElapsed = 7 - week
          let value = base + talentShift + weekly * weeksElapsed + between(-noise, noise)
          if (unit === '%') value = Math.min(99, value)
          db.performance_records.push({
            id: nextId('performance_records'),
            club_id: athlete.club_id,
            athlete_id: athlete.id,
            metric,
            value: Math.round(value * 100) / 100,
            unit,
            recorded_at: iso(at(-week * 7 - 1, 10)),
            notes: null,
            created_at: iso(at(-week * 7 - 1, 10)),
          })
        }
      }
    }
  }

  // extra match/season metrics, with coach feedback notes (separate PRNG: the rows above are unchanged)
  {
    const rand2 = mulberry32(777001)
    const between2 = (min, max) => min + rand2() * (max - min)
    let athleteCounter = 0
    for (const meta of teamMeta) {
      for (const athlete of meta.roster) {
        athleteCounter += 1
        const talent = { beginner: -1, intermediate: 0, advanced: 1, elite: 2 }[athlete.skill_level]
        const extra = Object.keys(EXTRA_BASELINES).filter((m) => PERFORMANCE_METRICS[m].sport === athlete.sport)
        extra.forEach((metric, metricIdx) => {
          const [base, weekly, noise] = EXTRA_BASELINES[metric]
          const def = PERFORMANCE_METRICS[metric]
          for (let week = 7; week >= 0; week--) {
            let value = base + talent * Math.abs(weekly) * 6 + weekly * (7 - week) + between2(-noise, noise)
            value = Math.max(0, value)
            if (def.unit === '%') value = Math.min(99, value)
            value = def.integer ? Math.round(value) : Math.round(value * 10) / 10
            const note = week === 0 && metricIdx === 0 && athleteCounter % 3 === 0 ? COACH_FEEDBACK[athleteCounter % COACH_FEEDBACK.length] : null
            db.performance_records.push({
              id: nextId('performance_records'), club_id: athlete.club_id, athlete_id: athlete.id, metric, value, unit: def.unit,
              recorded_at: iso(at(-week * 7 - 1, 10)), notes: note, created_at: iso(at(-week * 7 - 1, 10)),
            })
          }
        })
      }
    }
  }

  // events
  const teamByName = Object.fromEntries(db.teams.map((t) => [t.name, t]))
  const EVENTS = [
    ['northfield', 'First XI vs Hallam Town FC', 'match', 'First XI', 'Hallam Town FC', -12, 15, 'W 3–1'],
    ['northfield', 'First XI vs Kingsbridge Rovers', 'match', 'First XI', 'Kingsbridge Rovers', -5, 15, 'D 1–1'],
    ['northfield', 'First XI vs Ashford United', 'match', 'First XI', 'Ashford United', 4, 15, null],
    ['northfield', 'U16 County Cup Quarter-final', 'tournament', 'U16 Football', 'Brookside Juniors', 9, 11, null],
    ['northfield', 'Indoor Cricket League, Round 4', 'match', 'Senior Cricket XI', 'Elmstead CC', 6, 18, null],
    ['northfield', 'U18 Basketball vs Westgate Wolves', 'match', 'U18 Basketball', 'Westgate Wolves', -3, 19, 'L 68–74'],
    ['northfield', 'Regional Winter Swim Gala', 'meet', 'Swim Squad A', null, 12, 9, null],
    ['northfield', 'Northern Indoor Athletics Open', 'meet', 'Sprint Group', null, -9, 10, '3 medals'],
    ['northfield', 'Club Badminton Championship', 'tournament', 'Badminton Performance', null, 18, 10, null],
    ['northfield', 'Junior Tennis Squad Trials', 'trial', 'Junior Tennis', null, 2, 16, null],
    ['northfield', 'Winter Awards Night', 'social', null, null, 16, 19, null],
    ['riverside', 'Riverside Winter Open', 'tournament', 'Tennis Performance', null, 7, 9, null],
    ['riverside', 'Junior Badminton League, Round 3', 'match', 'Badminton Squad', 'Clifton Shuttlers', -4, 18, 'W 5–2'],
  ]
  const eventIds = {}
  for (const [club, title, type, teamName, opponent, offset, hour, result] of EVENTS) {
    const team = teamName ? teamByName[teamName] : null
    const start = at(offset, hour)
    const end = new Date(start.getTime() + (type === 'match' ? 2 : 6) * 3600000)
    const facility = team ? facilityFor(club, team.sport) : db.facilities.find((f) => f.club_id === clubIds[club])
    const id = nextId('events')
    eventIds[title] = id
    db.events.push({
      id,
      club_id: clubIds[club],
      title,
      type,
      sport: team?.sport ?? null,
      team_id: team?.id ?? null,
      facility_id: facility?.id ?? null,
      opponent,
      location: offset % 2 === 0 ? 'Home' : 'Away',
      start_time: iso(start),
      end_time: iso(end),
      status: end <= now ? 'completed' : start <= now ? 'live' : 'upcoming',
      result: end <= now ? result : null,
      created_at: iso(at(offset - 30, 9)),
    })
  }

  // achievements
  const rosterOf = (teamName) => teamMeta.find((m) => m.team.name === teamName).roster
  const ACHIEVEMENTS = [
    ['Sprint Group', 0, 'Northern Indoor Athletics Open', 'Gold, 60m', 'Personal best of 6.94s in the final.', -9, 'medal'],
    ['Sprint Group', 1, 'Northern Indoor Athletics Open', 'Silver, 200m', 'Second place in a photo finish.', -9, 'medal'],
    ['Sprint Group', 2, 'Northern Indoor Athletics Open', 'Bronze, 60m hurdles', 'First senior medal.', -9, 'medal'],
    ['First XI', 0, 'First XI vs Hallam Town FC', 'Player of the Match', 'Two goals and an assist.', -12, 'coach_award'],
    ['U18 Basketball', 1, 'U18 Basketball vs Westgate Wolves', 'Top scorer', '24 points, 7 rebounds.', -3, 'coach_award'],
    ['Swim Squad A', 0, null, 'County qualifying time', '100m freestyle under the county standard.', -20, 'record'],
    ['Badminton Squad', 0, 'Junior Badminton League, Round 3', 'Unbeaten in singles', 'Won both singles rubbers.', -4, 'certificate'],
    ['Swim Squad A', 1, null, 'Personal best, 100m freestyle', 'Dropped 1.2 seconds in a month.', -6, 'record'],
    ['Sprint Group', 3, null, 'Season best, 100m', '11.3s, a club record for the age group.', -11, 'record'],
    ['Senior Cricket XI', 0, null, 'Best bowling figures', '4 wickets for 21 runs.', -15, 'record'],
    ['Badminton Performance', 1, null, 'Club doubles champion', 'Won the autumn doubles title.', -30, 'medal'],
    ['Junior Tennis', 0, null, 'Most improved player', 'Awarded by the head coach for the autumn term.', -25, 'coach_award'],
    ['U16 Football', 2, null, "Coach's player of the month", 'Consistent attendance and a big step up in intensity.', -8, 'coach_award'],
    ['First XI', 3, null, 'Certificate of attendance', '100% attendance this term.', -5, 'certificate'],
    ['Swim Squad A', 2, null, 'Level 3 coaching certificate', 'Completed the junior coaching course.', -40, 'certificate'],
    ['U18 Basketball', 0, null, 'Regional squad selection', 'Selected for the regional development squad.', -18, 'certificate'],
  ]
  for (const [teamName, idx, eventTitle, title, description, offset, category] of ACHIEVEMENTS) {
    const athlete = rosterOf(teamName)[idx]
    db.achievements.push({
      id: nextId('achievements'), club_id: athlete.club_id, athlete_id: athlete.id,
      event_id: eventTitle ? eventIds[eventTitle] : null, title, description, category,
      awarded_at: iso(at(offset, 20)), created_at: iso(at(offset, 20)),
    })
  }

  // transactions: 6 months of membership income + club income/expenses
  const membershipByAthlete = Object.fromEntries(db.memberships.map((m) => [m.athlete_id, m]))
  for (let monthsAgo = 5; monthsAgo >= 0; monthsAgo--) {
    const monthStart = new Date(today.getFullYear(), today.getMonth() - monthsAgo, 1, 9)
    const isCurrent = monthsAgo === 0
    for (const athlete of db.athletes) {
      if (athlete.membership_status === 'expired' && monthsAgo < 2) continue
      if (athlete.membership_status === 'pending' && monthsAgo > 0) continue
      const m = membershipByAthlete[athlete.id]
      const status = isCurrent ? weighted([['paid', 78], ['pending', 14], ['overdue', 8]]) : weighted([['paid', 97], ['refunded', 3]])
      db.transactions.push({
        id: nextId('transactions'), club_id: athlete.club_id, athlete_id: athlete.id, membership_id: m.id,
        type: 'income', category: 'membership', description: `${m.plan}, ${athlete.full_name}`,
        amount: m.price, currency: 'GBP', status, occurred_at: iso(monthStart), created_at: iso(monthStart),
      })
    }
    for (const club of CLUBS) {
      const scale = club.key === 'northfield' ? 1 : 0.35
      const day = (d) => iso(new Date(monthStart.getFullYear(), monthStart.getMonth(), d, 12))
      const rows = [
        ['income', 'facility_hire', 'Facility hire and private bookings', between(1400, 2600) * scale, 14],
        ['income', 'events', 'Event entry fees', between(300, 900) * scale, 20],
        ['expense', 'coaching', 'Coaching staff payments', between(2900, 3300) * scale, 28],
        ['expense', 'facilities', 'Facility maintenance', between(700, 1200) * scale, 10],
        ['expense', 'utilities', 'Utilities', between(550, 750) * scale, 5],
        ['expense', 'equipment', 'Equipment and kit', between(250, 1100) * scale, 17],
        ['expense', 'travel', 'Away fixtures travel', between(200, 700) * scale, 22],
      ]
      if (monthsAgo === 3 && club.key === 'northfield') {
        rows.push(['income', 'sponsorship', 'Kit sponsorship, Apex Physio', 5000, 3])
      }
      for (const [type, category, description, amount, d] of rows) {
        const occurred = day(d)
        if (new Date(occurred) > now) continue
        db.transactions.push({
          id: nextId('transactions'), club_id: clubIds[club.key], athlete_id: null, membership_id: null,
          type, category, description, amount: Math.round(amount), currency: 'GBP',
          status: 'paid', occurred_at: occurred, created_at: occurred,
        })
      }
    }
  }

  // bookings (non-training facility use)
  const BOOKINGS = [
    ['northfield', 'Main Pitch', 'Corporate 5-a-side league', 'Harrow & Finch LLP', -6, 18, 2, 'confirmed'],
    ['northfield', 'Sports Hall', 'Physio screening clinic', 'Apex Physio', -2, 9, 3, 'confirmed'],
    ['northfield', 'Performance Gym', 'Strength testing block', 'Ryan Cole', 1, 7, 2, 'confirmed'],
    ['northfield', '25m Pool', 'Swim school, Level 2', 'Northfield Swim School', 1, 16, 1, 'confirmed'],
    ['northfield', 'Training Pitch 3G', 'Birthday party hire', 'J. Morris', 2, 13, 2, 'pending'],
    ['northfield', 'Sports Hall', 'Holiday multi-sport camp', 'Club Programmes', 5, 9, 7, 'confirmed'],
    ['northfield', 'Badminton Courts', 'Social badminton night', 'Members Committee', 3, 19, 2, 'confirmed'],
    ['northfield', 'Athletics Track', 'School sports day', 'Northfield Primary', 8, 10, 4, 'pending'],
    ['northfield', 'Cricket Nets', 'Private 1:1 coaching', 'Priya Raman', 4, 17, 1, 'confirmed'],
    ['northfield', 'Main Pitch', 'Charity match', 'Leeds Community Trust', 11, 14, 3, 'cancelled'],
    ['riverside', 'Indoor Court 1', 'Private lesson block', 'Anika Shah', 1, 8, 2, 'confirmed'],
    ['riverside', 'Badminton Hall', 'Corporate social', 'Brightwave Ltd', 3, 18, 3, 'pending'],
  ]
  for (const [club, facilityName, title, booked_by_name, offset, hour, hours, status] of BOOKINGS) {
    const facility = db.facilities.find((f) => f.club_id === clubIds[club] && f.name === facilityName)
    const start = at(offset, hour)
    db.bookings.push({
      id: nextId('bookings'), club_id: clubIds[club], facility_id: facility.id, title, booked_by_name,
      start_time: iso(start), end_time: iso(new Date(start.getTime() + hours * 3600000)), status,
      created_at: iso(at(offset - 10, 9)),
    })
  }

  // announcements
  const ANNOUNCEMENTS = [
    ['northfield', 'Tennis courts closed for resurfacing', 'The outdoor tennis courts are closed until further notice for resurfacing. Junior Tennis sessions move to the Sports Hall.', 'all', true, -1, 'Club Office', 'urgent', 'tennis'],
    ['northfield', 'Winter Awards Night: tickets live', 'Join us to celebrate the season. Tickets are free for members and can be collected from reception.', 'all', false, -2, 'Club Office', 'normal', null],
    ['northfield', 'First XI squad announced for Ashford United', 'Squad selection is posted on the noticeboard. Meet at 13:45 at the clubhouse.', 'athletes', false, -3, 'Daniel Hartley', 'important', 'football'],
    ['northfield', 'Coach CPD: safeguarding refresher', 'All coaches must complete the safeguarding refresher module before 31 December.', 'coaches', false, -6, 'Club Office', 'important', null],
    ['northfield', 'Membership renewals due', 'Monthly memberships renew on the 1st. Please check that your payment details are up to date.', 'all', false, -9, 'Finance Team', 'normal', null],
    ['northfield', 'New performance gym hours', 'The Performance Gym now opens at 06:30 on weekdays for squad athletes.', 'athletes', false, -14, 'Ryan Cole', 'normal', null],
    ['riverside', 'Riverside Winter Open entries close Friday', 'Enter through the club office. Draws will be published on Saturday morning.', 'all', true, -2, 'Anika Shah', 'important', 'tennis'],
    ['riverside', 'Holiday court timetable', 'Reduced court hours apply from 23 December to 2 January.', 'all', false, -5, 'Club Office', 'normal', null],
    ['northfield', 'Badminton squad: extra Saturday session', 'An extra doubles session has been added this Saturday at 10:00 in the Badminton Courts.', 'athletes', false, -1, 'Grace Liu', 'normal', 'badminton'],
    ['northfield', 'Winter Five-a-side Cup: congratulations First XI', 'First XI beat the U16s 3-1 in an all-club final. Full bracket in Competitions.', 'all', false, -13, 'Daniel Hartley', 'normal', 'football'],
    ['northfield', 'Awards Night: arrival and parking', 'Doors open at 18:30. Parking is limited, so please car-share where you can.', 'all', false, 2, 'Club Office', 'normal', null],
  ]
  for (const [club, title, body, audience, pinned, offset, author_name, priority, sport] of ANNOUNCEMENTS) {
    const published = iso(at(offset, 9, 30))
    db.announcements.push({
      id: nextId('announcements'), club_id: clubIds[club], author_id: null, author_name, title, body,
      audience, sport, priority, pinned, published_at: published, created_at: published,
    })
  }

  // tournaments: entries, brackets and results (deterministic; bracket logic is shared with the app)
  const TOURNAMENTS = [
    {
      club: 'northfield', name: 'Winter Five-a-side Cup', sport: 'football', status: 'completed', offset: -14, fee: 25,
      entries: [['First XI', 'First XI'], ['U16 Football', 'U16 Football'], ['Hallam Town FC'], ['Kingsbridge Rovers'], ['Ashford United'], ['Brookside Juniors'], ['Elmstead Rovers'], ['Westgate Wanderers']],
      // [round, position, scoreA, scoreB]; seeds placed 1v8, 4v5, 2v7, 3v6
      results: [[1, 0, 4, 0], [1, 1, 2, 1], [1, 2, 3, 1], [1, 3, 1, 2], [2, 0, 3, 2], [2, 1, 2, 0], [3, 0, 3, 1]],
      paid: 8,
    },
    {
      club: 'northfield', name: 'Basketball Showcase', sport: 'basketball', status: 'in_progress', offset: 0, fee: 15,
      entries: [['U18 Basketball', 'U18 Basketball'], ['Westgate Wolves'], ['Calder Hoops'], ['Moor Park Ballers']],
      results: [[1, 0, 71, 58]],
      paid: 3,
    },
    {
      club: 'northfield', name: 'Club Badminton Championship', sport: 'badminton', status: 'draft', offset: 18, fee: 10,
      entries: [['Badminton Performance', 'Badminton Performance'], ['G. Liu / T. Adeyemi'], ['R. Patel / S. Kaur'], ['M. Chen / L. Novak'], ['A. Reyes / J. Fraser']],
      results: [],
      paid: 2,
    },
    {
      club: 'riverside', name: 'Riverside Winter Open', sport: 'tennis', status: 'draft', offset: 7, fee: 20,
      entries: [['Tennis Performance', 'Tennis Performance'], ['D. Shaw'], ['E. Brennan']],
      results: [],
      paid: 1,
    },
  ]
  for (const t of TOURNAMENTS) {
    const tournamentId = nextId('tournaments')
    const day = at(t.offset)
    db.tournaments.push({
      id: tournamentId, club_id: clubIds[t.club], name: t.name, sport: t.sport, format: 'single_elimination', status: t.status,
      start_date: dateOnly(day), end_date: dateOnly(day), entry_fee: t.fee, currency: 'GBP', max_teams: 16, created_at: iso(at(t.offset - 21, 9)),
    })
    const entries = t.entries.map(([name, teamName], i) => {
      const entry = {
        id: nextId('tournament_entries'), club_id: clubIds[t.club], tournament_id: tournamentId,
        team_id: teamName ? teamByName[teamName].id : null, name, seed: i + 1, created_at: iso(at(t.offset - 18, 9)),
      }
      db.tournament_entries.push(entry)
      return entry
    })
    // registration fees (admin-only finance data)
    entries.forEach((entry, i) => {
      db.transactions.push({
        id: nextId('transactions'), club_id: clubIds[t.club], athlete_id: null, membership_id: null, type: 'income',
        category: 'tournament_registration', description: `Entry fee, ${t.name} (${entry.name})`, amount: t.fee, currency: 'GBP',
        status: i < t.paid ? 'paid' : 'pending', occurred_at: iso(at(t.offset - 17, 11)), created_at: iso(at(t.offset - 17, 11)),
      })
    })
    if (t.status === 'draft') continue
    let bracket = generateBracket(entries)
    for (const [round, position, a, b] of t.results) bracket = applyResult(bracket, round, position, a, b).matches
    bracket.forEach((m, i) => {
      const start = new Date(day)
      start.setHours(10 + m.round * 2 + (i % 2), 0, 0, 0)
      db.tournament_matches.push({
        id: nextId('tournament_matches'), club_id: clubIds[t.club], tournament_id: tournamentId, round: m.round, position: m.position,
        entry_a_id: m.entry_a_id, entry_b_id: m.entry_b_id, score_a: m.score_a, score_b: m.score_b, winner_entry_id: m.winner_entry_id,
        status: m.status, scheduled_at: iso(start), created_at: iso(at(t.offset - 3, 9)),
      })
    })
    if (t.status === 'completed') {
      const final = bracket.find((m) => m.round === Math.max(...bracket.map((x) => x.round)))
      const winner = entries.find((e) => e.id === final.winner_entry_id)
      const runnerId = final.entry_a_id === final.winner_entry_id ? final.entry_b_id : final.entry_a_id
      const runner = entries.find((e) => e.id === runnerId)
      for (const [entry, title, desc, category] of [
        [winner, `Winner, ${t.name}`, `Won the final ${final.score_a}-${final.score_b}.`, 'medal'],
        [runner, `Runner-up, ${t.name}`, 'Reached the final.', 'medal'],
      ]) {
        const roster = entry?.team_id ? db.athletes.filter((a) => a.team_id === entry.team_id) : []
        for (const athlete of roster) {
          db.achievements.push({
            id: nextId('achievements'), club_id: athlete.club_id, athlete_id: athlete.id, event_id: null, title, description: desc, category,
            awarded_at: iso(at(t.offset, 20)), created_at: iso(at(t.offset, 20)),
          })
        }
      }
    }
  }

  // contact details, positions, coach profiles and coach notes (deterministic, no PRNG, appended last)
  const POSITIONS = {
    football: ['Goalkeeper', 'Defender', 'Midfielder', 'Striker'],
    cricket: ['Opening batter', 'Spin bowler', 'Wicketkeeper', 'All-rounder'],
    basketball: ['Point guard', 'Shooting guard', 'Forward', 'Centre'],
    swimming: ['Freestyle', 'Backstroke', 'Butterfly', 'Medley'],
    athletics: ['100m sprinter', '200m sprinter', 'Hurdles', 'Relay'],
    badminton: ['Singles', 'Doubles', 'Mixed doubles'],
    tennis: ['Singles', 'Doubles'],
  }
  const EXPERIENCE = [
    'UEFA B licence, 8 years coaching',
    'ECB Level 3, former county player',
    'Level 2 coaching award, 5 years',
    'Former national squad athlete, 10 years',
    'BWF Level 2, 6 years',
    'LTA Level 4, 9 years',
  ]
  const perSport = {}
  db.athletes.forEach((a, i) => {
    const n = (perSport[a.sport] = (perSport[a.sport] ?? -1) + 1)
    a.position = POSITIONS[a.sport][n % POSITIONS[a.sport].length]
    const last = a.full_name.split(' ').slice(-1)[0]
    db.athlete_contacts.push({
      id: nextId('athlete_contacts'), club_id: a.club_id, athlete_id: a.id,
      phone: `+44 7700 ${900000 + i * 137}`,
      emergency_contact: `${FIRST_NAMES[(i * 5 + 3) % FIRST_NAMES.length]} ${last} (parent), +44 7700 ${800000 + i * 211}`,
      created_at: a.created_at,
    })
    if (i % 4 === 0) {
      const team = db.teams.find((t) => t.id === a.team_id)
      const coach = db.coaches.find((c) => c.id === team?.head_coach_id)
      db.athlete_notes.push({
        id: nextId('athlete_notes'), club_id: a.club_id, athlete_id: a.id, author_name: coach?.full_name ?? 'Club coach',
        body: COACH_FEEDBACK[i % COACH_FEEDBACK.length], created_at: iso(at(-((i % 10) + 1), 17)),
      })
    }
  })
  db.coaches.forEach((c, i) => {
    c.phone = `+44 7700 ${700000 + i * 53}`
    c.experience = EXPERIENCE[i % EXPERIENCE.length]
  })

  return db
}

/** The signed-in user shown in demo mode. Demo mode has no authentication. */
export const DEMO_USER = Object.freeze({
  id: 'demo-user',
  full_name: 'Alex Morgan',
  email: 'alex.morgan@example.com',
})

/** Club selected by default in demo mode. */
export const DEMO_DEFAULT_CLUB_ID = demoId('clubs', 1)
