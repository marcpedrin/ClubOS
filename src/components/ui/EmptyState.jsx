import { Inbox } from 'lucide-react'
import { cn } from '@/lib/utils'

/** <EmptyState icon={CalendarX} title="No sessions scheduled" description="..." action={<Button>Create session</Button>} /> */
export function EmptyState({ icon: Icon = Inbox, title, description, action, className }) {
  return (
    <div className={cn('flex flex-col items-center justify-center px-6 py-14 text-center', className)}>
      <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-line bg-elevated text-muted">
        <Icon size={20} />
      </span>
      <h3 className="mt-4 text-sm font-semibold text-fg">{title}</h3>
      {description && <p className="mt-1.5 max-w-sm text-[13px] text-muted">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}
