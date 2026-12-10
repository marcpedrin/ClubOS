import { useMemo, useState } from 'react'
import { Check, Copy, QrCode, ShieldCheck } from 'lucide-react'
import { Avatar, Badge, Button } from '@/components/ui'
import { formatDate } from '@/lib/format'
import { humanize } from '@/lib/utils'
import { colors } from '@/styles/tokens'
import { buildSportsIdPayload, formatPassCode } from './peopleUtils'
import { generateQrMatrix } from './qrCode'

function QrSvg({ value }) {
  const matrix = useMemo(() => generateQrMatrix(value), [value])
  if (!matrix) return null

  const quiet = 2
  const size = matrix.length + quiet * 2
  const cells = []
  for (let r = 0; r < matrix.length; r += 1) {
    for (let c = 0; c < matrix[r].length; c += 1) {
      if (matrix[r][c]) cells.push(`M${c + quiet},${r + quiet}h1v1h-1z`)
    }
  }

  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      role="img"
      aria-label={`QR pass for ${value}`}
      className="h-28 w-28 shrink-0 rounded-lg p-1.5"
      style={{ backgroundColor: colors.fg }}
    >
      <path d={cells.join('')} fill={colors.canvas} />
    </svg>
  )
}

/**
 * Digital Sports ID card with CLUBOS branding, unique pass code, validity dates,
 * and a scannable QR code (plus reliable ID fallback for check-in).
 */
export default function DigitalSportsIdCard({ athlete, team, membership, club }) {
  const [copied, setCopied] = useState(false)
  const [fallbackOnly, setFallbackOnly] = useState(false)

  if (!athlete) return null

  const passCode = membership ? formatPassCode('MEM', membership.id) : formatPassCode('ATH', athlete.id)
  const qrPayload = buildSportsIdPayload(athlete, membership)
  const status = membership?.status || athlete.membership_status

  const validityText = membership?.end_date
    ? `${formatDate(membership.start_date)} – ${formatDate(membership.end_date)}`
    : membership?.start_date
      ? `From ${formatDate(membership.start_date)}`
      : 'No active plan dates'

  const handleCopy = async () => {
    try {
      await navigator.clipboard?.writeText(passCode)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      // Clipboard API may be unavailable in restricted contexts
    }
  }

  return (
    <div className="space-y-4">
      <div className="overflow-hidden rounded-[var(--radius-card)] border border-accent/35 bg-canvas p-5 shadow-lg shadow-black/30">
        {/* Top brand bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent text-accent-fg">
              <ShieldCheck size={18} strokeWidth={2.2} />
            </span>
            <div>
              <p className="text-xs font-semibold tracking-[0.14em] text-accent uppercase">CLUBOS Sports ID</p>
              <p className="text-xs text-muted">
                {club?.name || 'Athletic Club'}
                {club?.city ? ` · ${club.city}` : ''}
              </p>
            </div>
          </div>
          <Badge status={status} dot />
        </div>

        {/* Main ID body */}
        <div className="mt-5 flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 flex-1 space-y-4">
            <div className="flex items-center gap-3.5">
              <Avatar name={athlete.full_name} src={athlete.avatar_url} size="lg" className="border-accent/40" />
              <div className="min-w-0">
                <p className="truncate text-lg font-semibold text-fg">{athlete.full_name}</p>
                <p className="text-xs text-muted">
                  {humanize(athlete.sport)}
                  {team?.name ? ` · ${team.name}` : ''}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 rounded-[var(--radius-control)] border border-line bg-surface p-3.5 text-xs">
              <div>
                <p className="text-subtle">Membership ID</p>
                <p className="tabular mt-1 font-mono text-sm font-semibold text-accent">{passCode}</p>
              </div>
              <div>
                <p className="text-subtle">Sport & level</p>
                <p className="mt-1 font-medium text-fg">
                  {humanize(athlete.sport)} · {humanize(athlete.skill_level)}
                </p>
              </div>
              <div className="col-span-2">
                <p className="text-subtle">Validity</p>
                <p className="tabular mt-1 font-medium text-fg">{validityText}</p>
              </div>
            </div>
          </div>

          {/* QR block + reliable ID fallback */}
          <div className="flex shrink-0 flex-col items-center gap-2 rounded-[var(--radius-control)] border border-line bg-surface p-3.5">
            {!fallbackOnly && qrPayload ? (
              <QrSvg value={qrPayload} />
            ) : (
              <div className="flex h-28 w-28 flex-col items-center justify-center rounded-lg border border-line bg-elevated px-2 text-center">
                <QrCode size={22} className="text-accent" />
                <p className="mt-2 font-mono text-xs font-semibold text-fg">{passCode}</p>
                <p className="mt-0.5 text-[10px] text-muted">Manual check-in ID</p>
              </div>
            )}
            <p className="font-mono text-[11px] text-muted">{passCode}</p>
          </div>
        </div>

        {/* Footer actions */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3.5 text-xs">
          <p className="truncate font-mono text-[11px] text-subtle">Pass ref: {qrPayload || passCode}</p>
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setFallbackOnly((v) => !v)}
            >
              {fallbackOnly ? 'Show QR code' : 'Use ID fallback'}
            </Button>
            <Button
              variant="secondary"
              size="sm"
              icon={copied ? Check : Copy}
              onClick={handleCopy}
            >
              {copied ? 'Copied ID' : 'Copy pass ID'}
            </Button>
          </div>
        </div>
      </div>

      <p className="text-xs text-muted">
        Present this QR pass or membership code (<span className="font-mono text-fg">{passCode}</span>) at Training QR Attendance Mode for instant check-in.
      </p>
    </div>
  )
}
