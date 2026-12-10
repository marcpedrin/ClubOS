/**
 * CLUBOS SHARED DATA CONTRACTS — OWNED BY DEVELOPER 1.
 *
 * Single source of truth for table names, column names and enum values.
 * The SQL migration (supabase/migrations/0001_init.sql), demo data (demo-data.js)
 * and seed (supabase/seed.sql, generated) all follow this file.
 *
 * Conventions
 *  - IDs:          UUID strings (`id`). Foreign keys are `<entity>_id`.
 *  - Tenancy:      every club-owned row has `club_id`.
 *  - Timestamps:   ISO 8601 strings in UTC, e.g. "2026-12-10T09:30:00.000Z" (Postgres timestamptz).
 *                  Columns ending in `_at` or `_time` are timestamps.
 *  - Dates:        "YYYY-MM-DD" strings (Postgres date). Columns ending in `_date`.
 *  - Money:        numeric `amount` / `price` + ISO 4217 `currency` (e.g. "GBP").
 *  - Field names:  snake_case everywhere, including in React state. Never rename to camelCase.
 *
 * Need a new column or table? Ask Developer 1: it goes in this file, the migration and demo data together.
 */

// ---------------------------------------------------------------- tables
export const TABLES = Object.freeze({
  clubs: 'clubs',
  profiles: 'profiles',
  club_members: 'club_members',
  sports: 'sports',
  teams: 'teams',
  athletes: 'athletes',
  coaches: 'coaches',
  memberships: 'memberships',
  facilities: 'facilities',
  training_sessions: 'training_sessions',
  attendance: 'attendance',
  bookings: 'bookings',
  performance_records: 'performance_records',
  events: 'events',
  achievements: 'achievements',
  transactions: 'transactions',
  announcements: 'announcements',
  tournaments: 'tournaments',
  tournament_entries: 'tournament_entries',
  tournament_matches: 'tournament_matches',
  athlete_contacts: 'athlete_contacts',
  athlete_notes: 'athlete_notes',
})

/** Columns per table, matching the SQL migration. Used by the seed generator to validate demo data. */
export const SCHEMA = Object.freeze({
  clubs: ['id', 'name', 'slug', 'sports', 'logo_url', 'city', 'created_at'],
  profiles: ['id', 'full_name', 'avatar_url', 'created_at'],
  club_members: ['id', 'club_id', 'user_id', 'role', 'created_at'],
  sports: ['id', 'club_id', 'slug', 'name', 'created_at'],
  teams: ['id', 'club_id', 'name', 'sport', 'age_group', 'head_coach_id', 'created_at'],
  athletes: [
    'id', 'club_id', 'profile_id', 'full_name', 'email', 'sport', 'team_id', 'skill_level',
    'membership_status', 'avatar_url', 'position', 'date_of_birth', 'joined_at', 'created_at',
  ],
  coaches: ['id', 'club_id', 'profile_id', 'full_name', 'email', 'phone', 'sport', 'specialization', 'experience', 'avatar_url', 'created_at'],
  memberships: ['id', 'club_id', 'athlete_id', 'plan', 'status', 'price', 'currency', 'start_date', 'end_date', 'created_at'],
  facilities: ['id', 'club_id', 'name', 'type', 'sport', 'capacity', 'hourly_rate', 'status', 'created_at'],
  training_sessions: [
    'id', 'club_id', 'title', 'sport', 'team_id', 'coach_id', 'facility_id',
    'start_time', 'end_time', 'capacity', 'status', 'created_at',
  ],
  attendance: ['id', 'club_id', 'session_id', 'athlete_id', 'status', 'created_at'],
  bookings: ['id', 'club_id', 'facility_id', 'title', 'booked_by_name', 'start_time', 'end_time', 'status', 'created_at'],
  performance_records: ['id', 'club_id', 'athlete_id', 'metric', 'value', 'unit', 'recorded_at', 'notes', 'created_at'],
  events: [
    'id', 'club_id', 'title', 'type', 'sport', 'team_id', 'facility_id', 'opponent', 'location',
    'start_time', 'end_time', 'status', 'result', 'created_at',
  ],
  achievements: ['id', 'club_id', 'athlete_id', 'event_id', 'title', 'description', 'category', 'awarded_at', 'created_at'],
  transactions: [
    'id', 'club_id', 'athlete_id', 'membership_id', 'type', 'category', 'description',
    'amount', 'currency', 'status', 'occurred_at', 'created_at',
  ],
  announcements: [
    'id', 'club_id', 'author_id', 'author_name', 'title', 'body', 'audience', 'sport', 'priority', 'pinned', 'published_at', 'created_at',
  ],
  // Knockout tournaments (see src/lib/bracket.js). Champion = winner of the final match.
  tournaments: ['id', 'club_id', 'name', 'sport', 'format', 'status', 'start_date', 'end_date', 'entry_fee', 'currency', 'max_teams', 'created_at'],
  tournament_entries: ['id', 'club_id', 'tournament_id', 'team_id', 'name', 'seed', 'created_at'],
  tournament_matches: [
    'id', 'club_id', 'tournament_id', 'round', 'position', 'entry_a_id', 'entry_b_id', 'score_a', 'score_b',
    'winner_entry_id', 'status', 'scheduled_at', 'created_at',
  ],
  // Sensitive athlete contact details: readable by staff and by the athlete themselves only.
  athlete_contacts: ['id', 'club_id', 'athlete_id', 'phone', 'emergency_contact', 'created_at'],
  // Coach feedback notes: readable by staff and by the athlete themselves only.
  athlete_notes: ['id', 'club_id', 'athlete_id', 'author_name', 'body', 'created_at'],
})

