import { forwardRef, useId } from 'react'
import { ChevronDown } from 'lucide-react'
import { cn } from '@/lib/utils'

const CONTROL =
  'w-full rounded-[var(--radius-control)] border border-line bg-elevated text-sm text-fg placeholder:text-subtle ' +
  'transition-colors hover:border-line-strong focus:border-accent/60 focus:outline-none focus:ring-2 focus:ring-accent/20 ' +
  'disabled:cursor-not-allowed disabled:opacity-50'

/** Label + hint + error wrapper shared by Input, Select and Textarea. */
function Field({ id, label, hint, error, className, children }) {
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      {label && (
        <label htmlFor={id} className="text-[13px] font-medium text-fg">
          {label}
        </label>
      )}
      {children}
      {error ? (
        <p className="text-xs text-danger">{error}</p>
      ) : (
        hint && <p className="text-xs text-subtle">{hint}</p>
      )}
    </div>
  )
}

/** <Input label="Full name" icon={Search} placeholder="..." error={errors.name} /> */
export const Input = forwardRef(function Input({ label, hint, error, icon: Icon, className, id, ...props }, ref) {
  const autoId = useId()
  const inputId = id || autoId
  return (
    <Field id={inputId} label={label} hint={hint} error={error} className={className}>
      <div className="relative">
        {Icon && <Icon size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-subtle" />}
        <input
          ref={ref}
          id={inputId}
          className={cn(CONTROL, 'h-10 px-3', Icon && 'pl-9', error && 'border-danger/60')}
          {...props}
        />
      </div>
    </Field>
  )
})

/**
 * Styled select. `options` = [{ value, label }] or strings.
 * <Select label="Sport" value={sport} onChange={(e) => setSport(e.target.value)} options={['football','tennis']} placeholder="All sports" />
 */
export const Select = forwardRef(function Select(
  { label, hint, error, options = [], placeholder, className, id, ...props },
  ref,
) {
  const autoId = useId()
  const selectId = id || autoId
  const normalized = options.map((o) => (typeof o === 'object' ? o : { value: o, label: o }))
  return (
    <Field id={selectId} label={label} hint={hint} error={error} className={className}>
      <div className="relative">
        <select
          ref={ref}
          id={selectId}
          className={cn(CONTROL, 'h-10 cursor-pointer appearance-none pr-9 pl-3', error && 'border-danger/60')}
          {...props}
        >
          {placeholder !== undefined && <option value="">{placeholder}</option>}
          {normalized.map((o) => (
            <option key={o.value} value={o.value} className="bg-elevated">
              {o.label}
            </option>
          ))}
        </select>
        <ChevronDown size={16} className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-muted" />
      </div>
    </Field>
  )
})

/** <Textarea label="Message" rows={5} /> */
export const Textarea = forwardRef(function Textarea({ label, hint, error, className, id, rows = 4, ...props }, ref) {
  const autoId = useId()
  const textareaId = id || autoId
  return (
    <Field id={textareaId} label={label} hint={hint} error={error} className={className}>
      <textarea
        ref={ref}
        id={textareaId}
        rows={rows}
        className={cn(CONTROL, 'resize-y px-3 py-2.5 leading-relaxed', error && 'border-danger/60')}
        {...props}
      />
    </Field>
  )
})
