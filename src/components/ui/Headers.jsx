import { cn } from '@/lib/utils'

/**
 * Top of every page. Exactly one per page, first child of the module.
 * <PageHeader eyebrow="Sports operations" title="Training" description="..." actions={<Button icon={Plus}>New session</Button>} />
 */
export function PageHeader({ eyebrow, title, description, actions, className }) {
  return (
    <div className={cn('mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between', className)}>
      <div className="min-w-0">
        {eyebrow && <p className="mb-2 text-xs font-medium tracking-[0.08em] text-accent uppercase">{eyebrow}</p>}
        <h1 className="text-2xl font-semibold tracking-tight text-fg sm:text-[28px]">{title}</h1>
        {description && <p className="mt-2 max-w-2xl text-sm text-muted">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

/** Heading for a group of content inside a page. <SectionHeader title="This week" actions={...} /> */
export function SectionHeader({ title, description, actions, className }) {
  return (
    <div className={cn('mb-4 flex items-end justify-between gap-4', className)}>
      <div className="min-w-0">
        <h2 className="text-base font-semibold text-fg">{title}</h2>
        {description && <p className="mt-1 text-[13px] text-muted">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </div>
  )
}
