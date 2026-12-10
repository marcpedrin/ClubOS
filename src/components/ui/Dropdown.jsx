import { useEffect, useRef, useState } from 'react'
import { Check } from 'lucide-react'
import { cn } from '@/lib/utils'

/**
 * Menu attached to any trigger element.
 *
 * <Dropdown
 *   trigger={<IconButton icon={MoreHorizontal} label="Actions" />}
 *   items={[
 *     { label: 'Edit', icon: Pencil, onSelect: () => edit(row) },
 *     { type: 'separator' },
 *     { label: 'Delete', icon: Trash2, danger: true, onSelect: () => remove(row.id) },
 *   ]}
 * />
 * Items may set `selected: true` to show a check mark, or `disabled: true`.
 * align: "end" (default) | "start"
 */
export function Dropdown({ trigger, items = [], align = 'end', label, className }) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e) => !rootRef.current?.contains(e.target) && setOpen(false)
    const onKey = (e) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div ref={rootRef} className={cn('relative inline-flex', className)}>
      <span onClick={() => setOpen((o) => !o)} aria-haspopup="menu" aria-expanded={open} className="inline-flex">
        {trigger}
      </span>
      {open && (
        <div
          role="menu"
          className={cn(
            'animate-fade-in absolute top-full z-40 mt-2 min-w-[200px] rounded-xl border border-line bg-elevated p-1.5 shadow-2xl shadow-black/40',
            align === 'end' ? 'right-0' : 'left-0',
          )}
        >
          {label && <p className="px-2.5 pt-1.5 pb-2 text-xs font-medium text-subtle">{label}</p>}
          {items.map((item, i) =>
            item.type === 'separator' ? (
              <div key={i} className="my-1.5 h-px bg-line" />
            ) : (
              <button
                key={item.key || item.label}
                type="button"
                role="menuitem"
                disabled={item.disabled}
                onClick={() => {
                  setOpen(false)
                  item.onSelect?.()
                }}
                className={cn(
                  'flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm transition-colors',
                  'disabled:cursor-not-allowed disabled:opacity-40',
                  item.danger ? 'text-danger hover:bg-danger-soft' : 'text-fg hover:bg-hover',
                )}
              >
                {item.icon && <item.icon size={16} className={item.danger ? '' : 'text-muted'} />}
                <span className="flex-1">
                  {item.label}
                  {item.description && <span className="block text-xs text-muted">{item.description}</span>}
                </span>
                {item.selected && <Check size={16} className="text-accent" />}
              </button>
            ),
          )}
        </div>
      )}
    </div>
  )
}
