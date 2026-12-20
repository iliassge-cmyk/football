import { useEffect, useState } from 'react'
import { useAuth } from './AuthContext'
import { todayCET } from './challengeApi'
import { getMyRankedAttempt, submitDailyAttempt } from './dailyChallenge'
import { getMyRankedMinefieldAttempt, submitMinefieldAttempt } from './minefieldChallenge'
import { getMyResult } from './elo'

// A round finished in this browser before it had an account (as a guest, or before the background account was ready)
// is only stored locally. 2026-12-20: send it now, so it counts and the card does not say "Not played yet".
function localRound(key) {
  try {
    const r = JSON.parse(localStorage.getItem(key) || 'null')
    return r && r.status && r.status !== 'playing' ? r : null
  } catch {
    return null
  }
}

async function top10Played(date) {
  if (await getMyRankedAttempt(date)) return true
  const r = localRound(`topbin:daily-top10:${date}`)
  if (!r) return false
  await submitDailyAttempt({ challengeDate: date, livesRemaining: r.lives, foundCount: Object.keys(r.found ?? {}).length, completed: r.status === 'won' })
  return true
}

async function minefieldPlayed(date) {
  if (await getMyRankedMinefieldAttempt(date)) return true
  const r = localRound(`topbin:minefield:${date}`)
  if (!r) return false
  await submitMinefieldAttempt({ challengeDate: date, bombsHit: r.bombsHit, safeFound: r.status === 'won' ? 10 : r.safeAtEnd ?? 0, completed: r.status === 'won' })
  return true
}

const GAMES = {
  guess_the_player: (date, userId) => getMyResult(userId, 'guess_the_player', date).then((r) => r != null),
  triple_challenge: (date, userId) => getMyResult(userId, 'triple_challenge', date).then((r) => r != null),
  daily_top10: (date) => top10Played(date).catch(() => false),
  minefield: (date) => minefieldPlayed(date).catch(() => false),
}

/** { guess_the_player: true/false, ... } for today. */
export async function getPlayedToday(userId) {
  const today = todayCET()
  const entries = await Promise.all(Object.entries(GAMES).map(async ([game, played]) => [game, await played(today, userId)]))
  return Object.fromEntries(entries)
}

/**
 * For the signed-in user: per ranked daily game whether today's challenge was already played.
 * Returns { guess_the_player: { playedToday }, ... }, or null while loading / for guests / on errors (the cards then show no status).
 */
export function useRankedStatus() {
  const { user } = useAuth()
  const [result, setResult] = useState(null) // { userId, value } - tagged with the user so a stale result is never shown after a log-out/in

  useEffect(() => {
    if (!user) return undefined
    let cancelled = false
    const today = todayCET()
    Promise.all(Object.entries(GAMES).map(async ([game, played]) => [game, { playedToday: await played(today, user.id) }]))
      .then((entries) => {
        if (!cancelled) setResult({ userId: user.id, value: Object.fromEntries(entries) })
      })
      .catch(() => {
        /* no status shown */
      })
    return () => {
      cancelled = true
    }
  }, [user])

  return user && result?.userId === user.id ? result.value : null
}
