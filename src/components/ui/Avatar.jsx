import { cn, initials } from '@/lib/utils'

const SIZES = { xs: 'h-6 w-6 text-[10px]', sm: 'h-8 w-8 text-xs', md: 'h-10 w-10 text-sm', lg: 'h-14 w-14 text-base' }

/**
 * <Avatar name="Maya Okafor" src={athlete.avatar_url} size="sm" />
 * Falls back to initials on the elevated surface.
 */
export function Avatar({ name = '', src, size = 'sm', className }) {
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-line bg-elevated font-semibold text-fg',
        SIZES[size],
        className,
      )}
      title={name}
    >
      {src ? <img src={src} alt={name} className="h-full w-full object-cover" /> : initials(name)}
    </span>
  )
}

/** Avatar + name (+ optional secondary line), used in tables and lists. */
export function AvatarLabel({ name, src, secondary, size = 'sm' }) {
  return (
    <span className="flex min-w-0 items-center gap-3">
      <Avatar name={name} src={src} size={size} />
      <span className="min-w-0">
        <span className="block truncate font-medium text-fg">{name}</span>
        {secondary && <span className="block truncate text-xs text-muted">{secondary}</span>}
      </span>
    </span>
  )
}
