import { lazy } from 'react'

// After every deploy the page files get new names. A tab that was opened before the deploy still asks for the old names,
// gets the HTML page instead and used to end on an empty screen (2026-12-20). Then: load the page once more, which brings
// the new names. The time stamp stops an endless reload loop if something else is broken.
const KEY = 'topbin:reloaded-at'

export function reloadOnce() {
  const last = Number(sessionStorage.getItem(KEY) || 0)
  if (Date.now() - last < 15000) return false
  sessionStorage.setItem(KEY, String(Date.now()))
  window.location.reload()
  return true
}

/** React.lazy that reloads the page once when the file of a page is gone (new deploy). */
export function lazyRetry(load) {
  return lazy(() =>
    load().catch((err) => {
      if (reloadOnce()) return new Promise(() => {}) // the page reloads, show "Loading…" until then
      throw err
    }),
  )
}
