import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/AuthContext'
import { getEloTable } from '../lib/elo'
import { getFriendIds } from '../lib/leaderboard'
import { GAME_LABELS } from '../lib/gameLabels'
import LeaderboardTable from '../components/LeaderboardTable'
import EloBanner from '../components/EloBanner'

const RULES = [
  ['Daily Top 10', 'All 10 without a mistake +50 · 7 of 10 +26 · nothing −30'],
  ['Minefield', 'Cleared without a bomb +50 · every bomb −10'],
  ['Triple Challenge', '9 of 9 points +50 · 6 points +23 · 0 points −30'],
  ['Guess the Player', '12 of 12 points +50 · 6 points +10 · 0 points −30'],
]

export default function EloLeaderboard() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const [scope, setScope] = useState('month')
  const [friendsOnly, setFriendsOnly] = useState(false)
  const [result, setResult] = useState({ key: null, rows: null })
  const key = `${scope}:${friendsOnly}`
  const loading = result.key !== key

  useEffect(() => {
    let cancelled = false
    async function load() {
      let rows = await getEloTable(scope)
      if (rows && friendsOnly) {
        const ids = new Set(await getFriendIds())
        rows = rows.filter((r) => ids.has(r.userId)).map((r, i) => ({ ...r, rank: i + 1 }))
      }
      if (!cancelled) setResult({ key: `${scope}:${friendsOnly}`, rows: rows?.slice(0, 100) ?? null })
    }
    load()
    return () => {
      cancelled = true
    }
  }, [scope, friendsOnly])

  const month = new Date().toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })
  const tab = (value, label) => (
    <button
      onClick={() => setScope(value)}
      className={`flex-1 rounded-xl px-3 py-2 text-sm font-semibold transition ${scope === value ? 'bg-orange-glow text-ink-950' : 'text-white/70 hover:bg-white/10'}`}
    >
      {label}
    </button>
  )

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold text-white">ELO Ranking</h1>
          <p className="text-sm text-white/50">{scope === 'month' ? `${month} · starts again on the 1st` : 'Since the beginning'}</p>
        </div>
        <select value="elo" onChange={(e) => navigate(`/leaderboard/${e.target.value}`)} className="rounded-xl border border-white/15 bg-white/[0.05] px-3 py-2 text-sm text-white">
          <option value="elo" className="bg-ink-900">
            ELO Ranking
          </option>
          {Object.entries(GAME_LABELS).map(([k, name]) => (
            <option key={k} value={k} className="bg-ink-900">
              {name}
            </option>
          ))}
        </select>
      </div>

      {user && <EloBanner className="mb-4" />}

      <div className="mb-4 flex gap-1 rounded-2xl bg-white/5 p-1">
        {tab('month', 'This month')}
        {tab('all', 'All time')}
      </div>

      <label className="mb-4 flex items-center gap-2 text-sm text-white/70">
        <input type="checkbox" disabled={!user} checked={friendsOnly} onChange={(e) => setFriendsOnly(e.target.checked)} className="accent-orange-glow" />
        Friends only
        {!user && <span className="text-white/40">(log in to use this)</span>}
      </label>

      {loading ? (
        <p className="py-6 text-center text-sm text-white/60">Loading…</p>
      ) : result.rows === null ? (
        <p className="py-6 text-center text-sm text-white/60">The ELO ranking is starting soon.</p>
      ) : (
        <LeaderboardTable
          rows={result.rows}
          columns={[
            { key: 'rating', label: 'ELO', render: (r) => <span className="font-bold text-amber-glow">{r.rating}</span> },
            { key: 'games', label: 'Played' },
          ]}
          emptyLabel="Nobody has played yet this month. Be the first."
        />
      )}

      <div className="glass-card mt-6 rounded-2xl p-4 text-sm">
        <h2 className="font-display text-lg font-bold text-white">How you win ELO</h2>
        <p className="mt-1 text-white/60">Everybody starts at 400. Only the challenge of the day counts, once per game.</p>
        <dl className="mt-3 space-y-2">
          {RULES.map(([game, rule]) => (
            <div key={game}>
              <dt className="font-semibold text-white/90">{game}</dt>
              <dd className="text-white/60">{rule}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  )
}
