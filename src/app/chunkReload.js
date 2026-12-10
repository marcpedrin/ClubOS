/**
 * Self-healing after a deployment. OWNED BY DEVELOPER 1.
 *
 * Every deploy renames the app's JS files. A browser tab that was open before the deploy still points at the
 * old names, so the next lazy-loaded screen fails with "Failed to fetch dynamically imported module".
 * Reloading fetches the new index and fixes it. We reload at most once per 30 seconds so a genuine outage
 * can never cause a reload loop.
 */
const KEY = 'clubos-chunk-reload-at'

export const isChunkError = (err) =>
  /dynamically imported module|importing a module script failed|error loading dynamically imported module|Unable to preload CSS/i.test(
    String(err?.message ?? err),
  )

/** Reload once if we haven't just done so. Returns true when a reload was started. */
export function reloadOnce() {
  try {
    const last = Number(window.sessionStorage.getItem(KEY) ?? 0)
    if (Date.now() - last < 30000) return false
    window.sessionStorage.setItem(KEY, String(Date.now()))
  } catch {
    // sessionStorage unavailable: reload anyway, but only the first time this page load
    if (window.__clubosReloaded) return false
    window.__clubosReloaded = true
  }
  window.location.reload()
  return true
}

/** Vite fires this when a lazy chunk's preload fails. */
export function installChunkRecovery() {
  window.addEventListener('vite:preloadError', (event) => {
    event.preventDefault()
    reloadOnce()
  })
}
