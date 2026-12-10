import { Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'

/** Pulsing placeholder block. <Skeleton className="h-4 w-32" /> */
export function Skeleton({ className }) {
  return <div className={cn('animate-pulse rounded-md bg-elevated', className)} />
}

/**
 * variant="spinner" (default) | "table" | "cards"
 * <LoadingState label="Loading athletes" />
 */
export function LoadingState({ variant = 'spinner', label = 'Loading', rows = 5, className }) {
  if (variant === 'table') {
    return (
      <div className={cn('space-y-3 p-5', className)} aria-busy="true" aria-label={label}>
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} className="flex items-center gap-4">
            <Skeleton className="h-8 w-8 rounded-full" />
            <Skeleton className="h-3.5 flex-1" />
            <Skeleton className="h-3.5 w-24" />
            <Skeleton className="hidden h-3.5 w-20 md:block" />
          </div>
        ))}
      </div>
    )
  }
  if (variant === 'cards') {
    return (
      <div className={cn('grid gap-4 sm:grid-cols-2 xl:grid-cols-4', className)} aria-busy="true" aria-label={label}>
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-[124px] rounded-[var(--radius-card)]" />
        ))}
      </div>
    )
  }
  return (
    <div className={cn('flex items-center justify-center gap-2.5 py-14 text-sm text-muted', className)} aria-busy="true">
      <Loader2 size={18} className="animate-spin text-accent" />
      {label}
    </div>
  )
}