// ---------------------------------------------------------------- enums
export const ROLES = Object.freeze(['owner', 'admin', 'coach', 'athlete', 'member'])
export const STAFF_ROLES = Object.freeze(['owner', 'admin', 'coach'])
export const ADMIN_ROLES = Object.freeze(['owner', 'admin'])

export const SPORTS = Object.freeze([
  { slug: 'football', name: 'Football' },
  { slug: 'cricket', name: 'Cricket' },
  { slug: 'badminton', name: 'Badminton' },
  { slug: 'basketball', name: 'Basketball' },
  { slug: 'swimming', name: 'Swimming' },
  { slug: 'tennis', name: 'Tennis' },
  { slug: 'athletics', name: 'Athletics' },
])

export const SKILL_LEVELS = Object.freeze(['beginner', 'intermediate', 'advanced', 'elite'])
export const MEMBERSHIP_STATUSES = Object.freeze(['active', 'pending', 'expired', 'suspended'])
export const SESSION_STATUSES = Object.freeze(['scheduled', 'in_progress', 'completed', 'cancelled'])
export const ATTENDANCE_STATUSES = Object.freeze(['present', 'late', 'absent', 'excused'])
export const FACILITY_STATUSES = Object.freeze(['available', 'maintenance', 'closed'])
export const BOOKING_STATUSES = Object.freeze(['confirmed', 'pending', 'cancelled'])
export const EVENT_TYPES = Object.freeze(['match', 'tournament', 'meet', 'trial', 'social'])
export const EVENT_STATUSES = Object.freeze(['upcoming', 'live', 'completed', 'cancelled'])
export const TRANSACTION_TYPES = Object.freeze(['income', 'expense'])
export const TRANSACTION_STATUSES = Object.freeze(['paid', 'pending', 'overdue', 'refunded'])
export const ANNOUNCEMENT_AUDIENCES = Object.freeze(['all', 'athletes', 'coaches', 'parents', 'staff'])
export const ANNOUNCEMENT_PRIORITIES = Object.freeze(['normal', 'important', 'urgent'])
export const TOURNAMENT_FORMATS = Object.freeze(['single_elimination'])
export const TOURNAMENT_STATUSES = Object.freeze(['draft', 'in_progress', 'completed'])
export const MATCH_STATUSES = Object.freeze(['pending', 'completed', 'bye'])
/** achievements.category: how an achievement is shown in the trophy cabinet. */
export const ACHIEVEMENT_CATEGORIES = Object.freeze(['medal', 'record', 'certificate', 'coach_award', 'participation'])

/**
 * Performance metric catalog. `performance_records.metric` must be one of these keys.
 * `better` tells charts/AI whether a lower or higher value is an improvement.
 */
