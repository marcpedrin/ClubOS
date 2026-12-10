import { useMemo } from 'react'
import { useCollection } from './useCollection'
import { indexById } from '@/lib/utils'

/**
 * Load a table and index it by id, for resolving foreign keys in tables.
 *
 * @example
 * const { byId: coaches } = useLookup('coaches')
 * coaches[session.coach_id]?.full_name
 */
export function useLookup(table, options) {
  const result = useCollection(table, options)
  const byId = useMemo(() => indexById(result.data), [result.data])
  return { ...result, byId }
}
