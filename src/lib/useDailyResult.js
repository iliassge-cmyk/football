import { useEffect, useState } from 'react'
import { useAuth } from './AuthContext'
import { getMyResult, saveResult } from './elo'

/**
 * Saves the result of a daily game for signed-in players (once a day).
 * Returns { earlier, saved }: `earlier` is the score already stored for today (e.g. played on another device).
 */
export function useDailyResult(game, date, finished, score) {
  const { user } = useAuth()
  const [stored, setStored] = useState({ key: null, score: undefined })
  const key = user ? `${user.id}:${game}:${date}` : null
  const current = stored.key === key ? stored.score : undefined

  useEffect(() => {
    if (!key) return undefined
    let cancelled = false
    getMyResult(user.id, game, date).then((s) => !cancelled && setStored({ key, score: s }))
    return () => {
      cancelled = true
    }
  }, [key, user, game, date])

  useEffect(() => {
    if (!key || !finished || current !== null) return
    saveResult(user.id, game, date, score)
      .then(() => setStored({ key, score }))
      .catch((err) => console.error('saveResult failed:', err))
  }, [key, finished, current, user, game, date, score])

  return { earlier: typeof current === 'number' ? current : null, saved: typeof current === 'number' }
}
