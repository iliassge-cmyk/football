import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { TrendDown, TrendUp } from '@phosphor-icons/react'
import { useAuth } from '../lib/AuthContext'
import { getElo } from '../lib/elo'

/** What a finished ranked challenge is worth: "+34 ELO" and the new monthly rating. */
export default function EloResult({ delta }) {
  const { user } = useAuth()
  const [elo, setElo] = useState(null)

  useEffect(() => {
    if (!user) return undefined
    let cancelled = false
    // a short wait, so the result that was just sent is already counted
    const t = setTimeout(() => getElo(user.id).then((e) => !cancelled && setElo(e)), 1500)
    return () => {
      cancelled = true
      clearTimeout(t)
    }
  }, [user])

  const up = delta >= 0
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.8 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ type: 'spring', delay: 0.2 }}
      className={`mx-auto mt-4 max-w-xs rounded-2xl border p-3 text-center ${up ? 'border-emerald-500/50 bg-emerald-500/10' : 'border-red-500/50 bg-red-500/10'}`}
    >
      <p className={`flex items-center justify-center gap-2 font-display text-4xl font-extrabold ${up ? 'text-emerald-400' : 'text-red-400'}`}>
        {up ? <TrendUp weight="bold" /> : <TrendDown weight="bold" />}
        {up ? '+' : ''}
        {delta} ELO
      </p>
      {user ? (
        <Link to="/leaderboard/elo" className="mt-1 block text-sm text-white/70 hover:text-white">
          {elo ? `This month: ${elo.month.rating} ELO${elo.month.rank ? ` · #${elo.month.rank}` : ''} →` : 'See the ranking →'}
        </Link>
      ) : (
        <Link to="/signup" className="mt-1 block text-sm text-white/70 underline underline-offset-2 hover:text-white">
          Sign up free to collect your ELO
        </Link>
      )}
    </motion.div>
  )
}
