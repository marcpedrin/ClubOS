/**
 * Shared formatters — OWNED BY DEVELOPER 1.
 * Always format dates, times, money and numbers through these so every module reads the same.
 */
const LOCALE = 'en-GB'

const dateFmt = new Intl.DateTimeFormat(LOCALE, { day: 'numeric', month: 'short', year: 'numeric' })
const shortDateFmt = new Intl.DateTimeFormat(LOCALE, { day: 'numeric', month: 'short' })
const timeFmt = new Intl.DateTimeFormat(LOCALE, { hour: '2-digit', minute: '2-digit' })
const weekdayFmt = new Intl.DateTimeFormat(LOCALE, { weekday: 'short', day: 'numeric', month: 'short' })
const numberFmt = new Intl.NumberFormat(LOCALE)

const toDate = (value) => (value instanceof Date ? value : new Date(value))

/** 10 Dec 2026 */
export const formatDate = (value) => (value ? dateFmt.format(toDate(value)) : '—')
/** 10 Dec */
export const formatShortDate = (value) => (value ? shortDateFmt.format(toDate(value)) : '—')
/** Thu 10 Dec */
export const formatWeekday = (value) => (value ? weekdayFmt.format(toDate(value)) : '—')
/** 09:30 */
export const formatTime = (value) => (value ? timeFmt.format(toDate(value)) : '—')
/** 09:30 – 11:00 */
export const formatTimeRange = (start, end) => `${formatTime(start)} – ${formatTime(end)}`
/** Thu 10 Dec · 09:30 */
export const formatDateTime = (value) => (value ? `${formatWeekday(value)} · ${formatTime(value)}` : '—')

/** £1,250 */
export function formatCurrency(amount, currency = 'GBP', { decimals = 0 } = {}) {
  if (amount == null || Number.isNaN(Number(amount))) return '—'
  return new Intl.NumberFormat(LOCALE, {
    style: 'currency',
    currency,
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(Number(amount))
}

/** Axis-friendly money: £12.5k, £950 */
export function formatCompactCurrency(amount, currency = 'GBP') {
  if (amount == null || Number.isNaN(Number(amount))) return '—'
  return new Intl.NumberFormat(LOCALE, { style: 'currency', currency, notation: 'compact', maximumFractionDigits: 1 }).format(Number(amount))
}

/** 1,250 */
export const formatNumber = (value) => (value == null ? '—' : numberFmt.format(value))

/** 0.873 -> "87%" */
export const formatPercent = (ratio, decimals = 0) =>
  ratio == null || Number.isNaN(ratio) ? '—' : `${(ratio * 100).toFixed(decimals)}%`

/** "3 days ago", "in 2 hours" */
export function formatRelative(value) {
  if (!value) return '—'
  const diffMs = toDate(value).getTime() - Date.now()
  const rtf = new Intl.RelativeTimeFormat(LOCALE, { numeric: 'auto' })
  const minutes = Math.round(diffMs / 60000)
  if (Math.abs(minutes) < 60) return rtf.format(minutes, 'minute')
  const hours = Math.round(minutes / 60)
  if (Math.abs(hours) < 24) return rtf.format(hours, 'hour')
  const days = Math.round(hours / 24)
  if (Math.abs(days) < 30) return rtf.format(days, 'day')
  return formatDate(value)
}
