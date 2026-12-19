import { useEffect, useState } from 'react'
import { useAuth } from './AuthContext'
import { getMyResult, saveResult } from './elo'

/**
 * Saves the result of a daily game for signed-in players (once a day).
 * Returns { earlier, earlierRounds, saved }: `earlier` is the score already stored for today (e.g. played on another device).
 * `rounds` (Guess the Player): the points of every round, so the ELO can count each player on its own.
 */
export function useDailyResult(game, date, finished, score, rounds) {
  const { user } = useAuth()
  const [stored, setStored] = useState({ key: null, result: undefined })
  const key = user ? `${user.id}:${game}:${date}` : null
  const current = stored.key === key ? stored.result : undefined
  const roundsKey = rounds ? rounds.join(',') : ''

  useEffect(() => {
    if (!key) return undefined
    let cancelled = false
    getMyResult(user.id, game, date).then((r) => !cancelled && setStored({ key, result: r }))
    return () => {
      cancelled = true
    }
  }, [key, user, game, date])

  useEffect(() => {
    if (!key || !finished || current !== null) return
    const r = roundsKey ? roundsKey.split(',').map(Number) : undefined
    saveResult(user.id, game, date, score, r)
      .then(() => setStored({ key, result: { score, rounds: r ?? null } }))
      .catch((err) => console.error('saveResult failed:', err))
  }, [key, finished, current, user, game, date, score, roundsKey])

  return { earlier: current ? current.score : null, earlierRounds: current ? current.rounds : null, saved: !!current }
}
