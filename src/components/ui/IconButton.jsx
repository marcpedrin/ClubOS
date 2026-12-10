import { forwardRef } from 'react'
import { cn } from '@/lib/utils'

const VARIANTS = {
  ghost: 'text-muted hover:text-fg hover:bg-elevated',
  secondary: 'text-fg bg-elevated border border-line hover:bg-hover',
  primary: 'bg-brand text-white border border-brand-line/50 hover:bg-brand-hover',
}
const SIZES = { sm: 'h-8 w-8', md: 'h-10 w-10' }

/**
 * Icon-only button. `label` is required for accessibility (used as aria-label and tooltip).
 * <IconButton icon={MoreHorizontal} label="More actions" />
 */
export const IconButton = forwardRef(function IconButton(
  { icon: Icon, label, variant = 'ghost', size = 'md', className, type = 'button', ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      aria-label={label}
      title={label}
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-[var(--radius-control)] transition-colors cursor-pointer',
        'disabled:pointer-events-none disabled:opacity-50',
        VARIANTS[variant],
        SIZES[size],
        className,
      )}
      {...props}
    >
      <Icon size={size === 'sm' ? 16 : 18} strokeWidth={2} />
    </button>
  )
})
