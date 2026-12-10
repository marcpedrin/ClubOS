import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Camera, CameraOff, CheckCircle2, QrCode, Search, ShieldAlert, UserCheck } from 'lucide-react'
import { AvatarLabel, Badge, Button, Input, Modal, Select } from '@/components/ui'
import { formatDateTime, formatTimeRange } from '@/lib/format'
import { humanize } from '@/lib/utils'
import { formatPassCode, resolveAthleteFromCheckInCode } from './scheduleUtils'

export default function QrCheckInModal({
  open,
  onClose,
  session,
  athletes = [],
  memberships = [],
  teamsById = {},
  attendanceRows = [],
  onRecordCheckIn,
  saving,
}) {
  const [passInput, setPassInput] = useState('')
  const [checkInStatus, setCheckInStatus] = useState('present')
  const [cameraActive, setCameraActive] = useState(false)
  const [cameraError, setCameraError] = useState('')
  const [lastResult, setLastResult] = useState(null)
  const [recentCheckIns, setRecentCheckIns] = useState([])

  const videoRef = useRef(null)
  const streamRef = useRef(null)
  const timerRef = useRef(null)
  const lastScannedRef = useRef({ code: '', at: 0 })

  const sessionAttendance = useMemo(
    () => (session ? attendanceRows.filter((a) => a.session_id === session.id) : []),
    [attendanceRows, session],
  )

  const attendanceByAthleteId = useMemo(
    () => Object.fromEntries(sessionAttendance.map((a) => [a.athlete_id, a])),
    [sessionAttendance],
  )

  const checkedInCount = useMemo(
    () => sessionAttendance.filter((a) => a.status === 'present' || a.status === 'late').length,
    [sessionAttendance],
  )

  const membershipByAthleteId = useMemo(
    () => Object.fromEntries(memberships.map((m) => [m.athlete_id, m])),
    [memberships],
  )

  const samplePasses = useMemo(() => {
    if (!session) return []
    const preferred = session.team_id
      ? athletes.filter((a) => a.team_id === session.team_id)
      : athletes.filter((a) => a.sport === session.sport)
    const pool = preferred.length ? preferred : athletes
    return pool.slice(0, 6).map((a) => {
      const m = membershipByAthleteId[a.id]
      return {
        athlete: a,
        membership: m,
        code: m ? formatPassCode('MEM', m.id) : formatPassCode('ATH', a.id),
      }
    })
  }, [session, athletes, membershipByAthleteId])

  const stopCamera = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current)
      timerRef.current = null
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop())
      streamRef.current = null
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null
    }
    setCameraActive(false)
  }, [])

  useEffect(() => {
    if (!open) {
      stopCamera()
      setPassInput('')
      setCameraError('')
      setLastResult(null)
      setRecentCheckIns([])
      return
    }
    const defaultLate = session && Date.now() - new Date(session.start_time).getTime() > 10 * 60000
    setCheckInStatus(defaultLate ? 'late' : 'present')
    return () => stopCamera()
  }, [open, session, stopCamera])

  const processCode = useCallback(
    async (rawCode) => {
      const code = String(rawCode || '').trim()
      if (!code || !session) return

      const match = resolveAthleteFromCheckInCode(code, athletes, memberships)
      if (!match) {
        setLastResult({
          ok: false,
          message:
            memberships.length > 0
              ? `No athlete matched "${code}". Enter a valid Membership ID, pass code (e.g. MEM-0001) or athlete email.`
              : `No athlete matched "${code}". Enter a valid Athlete ID, pass code (e.g. ATH-0001) or athlete email.`,
        })
        return
      }

      try {
        const existing = attendanceByAthleteId[match.athlete.id]
        await onRecordCheckIn({
          sessionId: session.id,
          athleteId: match.athlete.id,
          status: checkInStatus,
          existingId: existing?.id ?? null,
        })

        setLastResult({
          ok: true,
          athlete: match.athlete,
          membership: match.membership,
          matchedBy: match.matchedBy,
          status: checkInStatus,
        })
        setRecentCheckIns((prev) => [
          {
            id: `${match.athlete.id}-${Date.now()}`,
            athlete: match.athlete,
            status: checkInStatus,
            time: new Date().toISOString(),
            matchedBy: match.matchedBy,
          },
          ...prev.filter((item) => item.athlete.id !== match.athlete.id),
        ])
        setPassInput('')
      } catch (err) {
        setLastResult({
          ok: false,
          message: err?.message || 'Failed to record check-in.',
        })
      }
    },
    [session, athletes, memberships, attendanceByAthleteId, onRecordCheckIn, checkInStatus],
  )

  const startCamera = async () => {
    setCameraError('')
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setCameraError('Camera access is unavailable in this browser. Use the Membership ID entry below.')
      return
    }
    if (typeof window === 'undefined' || !('BarcodeDetector' in window)) {
      setCameraError('Live QR camera decoding is not supported in this browser. Use the Membership ID entry below.')
      return
    }

    try {
      const detector = new window.BarcodeDetector({ formats: ['qr_code'] })
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })
      streamRef.current = stream
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        await videoRef.current.play()
      }
      setCameraActive(true)
      timerRef.current = setInterval(async () => {
        if (!videoRef.current || videoRef.current.readyState < 2) return
        try {
          const codes = await detector.detect(videoRef.current)
          const rawValue = codes?.[0]?.rawValue
          if (rawValue) {
            const nowMs = Date.now()
            if (lastScannedRef.current.code === rawValue && nowMs - lastScannedRef.current.at < 2500) return
            lastScannedRef.current = { code: rawValue, at: nowMs }
            await processCode(rawValue)
          }
        } catch {
          // Ignore transient frame detection errors
        }
      }, 450)
    } catch {
      stopCamera()
      setCameraError('Camera permission denied or unavailable. Use the manual Membership ID entry below.')
    }
  }

  const handleManualSubmit = async (e) => {
    e.preventDefault()
    await processCode(passInput)
  }

  if (!session) return null

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title="QR Attendance Mode"
      description={`${session.title} · ${formatTimeRange(session.start_time, session.end_time)}`}
      footer={
        <div className="flex w-full items-center justify-between gap-3">
          <span className="text-xs text-muted">
            Checked in: <span className="tabular font-semibold text-fg">{checkedInCount}</span>
            {session.capacity ? ` / ${session.capacity}` : ''}
          </span>
          <Button variant="secondary" onClick={onClose}>
            Done
          </Button>
        </div>
      }
    >
      <div className="space-y-5">
        {/* Session + Mode bar */}
        <div className="flex flex-col gap-3 rounded-[var(--radius-control)] border border-line bg-elevated p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent">
              <QrCode size={20} />
            </span>
            <div>
              <p className="text-sm font-semibold text-fg">Attendance check-in active</p>
              <p className="text-xs text-muted">
                {memberships.length > 0
                  ? 'Scan an athlete QR pass or enter their Membership ID / Pass Code.'
                  : 'Scan an athlete QR pass or enter their Athlete ID / Pass Code.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Select
              aria-label="Check-in status"
              value={checkInStatus}
              onChange={(e) => setCheckInStatus(e.target.value)}
              options={[
                { value: 'present', label: 'Mark as Present' },
                { value: 'late', label: 'Mark as Late' },
              ]}
              className="w-40"
            />
            <Button
              variant={cameraActive ? 'danger' : 'secondary'}
              size="md"
              icon={cameraActive ? CameraOff : Camera}
              onClick={cameraActive ? stopCamera : startCamera}
            >
              {cameraActive ? 'Stop cam' : 'Scan QR'}
            </Button>
          </div>
        </div>

        {/* Camera viewport when active */}
        {cameraActive && (
          <div className="overflow-hidden rounded-[var(--radius-control)] border border-accent/40 bg-canvas">
            <video ref={videoRef} className="max-h-56 w-full object-cover" muted playsInline />
            <p className="border-t border-line px-3 py-2 text-center text-xs text-muted">
              Point the athlete&apos;s QR pass at the camera to check them in automatically.
            </p>
          </div>
        )}

        {cameraError && (
          <div className="rounded-[var(--radius-control)] border border-warning/30 bg-warning-soft px-3.5 py-2.5 text-xs text-warning">
            {cameraError}
          </div>
        )}

        {/* Manual fallback / Pass ID form */}
        <form onSubmit={handleManualSubmit} className="flex flex-col gap-2.5 sm:flex-row sm:items-end">
          <Input
            label={memberships.length > 0 ? 'Membership ID or QR Pass Code' : 'Athlete ID or QR Pass Code'}
            icon={Search}
            placeholder={
              memberships.length > 0
                ? 'e.g. MEM-0001, full UUID, CLUBOS:MEM:..., or athlete email'
                : 'e.g. ATH-0001, athlete UUID, CLUBOS:ATH:..., or athlete email'
            }
            value={passInput}
            onChange={(e) => setPassInput(e.target.value)}
            className="flex-1"
            autoFocus
          />
          <Button type="submit" icon={UserCheck} loading={saving} disabled={!passInput.trim()}>
            Check in athlete
          </Button>
        </form>

        {/* Identification feedback */}
        {lastResult && (
          <div
            className={
              lastResult.ok
                ? 'rounded-[var(--radius-control)] border border-success/30 bg-success-soft p-4'
                : 'rounded-[var(--radius-control)] border border-danger/30 bg-danger-soft p-4'
            }
          >
            {lastResult.ok ? (
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-3">
                  <CheckCircle2 size={20} className="shrink-0 text-success" />
                  <AvatarLabel
                    name={lastResult.athlete.full_name}
                    src={lastResult.athlete.avatar_url}
                    secondary={`${teamsById[lastResult.athlete.team_id]?.name ?? humanize(lastResult.athlete.sport)} · Matched via ${lastResult.matchedBy}`}
                  />
                </div>
                <div className="flex items-center gap-2">
                  {lastResult.membership && <Badge status={lastResult.membership.status} />}
                  <Badge status={lastResult.status} dot />
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-2.5 text-xs text-danger">
                <ShieldAlert size={16} className="shrink-0" />
                <span>{lastResult.message}</span>
              </div>
            )}
          </div>
        )}

        {/* Quick demo passes so staff can test or assist athletes without printed QR */}
        {samplePasses.length > 0 && (
          <div className="rounded-[var(--radius-control)] border border-line bg-elevated/60 p-3.5">
            <p className="text-xs font-medium text-muted">
              Quick athlete passes (click to populate or scan in demo mode)
            </p>
            <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
              {samplePasses.map(({ athlete, code }) => {
                const recorded = attendanceByAthleteId[athlete.id]
                return (
                  <button
                    key={athlete.id}
                    type="button"
                    onClick={() => processCode(code)}
                    className="flex cursor-pointer items-center justify-between gap-2 rounded-lg border border-line bg-surface px-3 py-2 text-left transition-colors hover:border-line-strong hover:bg-hover"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium text-fg">{athlete.full_name}</p>
                      <p className="font-mono text-[11px] text-muted">{code}</p>
                    </div>
                    {recorded ? <Badge status={recorded.status} /> : <span className="text-[11px] text-accent">Check in</span>}
                  </button>
                )
              })}
            </div>
          </div>
        )}

        {/* Recent check-ins in this session mode */}
        {recentCheckIns.length > 0 && (
          <div>
            <p className="mb-2 text-xs font-medium text-muted">Recorded this check-in session</p>
            <div className="divide-y divide-line rounded-[var(--radius-control)] border border-line bg-elevated/40">
              {recentCheckIns.map((item) => (
                <div key={item.id} className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                  <AvatarLabel
                    name={item.athlete.full_name}
                    src={item.athlete.avatar_url}
                    secondary={`${item.matchedBy} · ${formatDateTime(item.time)}`}
                    size="xs"
                  />
                  <Badge status={item.status} />
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </Modal>
  )
}
