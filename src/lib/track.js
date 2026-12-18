import { supabase } from './supabaseClient'

// Where do visitors come from, do they finish a game, do they share it? Cookieless: nothing is stored on the device and no id is sent.
// The origin is read once from the landing URL (?utm_source=instagram ...) or the referrer and kept in memory for this page load only.
// Rows go to public.site_events (insert only); the daily summary is the view public.site_funnel in the Supabase dashboard.

const ON = import.meta.env.PROD && typeof window !== 'undefined' && !/^(localhost|127\.|\[::1\])/.test(window.location.hostname) // local preview builds do not count
const OWN_HOSTS = /(^|\.)topbingames\.com$|(^|\.)topbin\.app$|netlify\.app$|localhost/

function landing() {
  if (typeof window === 'undefined') return {}
  const q = new URLSearchParams(window.location.search)
  const cut = (v, n) => (v ? String(v).toLowerCase().slice(0, n) : null)
  let ref = null
  try { ref = document.referrer ? new URL(document.referrer).hostname.replace(/^www\./, '') : null } catch { ref = null }
  if (ref && OWN_HOSTS.test(ref)) ref = null
  return {
    source: cut(q.get('utm_source') ?? q.get('ref'), 40),
    medium: cut(q.get('utm_medium'), 40),
    campaign: cut(q.get('utm_campaign'), 60),
    referrer_host: cut(ref, 80),
  }
}
const ORIGIN = landing()

function send(event, extra = {}) {
  if (!ON || !supabase) return
  const path = window.location.pathname.slice(0, 120)
  supabase.from('site_events').insert({ event, path, ...ORIGIN, ...extra }).then(() => {}, () => {})
}

// ---- time on page (cookieless) ---------------------------------------------------------------------------------------------------------------
// Counts only the seconds a page is really visible. When the visitor moves to another page of the app, hides the tab or leaves, one 'time' row
// (path + seconds) is sent with fetch keepalive, so it also arrives while the page is closing. No id: rows of one visitor cannot be linked.
const SB_URL = import.meta.env.VITE_SUPABASE_URL
const SB_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY
let segPath = null // page being timed
let segMs = 0 // visible time collected on it so far
let shownAt = null // when it last became visible (null while hidden)

function flushTime() {
  if (shownAt !== null) { segMs += Date.now() - shownAt; shownAt = document.visibilityState === 'visible' ? Date.now() : null }
  const secs = Math.min(3600, Math.round(segMs / 1000))
  segMs = 0
  if (!ON || !SB_URL || !SB_KEY || !segPath || secs < 1) return
  try {
    fetch(`${SB_URL}/rest/v1/site_events`, {
      method: 'POST',
      keepalive: true,
      headers: { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}`, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
      body: JSON.stringify({ event: 'time', path: segPath, seconds: secs, ...ORIGIN }),
    }).catch(() => {})
  } catch { /* never disturb the visitor */ }
}

function onRoute() {
  const p = window.location.pathname.slice(0, 120)
  if (p === segPath) return
  flushTime()
  segPath = p
  segMs = 0
  shownAt = document.visibilityState === 'visible' ? Date.now() : null
}

function startTimer() {
  if (typeof window === 'undefined') return
  for (const fn of ['pushState', 'replaceState']) {
    const orig = history[fn]
    history[fn] = function (...a) { const r = orig.apply(this, a); setTimeout(onRoute, 0); return r }
  }
  window.addEventListener('popstate', onRoute)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flushTime()
    else if (shownAt === null) shownAt = Date.now()
  })
  window.addEventListener('pagehide', flushTime)
  onRoute()
}

let visited = false
/** Once per page load, at app start. */
export function trackVisit() {
  if (visited) return
  visited = true
  send('visit')
  startTimer()
}

const finished = new Set()
/** A finished game (its result screen is shown), once per game and page load. */
export function trackPlay(game) {
  if (finished.has(game)) return
  finished.add(game)
  send('play', { game: String(game).slice(0, 40) })
}

/** The share button was used. */
export const trackShare = (game) => send('share', { game: String(game).slice(0, 40) })

/** A link to share: the page plus where the click will have come from (utm_source=share, the game as medium). */
export function shareUrl(url, game) {
  try {
    const u = new URL(url, window.location.origin)
    u.searchParams.set('utm_source', 'share')
    u.searchParams.set('utm_medium', slug(game))
    return u.toString()
  } catch {
    return url
  }
}
export const slug = (s) => String(s).toLowerCase().replace(/#\d+/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40)
