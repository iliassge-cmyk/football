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

let visited = false
/** Once per page load, at app start. */
export function trackVisit() {
  if (visited) return
  visited = true
  send('visit')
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
