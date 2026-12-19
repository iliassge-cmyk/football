import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { CaretRight, Trophy } from '@phosphor-icons/react'
import { useAuth } from '../lib/AuthContext'
import { START_ELO, getElo } from '../lib/elo'

/** The player's rating this month (and all time). Without an account: what the ranking is. */
export default function EloBanner({ userId, className = '' }) {
  const { user } = useAuth()
  const id = userId ?? user?.id
  const [loaded, setLoaded] = useState({ id: null, elo: null })

  useEffect(() => {
    if (!id) return undefined
    let cancelled = false
    getElo(id).then((elo) => !cancelled && setLoaded({ id, elo }))
    return () => {
      cancelled = true
    }
  }, [id])

  const elo = loaded.id === id ? loaded.elo : null
  const month = new Date().toLocaleDateString('en-GB', { month: 'long' })

  return (
    <Link
      to={id ? '/leaderboard/elo' : '/signup'}
      className={`flex items-center gap-4 rounded-2xl border border-amber-glow/40 bg-gradient-to-r from-amber-glow/15 via-orange-glow/10 to-transparent px-4 py-3 transition hover:border-amber-glow ${className}`}
    >
      <Trophy weight="fill" size={34} className="shrink-0 text-amber-glow" />
      {elo ? (
        <>
          <div>
            <p className="font-display text-3xl font-extrabold leading-none text-white">{elo.month.rating} ELO</p>
            <p className="mt-1 text-xs text-white/60">
              {month}
              {elo.month.rank ? ` · #${elo.month.rank} of ${elo.month.of}` : ' · play a ranked challenge to enter'}
            </p>
          </div>
          <div className="ml-auto text-right text-xs text-white/60">
            <p className="font-display text-xl font-bold text-white/90">{elo.all.rating}</p>
            <p>all time</p>
          </div>
        </>
      ) : (
        <>
          <div className="min-w-0 flex-1">
            <p className="font-display text-lg font-bold leading-tight text-white">Monthly ELO ranking</p>
            <p className="text-xs text-white/60">Everybody starts at {START_ELO}. Win points in the daily challenges.</p>
          </div>
          {/* the arrow sits on the right of the card, never alone on its own line (phones) */}
          {!id && <CaretRight weight="bold" size={20} className="shrink-0 text-amber-glow" />}
        </>
      )}
    </Link>
  )
}
