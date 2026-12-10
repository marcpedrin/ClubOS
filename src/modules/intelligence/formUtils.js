/** Small form helpers shared by the Intelligence modals. */

const pad = (n) => String(n).padStart(2, '0')

/** ISO string -> value for a datetime-local field in the viewer's timezone. */
export function toLocalInput(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** datetime-local value -> ISO UTC string ('' stays null). */
export function fromLocalInput(value) {
  return value ? new Date(value).toISOString() : null
}

/** Date -> value for a date field (local). */
export function toDateInput(value = new Date()) {
  const d = new Date(value)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}
