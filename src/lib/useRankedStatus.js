import { useEffect, useState } from 'react'
import { useAuth } from './AuthContext'
import { todayCET } from './challengeApi'
import { getMyRankedAttempt, submitDailyAttempt } from './dailyChallenge'
import { getMyRankedMinefieldAttempt, submitMinefieldAttempt } from './minefieldChallenge'
import { getMyResult } from './elo'
import { loadOwnedRound, roundOwner, saveOwnedRound } from './roundStore'

// A round this account finished in this browser whose result never reached the server (played as a guest just before
// the background account was ready): send it now, so it counts and the card does not say "Not played yet".
function localRound(base, user) {
  const r = loadOwnedRound(base, roundOwner(user), !!user?.is_anonymous)
  return r && r.pendingSync && r.status && r.status !== 'playing' ? r : null
}

function markSent(base, user, r) {
  saveOwnedRound(base, roundOwner(user), { ...r, pendingSync: false })
}

async function top10Played(date, user) {
  if (await getMyRankedAttempt(date)) return true
  const base = `topbin:daily-top10:${date}`
  const r = localRound(base, user)
  if (!r) return false
  await submitDailyAttempt({ challengeDate: date, livesRemaining: r.lives, foundCount: Object.keys(r.found ?? {}).length, completed: r.status === 'won' })
  markSent(base, user, r)
  return true
}

async function minefieldPlayed(date, user) {
  if (await getMyRankedMinefieldAttempt(date)) return true
  const base = `topbin:minefield:${date}`
  const r = localRound(base, user)
  if (!r) return false
  await submitMinefieldAttempt({ challengeDate: date, bombsHit: r.bombsHit, safeFound: r.status === 'won' ? 10 : r.safeAtEnd ?? 0, completed: r.status === 'won' })
  markSent(base, user, r)
  return true
}

const GAMES = {
  guess_the_player: (date, userId) => getMyResult(userId, 'guess_the_player', date).then((r) => r != null),
  triple_challenge: (date, userId) => getMyResult(userId, 'triple_challenge', date).then((r) => r != null),
  daily_top10: (date, userId, user) => top10Played(date, user).catch(() => false),
  minefield: (date, userId, user) => minefieldPlayed(date, user).catch(() => false),
}

/** { guess_the_player: true/false, ... } for today. */
export async function getPlayedToday(userId) {
  const today = todayCET()
  const entries = await Promise.all(Object.entries(GAMES).map(async ([game, played]) => [game, await played(today, userId, { id: userId })]))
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
    Promise.all(Object.entries(GAMES).map(async ([game, played]) => [game, { playedToday: await played(today, user.id, user) }]))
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
