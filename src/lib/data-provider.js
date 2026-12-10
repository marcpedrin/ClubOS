/**
 * CLUBOS DATA PROVIDER — OWNED BY DEVELOPER 1.
 *
 * One interface, two backends:
 *   - demo adapter:     in-memory copy of demo-data.js (mutations live until page reload)
 *   - supabase adapter: real tables, protected by Row Level Security
 *
 * Modules should NOT call this directly. Use the hooks:
 *   useCollection(table, options)  -> { data, loading, error, refresh }
 *   useRecord(table, id)           -> { data, loading, error, refresh }
 *   useDataActions(table)          -> { create, update, remove }
 *
 * Interface (both adapters):
 *   list(table, { clubId, filters, orderBy, ascending, limit }) -> Promise<row[]>
 *   get(table, id)                                              -> Promise<row|null>
 *   insert(table, values)                                       -> Promise<row>
 *   update(table, id, patch)                                    -> Promise<row>
 *   remove(table, id)                                           -> Promise<void>
 *   subscribe(table, callback)                                  -> unsubscribe()
 *
 * Filters: { column: value }            equality
 *          { column: [a, b] }           IN
 *          { column: { gte, lte, gt, lt, neq, ilike } }
 */
import { createContext, createElement, useContext, useMemo } from 'react'
import { buildDemoData } from './demo-data.js'
import { supabase, DEMO_MODE } from './supabase.js'
import { TABLES } from './contracts.js'

/** Rows per request in Supabase mode (PostgREST's default max-rows is 1000). */
const PAGE_SIZE = 1000

/** Tables that are not scoped by club_id. */
const UNSCOPED = new Set([TABLES.clubs, TABLES.profiles])

function assertTable(table) {
  if (!TABLES[table]) throw new Error(`[data-provider] Unknown table "${table}". See src/lib/contracts.js`)
}

function createEmitter() {
  const listeners = new Map()
  return {
    subscribe(table, cb) {
      if (!listeners.has(table)) listeners.set(table, new Set())
      listeners.get(table).add(cb)
      return () => listeners.get(table)?.delete(cb)
    },
    emit(table) {
      listeners.get(table)?.forEach((cb) => cb())
    },
  }
}

// ---------------------------------------------------------------- demo adapter
function matches(row, filters) {
  return Object.entries(filters).every(([col, cond]) => {
    const v = row[col]
    if (Array.isArray(cond)) return cond.includes(v)
    if (cond && typeof cond === 'object') {
      return Object.entries(cond).every(([op, x]) => {
        switch (op) {
          case 'gte': return v >= x
          case 'lte': return v <= x
          case 'gt': return v > x
          case 'lt': return v < x
          case 'neq': return v !== x
          case 'ilike': return String(v ?? '').toLowerCase().includes(String(x).replace(/%/g, '').toLowerCase())
          default: throw new Error(`[data-provider] Unsupported filter op "${op}"`)
        }
      })
    }
    return v === cond
  })
}

const delay = (ms) => new Promise((r) => setTimeout(r, ms))
const clone = (v) => (typeof structuredClone === 'function' ? structuredClone(v) : JSON.parse(JSON.stringify(v)))

export function createDemoAdapter(seed = buildDemoData()) {
  const db = clone(seed)
  const { subscribe, emit } = createEmitter()

  return {
    kind: 'demo',
    subscribe,
    async list(table, { clubId, filters = {}, orderBy, ascending = true, limit } = {}) {
      assertTable(table)
      await delay(60)
      let rows = db[table].filter((r) => (UNSCOPED.has(table) || !clubId ? true : r.club_id === clubId))
      rows = rows.filter((r) => matches(r, filters))
      if (orderBy) {
        const dir = ascending ? 1 : -1
        rows = [...rows].sort((a, b) => (a[orderBy] > b[orderBy] ? dir : a[orderBy] < b[orderBy] ? -dir : 0))
      }
      if (limit) rows = rows.slice(0, limit)
      return clone(rows)
    },
    async get(table, id) {
      assertTable(table)
      await delay(30)
      const row = db[table].find((r) => r.id === id)
      return row ? clone(row) : null
    },
    async insert(table, values) {
      assertTable(table)
      const now = new Date().toISOString()
      const row = { id: crypto.randomUUID(), created_at: now, ...values }
      db[table].push(row)
      emit(table)
      return clone(row)
    },
    async update(table, id, patch) {
      assertTable(table)
      const row = db[table].find((r) => r.id === id)
      if (!row) throw new Error(`[data-provider] ${table}/${id} not found`)
      Object.assign(row, patch)
      emit(table)
      return clone(row)
    },
    async remove(table, id) {
      assertTable(table)
      const i = db[table].findIndex((r) => r.id === id)
      if (i >= 0) db[table].splice(i, 1)
      emit(table)
    },
  }
}

// ---------------------------------------------------------------- supabase adapter
function applyFilters(query, filters) {
  for (const [col, cond] of Object.entries(filters)) {
    if (Array.isArray(cond)) query = query.in(col, cond)
    else if (cond && typeof cond === 'object') {
      for (const [op, x] of Object.entries(cond)) query = query[op](col, x)
    } else if (cond === null) query = query.is(col, null)
    else query = query.eq(col, cond)
  }
  return query
}

export function createSupabaseAdapter(client) {
  const { subscribe, emit } = createEmitter()
  const unwrap = ({ data, error }) => {
    if (error) throw error
    return data
  }

  return {
    kind: 'supabase',
    subscribe,
    async list(table, { clubId, filters = {}, orderBy, ascending = true, limit } = {}) {
      assertTable(table)
      const build = () => {
        let query = client.from(table).select('*')
        if (clubId && !UNSCOPED.has(table)) query = query.eq('club_id', clubId)
        query = applyFilters(query, filters)
        // Stable order so pages don't overlap; `id` breaks ties.
        query = orderBy ? query.order(orderBy, { ascending }).order('id') : query.order('id')
        return query
      }
      if (limit) return unwrap(await build().limit(limit))
      // PostgREST caps responses (1000 rows by default), so page until a short page comes back.
      const rows = []
      for (let from = 0; ; from += PAGE_SIZE) {
        const page = unwrap(await build().range(from, from + PAGE_SIZE - 1))
        rows.push(...page)
        if (page.length < PAGE_SIZE) return rows
      }
    },
    async get(table, id) {
      assertTable(table)
      return unwrap(await client.from(table).select('*').eq('id', id).maybeSingle())
    },
    async insert(table, values) {
      assertTable(table)
      const row = unwrap(await client.from(table).insert(values).select().single())
      emit(table)
      return row
    },
    async update(table, id, patch) {
      assertTable(table)
      const row = unwrap(await client.from(table).update(patch).eq('id', id).select().single())
      emit(table)
      return row
    },
    async remove(table, id) {
      assertTable(table)
      unwrap(await client.from(table).delete().eq('id', id))
      emit(table)
    },
  }
}

// ---------------------------------------------------------------- React context
const DataContext = createContext(null)

/** Wraps the app once (in App.jsx). Picks the adapter from DEMO_MODE. */
export function DataProvider({ children, adapter }) {
  const value = useMemo(
    () => adapter ?? (DEMO_MODE ? createDemoAdapter() : createSupabaseAdapter(supabase)),
    [adapter],
  )
  return createElement(DataContext.Provider, { value }, children)
}

export function useDataProvider() {
  const ctx = useContext(DataContext)
  if (!ctx) throw new Error('useDataProvider must be used inside <DataProvider>')
  return ctx
}
