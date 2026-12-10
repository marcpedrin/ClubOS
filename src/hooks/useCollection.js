/**
 * Data hooks — the ONLY way modules should read or write data. OWNED BY DEVELOPER 1.
 * They work identically in demo mode and Supabase mode, and are scoped to the active club.
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useDataProvider } from '@/lib/data-provider'
import { useApp } from '@/app/AppProvider'

/**
 * Read a list of rows from a table in the active club.
 *
 * @example
 * const { data: sessions, loading } = useCollection('training_sessions', {
 *   filters: { sport: 'football', start_time: { gte: new Date().toISOString() } },
 *   orderBy: 'start_time',
 * })
 *
 * @param {string} table  key of TABLES in contracts.js
 * @param {{ filters?: object, orderBy?: string, ascending?: boolean, limit?: number, enabled?: boolean }} [options]
 */
export function useCollection(table, options = {}) {
  const provider = useDataProvider()
  const { clubId } = useApp()
  const { filters = {}, orderBy, ascending = true, limit, enabled = true } = options
  const filtersKey = JSON.stringify(filters)

  const [state, setState] = useState({ data: [], loading: true, error: null })
  const [version, setVersion] = useState(0)
  const refresh = useCallback(() => setVersion((v) => v + 1), [])

  useEffect(() => provider.subscribe(table, refresh), [provider, table, refresh])

  useEffect(() => {
    if (!enabled || !clubId) {
      setState({ data: [], loading: false, error: null })
      return
    }
    let cancelled = false
    setState((s) => ({ ...s, loading: true, error: null }))
    provider
      .list(table, { clubId, filters: JSON.parse(filtersKey), orderBy, ascending, limit })
      .then((data) => !cancelled && setState({ data, loading: false, error: null }))
      .catch((error) => !cancelled && setState({ data: [], loading: false, error }))
    return () => {
      cancelled = true
    }
  }, [provider, table, clubId, filtersKey, orderBy, ascending, limit, enabled, version])

  return { ...state, refresh }
}

/** Read one row by id. */
export function useRecord(table, id) {
  const provider = useDataProvider()
  const [state, setState] = useState({ data: null, loading: Boolean(id), error: null })
  const [version, setVersion] = useState(0)
  const refresh = useCallback(() => setVersion((v) => v + 1), [])

  useEffect(() => provider.subscribe(table, refresh), [provider, table, refresh])

  useEffect(() => {
    if (!id) return setState({ data: null, loading: false, error: null })
    let cancelled = false
    setState((s) => ({ ...s, loading: true }))
    provider
      .get(table, id)
      .then((data) => !cancelled && setState({ data, loading: false, error: null }))
      .catch((error) => !cancelled && setState({ data: null, loading: false, error }))
    return () => {
      cancelled = true
    }
  }, [provider, table, id, version])

  return { ...state, refresh }
}

/**
 * Create / update / delete rows. `create` adds the active club_id automatically.
 * Every useCollection on the same table refreshes after a mutation.
 *
 * @example
 * const { create, saving } = useDataActions('announcements')
 * await create({ title, body, audience: 'all', pinned: false, published_at: new Date().toISOString() })
 */
export function useDataActions(table) {
  const provider = useDataProvider()
  const { clubId } = useApp()
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)

  const run = useCallback(async (fn) => {
    setSaving(true)
    setError(null)
    try {
      return await fn()
    } catch (err) {
      setError(err)
      throw err
    } finally {
      setSaving(false)
    }
  }, [])

  return useMemo(
    () => ({
      saving,
      error,
      create: (values) => run(() => provider.insert(table, { club_id: clubId, ...values })),
      update: (id, patch) => run(() => provider.update(table, id, patch)),
      remove: (id) => run(() => provider.remove(table, id)),
    }),
    [provider, table, clubId, run, saving, error],
  )
}