export const PERFORMANCE_METRICS = Object.freeze({
  sprint_30m: { label: '30m sprint', unit: 's', better: 'lower', sport: 'football' },
  yo_yo_level: { label: 'Yo-Yo IR1 level', unit: 'level', better: 'higher', sport: 'football' },
  bowling_speed: { label: 'Bowling speed', unit: 'km/h', better: 'higher', sport: 'cricket' },
  vertical_jump: { label: 'Vertical jump', unit: 'cm', better: 'higher', sport: 'basketball' },
  free_throw_pct: { label: 'Free-throw accuracy', unit: '%', better: 'higher', sport: 'basketball' },
  freestyle_100m: { label: '100m freestyle', unit: 's', better: 'lower', sport: 'swimming' },
  sprint_100m: { label: '100m sprint', unit: 's', better: 'lower', sport: 'athletics' },
  smash_speed: { label: 'Smash speed', unit: 'km/h', better: 'higher', sport: 'badminton' },
  serve_speed: { label: 'First-serve speed', unit: 'km/h', better: 'higher', sport: 'tennis' },
  // Match and season metrics (`integer: true` = counted, shown without decimals)
  goals: { label: 'Goals', unit: 'goals', better: 'higher', sport: 'football', integer: true },
  assists: { label: 'Assists', unit: 'assists', better: 'higher', sport: 'football', integer: true },
  matches_played: { label: 'Matches played', unit: 'matches', better: 'higher', sport: 'football', integer: true },
  runs: { label: 'Runs', unit: 'runs', better: 'higher', sport: 'cricket', integer: true },
  wickets: { label: 'Wickets', unit: 'wickets', better: 'higher', sport: 'cricket', integer: true },
  batting_average: { label: 'Batting average', unit: 'avg', better: 'higher', sport: 'cricket' },
  match_wins: { label: 'Match wins', unit: 'wins', better: 'higher', sport: 'badminton', integer: true },
  smash_accuracy: { label: 'Smash accuracy', unit: '%', better: 'higher', sport: 'badminton' },
})

/**
 * @typedef {Object} Club
 * @property {string} id
 * @property {string} name
 * @property {string} slug
 * @property {string[]} sports   sport slugs, e.g. ["football","tennis"]
 *
 * @typedef {Object} Athlete
 * @property {string} id
 * @property {string} club_id
 * @property {string} full_name
 * @property {string} email
 * @property {string} sport
 * @property {string|null} team_id
 * @property {'beginner'|'intermediate'|'advanced'|'elite'} skill_level
 * @property {'active'|'pending'|'expired'|'suspended'} membership_status
 * @property {string|null} avatar_url
 *
 * @typedef {Object} Coach
 * @property {string} id
 * @property {string} club_id
 * @property {string} full_name
 * @property {string} sport
 * @property {string} specialization
 *
 * @typedef {Object} TrainingSession
 * @property {string} id
 * @property {string} club_id
 * @property {string} title
 * @property {string} sport
 * @property {string} coach_id
 * @property {string} facility_id
 * @property {string} start_time   ISO 8601 UTC
 * @property {string} end_time     ISO 8601 UTC
 * @property {number} capacity
 * @property {'scheduled'|'in_progress'|'completed'|'cancelled'} status
 *
 * @typedef {Object} Attendance
 * @property {string} id
 * @property {string} club_id
 * @property {string} session_id
 * @property {string} athlete_id
 * @property {'present'|'late'|'absent'|'excused'} status
 *
 * @typedef {Object} PerformanceRecord
 * @property {string} id
 * @property {string} club_id
 * @property {string} athlete_id
 * @property {string} metric      e.g. "sprint_40m"
 * @property {number} value
 * @property {string} unit        e.g. "s", "km/h", "%"
 * @property {string} recorded_at ISO 8601 UTC
 *
 * @typedef {Object} ModuleProps   Props every module receives from the router.
 * @property {string} clubId
 * @property {'owner'|'admin'|'coach'|'athlete'|'member'} role
 * @property {boolean} demoMode
 * @property {string} activeSection   navigation item id, e.g. "training"
 */
