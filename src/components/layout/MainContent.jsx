import { cn } from '@/lib/utils'

/** Standard page padding and max width. Every module page sits inside this. */
export function MainContent({ className, children }) {
  return (
    <main className={cn('mx-auto w-full max-w-[1440px] px-4 py-6 sm:px-6 sm:py-8 lg:px-8', className)}>{children}</main>
  )
}
