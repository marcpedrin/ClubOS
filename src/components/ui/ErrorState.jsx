import { AlertTriangle } from 'lucide-react'
import { Button } from './Button'

/** Show when a data hook returns `error`. <ErrorState error={error} onRetry={refresh} /> */
export function ErrorState({ title = 'Something went wrong', error, onRetry }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-danger/30 bg-danger-soft text-danger">
        <AlertTriangle size={20} />
      </span>
      <h3 className="mt-4 text-sm font-semibold text-fg">{title}</h3>
      {error && <p className="mt-1.5 max-w-md text-[13px] text-muted">{error.message || String(error)}</p>}
      {onRetry && (
        <Button variant="secondary" size="sm" className="mt-5" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  )
}
