import { useMemo, useState } from 'react'
import { ArrowDown, ArrowUp, ChevronsUpDown } from 'lucide-react'
import { cn } from '@/lib/utils'
import { EmptyState } from './EmptyState'
import { LoadingState } from './LoadingState'

/**
 * The one table style.
 *
 * <DataTable
 *   columns={[
 *     { key: 'full_name', header: 'Athlete', sortable: true, render: (row) => <AvatarLabel name={row.full_name} /> },
 *     { key: 'membership_status', header: 'Status', render: (row) => <Badge status={row.membership_status} /> },
 *     { key: 'amount', header: 'Amount', align: 'right' },
 *   ]}
 *   rows={athletes}
 *   loading={loading}
 *   onRowClick={(row) => setSelected(row)}
 *   emptyTitle="No athletes yet"
 * />
 *
 * Column: { key, header, render?(row), align?: 'left'|'right'|'center', sortable?, sortValue?(row), width?, hideOnMobile? }
 */
export function DataTable({
  columns,
  rows = [],
  loading = false,
  onRowClick,
  rowKey = 'id',
  emptyTitle = 'Nothing here yet',
  emptyDescription,
  emptyIcon,
  initialSort,
  className,
}) {
  const [sort, setSort] = useState(initialSort || null) // { key, dir: 'asc'|'desc' }

  const sorted = useMemo(() => {
    if (!sort) return rows
    const col = columns.find((c) => c.key === sort.key)
    const value = col?.sortValue || ((r) => r[sort.key])
    const dir = sort.dir === 'asc' ? 1 : -1
    return [...rows].sort((a, b) => {
      const va = value(a)
      const vb = value(b)
      if (va == null) return 1
      if (vb == null) return -1
      return va > vb ? dir : va < vb ? -dir : 0
    })
  }, [rows, sort, columns])

  const toggleSort = (key) =>
    setSort((s) => (s?.key === key ? (s.dir === 'asc' ? { key, dir: 'desc' } : null) : { key, dir: 'asc' }))

  if (loading) return <LoadingState variant="table" />
  if (!rows.length) return <EmptyState icon={emptyIcon} title={emptyTitle} description={emptyDescription} />

  const align = (a) => (a === 'right' ? 'text-right' : a === 'center' ? 'text-center' : 'text-left')

  return (
    <div className={cn('overflow-x-auto', className)}>
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr className="border-b border-line">
            {columns.map((col) => {
              const active = sort?.key === col.key
              const SortIcon = active ? (sort.dir === 'asc' ? ArrowUp : ArrowDown) : ChevronsUpDown
              return (
                <th
                  key={col.key}
                  style={col.width ? { width: col.width } : undefined}
                  className={cn(
                    'px-5 py-3 text-xs font-medium tracking-wide whitespace-nowrap text-muted uppercase',
                    align(col.align),
                    col.hideOnMobile && 'hidden md:table-cell',
                  )}
                >
                  {col.sortable ? (
                    <button
                      type="button"
                      onClick={() => toggleSort(col.key)}
                      className={cn('inline-flex cursor-pointer items-center gap-1 uppercase hover:text-fg', active && 'text-fg')}
                    >
                      {col.header}
                      <SortIcon size={12} />
                    </button>
                  ) : (
                    col.header
                  )}
                </th>
              )
            })}
          </tr>
        </thead>
        <tbody>
          {sorted.map((row) => (
            <tr
              key={row[rowKey]}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
              className={cn(
                'border-b border-line/70 transition-colors last:border-0',
                onRowClick && 'cursor-pointer hover:bg-elevated/60',
              )}
            >
              {columns.map((col) => (
                <td
                  key={col.key}
                  className={cn(
                    'tabular px-5 py-3.5 text-fg',
                    align(col.align),
                    col.hideOnMobile && 'hidden md:table-cell',
                  )}
                >
                  {col.render ? col.render(row) : (row[col.key] ?? '—')}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
