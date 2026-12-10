/** CLUBOS wordmark. */
export function Logo({ compact = false }) {
  return (
    <span className="flex items-center gap-2.5">
      <svg width="28" height="28" viewBox="0 0 32 32" aria-hidden>
        <rect width="32" height="32" rx="8" fill="#6D001A" />
        <path d="M21.5 11.2A7 7 0 1 0 21.5 20.8" fill="none" stroke="#FFFFFF" strokeWidth="3.2" strokeLinecap="round" />
        <circle cx="22" cy="16" r="2" fill="#FFFFFF" />
      </svg>
      {!compact && (
        <span className="text-[15px] font-bold tracking-[0.14em] text-fg">
          CLUB<span className="text-accent">OS</span>
        </span>
      )}
    </span>
  )
}
