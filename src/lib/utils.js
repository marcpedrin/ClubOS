/** Shared helpers — OWNED BY DEVELOPER 1. */

/** Join class names, skipping falsy values. `cn('a', cond && 'b')` */
export function cn(...classes) {
  return classes.flat().filter(Boolean).join(' ')
}

/** Build a { [id]: row } lookup map. */
export function indexById(rows = []) {
  const map = {}
  for (const row of rows) map[row.id] = row
  return map
}

/** Group rows by a key or key function. */
export function groupBy(rows = [], key) {
  const fn = typeof key === 'function' ? key : (r) => r[key]
  return rows.reduce((acc, row) => {
    const k = fn(row)
    ;(acc[k] ||= []).push(row)
    return acc
  }, {})
}

export function sumBy(rows = [], key) {
  const fn = typeof key === 'function' ? key : (r) => Number(r[key]) || 0
  return rows.reduce((total, row) => total + fn(row), 0)
}

/** Initials for avatars: "Maya Okafor" -> "MO" */
export function initials(name = '') {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('')
}

/** Capitalise and de-snake: "in_progress" -> "In progress" */
export function humanize(value = '') {
  const text = String(value).replace(/_/g, ' ')
  return text.charAt(0).toUpperCase() + text.slice(1)
}
