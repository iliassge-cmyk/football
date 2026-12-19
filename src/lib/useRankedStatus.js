import { useEffect, useState } from 'react'
import { useAuth } from './AuthContext'
import { todayCET } from './challengeApi'
import { getMyRankedAttempt } from './dailyChallenge'
import { getMyRankedMinefieldAttempt } from './minefieldChallenge'
import { getMyResult } from './elo'

const GAMES = {
  guess_the_player: (date, userId) => getMyResult(userId, 'guess_the_player', date).then((r) => r != null),
  triple_challenge: (date, userId) => getMyResult(userId, 'triple_challenge', date).then((r) => r != null),
  daily_top10: (date) => getMyRankedAttempt(date).then((a) => !!a),
  minefield: (date) => getMyRankedMinefieldAttempt(date).then((a) => !!a),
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
