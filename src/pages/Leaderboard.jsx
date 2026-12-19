import { useEffect, useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import { Lightning } from '@phosphor-icons/react'
import { useAuth } from '../lib/AuthContext'
import { isBackendConfigured } from '../lib/supabaseClient'
import LeaderboardTable from '../components/LeaderboardTable'
import { getDuelLeaderboard } from '../lib/leaderboard'
import { RUN_LABELS } from '../lib/gameLabels'

// Best-run leaderboards of the endless games. The daily games have no own table any more: they count for the ELO ranking.

const runCell = (value) =>
  value > 0 ? (
    <span className="inline-flex items-center gap-1 text-amber-glow">
      <Lightning weight="fill" /> {value}
    </span>
  ) : (
    '-'
  )

export default function Leaderboard() {
  const { game } = useParams()
  if (!RUN_LABELS[game]) return <Navigate to="/leaderboard/elo" replace />
  return <RunLeaderboard game={game} />
}

function RunLeaderboard({ game }) {
  const navigate = useNavigate()
  const { user } = useAuth()
  const [friendsOnly, setFriendsOnly] = useState(false)
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    getDuelLeaderboard(game, { friendsOnly })
      .then((data) => !cancelled && setRows(data))
      .finally(() => !cancelled && setLoading(false))
    return () => {
      cancelled = true
    }
  }, [game, friendsOnly])

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold text-white">{RUN_LABELS[game]}</h1>
          <p className="text-sm text-white/50">Global leaderboard</p>
        </div>
        <select
          value={game}
          onChange={(e) => navigate(`/leaderboard/${e.target.value}`)}
          className="rounded-xl border border-white/15 bg-white/[0.05] px-3 py-2 text-sm text-white"
        >
          <option value="elo" className="bg-ink-900">
            ELO Ranking
          </option>
          {Object.entries(RUN_LABELS).map(([key, name]) => (
            <option key={key} value={key} className="bg-ink-900">
              {name}
            </option>
          ))}
        </select>
      </div>

      <p className="mb-4 text-xs text-white/40">Your record is your best run: the most right answers in a row in a single round. Every new round starts at zero.</p>

      <label className="mb-4 flex items-center gap-2 text-sm text-white/70">
        <input type="checkbox" disabled={!user} checked={friendsOnly} onChange={(e) => setFriendsOnly(e.target.checked)} className="accent-orange-glow" />
        Friends only
        {!user && <span className="text-white/40">(log in to use this)</span>}
      </label>

      {!isBackendConfigured ? (
        <p className="py-6 text-center text-sm text-white/60">Leaderboards need a connected Supabase project.</p>
      ) : loading ? (
        <p className="py-6 text-center text-sm text-white/60">Loading…</p>
      ) : (
        <LeaderboardTable rows={rows} columns={[{ key: 'streak', label: 'Best run', render: (r) => runCell(r.streak) }]} emptyLabel="No runs yet." />
      )}
    </div>
  )
}
