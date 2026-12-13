import { useParams, Navigate, Link } from 'react-router-dom'
import HigherLowerGame from '../components/HigherLowerGame'
import PlayerIdentity from '../components/PlayerIdentity'
import { Crest } from '../components/Visuals'
import GuessTheYear from '../components/GuessTheYear'
import players from '../data/players.json'
import transfers from '../data/transfers.json'

const eur = (n) => `€${(n / 1_000_000).toFixed(2)}M`
const wholeNumber = (label) => (n) => `${Math.round(n).toLocaleString('en-US')} ${label}`

// players.json's `position` is free text, not a strict enum (mixes "GK",
// "Keeper", "Goalkeeper", lowercase variants, ...) - match loosely rather
// than by exact string so this doesn't silently miss half the keepers.
const isGoalkeeper = (p) => /keeper|goalkeeper|\bgk\b/i.test(p.position || '')
const isRetired = (p) => p.status === 'retired' || /\(retired\)\s*$/i.test(p.club || '') // players.json: status "retired" (the old "(retired)" suffix is still understood)

// Who is in the duels: nobody obscure. Market value of at least MIN_VALUE_EUR for active players (retired legends have no market
// value, so for them only the stat minimum counts), and at least MIN_STAT goals / assists in the goal and assist duels.
const MIN_VALUE_EUR = 12_000_000
const MIN_STAT = 5
// retired players from the deeper pool (tier "deep": solid club players, no legends) stay out of the duels
const wellKnown = (p) => (isRetired(p) ? p.tier !== 'deep' : Number.isFinite(p.market_value_eur) && p.market_value_eur >= MIN_VALUE_EUR)

const SCORING_NOTE =
  "Every correct guess adds one to your streak. One wrong guess ends the run - your best streak is what counts on the leaderboard."

const DUEL_CONFIGS = {
  'goal-duel': {
    gameType: 'goal_duel',
    title: 'Goal Duel',
    // Goalkeepers excluded: near-universally 0 career goals, making every
    // duel against one a non-contest rather than a real trivia question.
    dataset: players.filter((p) => Number.isFinite(p.career_goals) && p.career_goals >= MIN_STAT && !isGoalkeeper(p) && wellKnown(p)),
    attribute: 'career_goals',
    formatValue: wholeNumber('goals'),
    renderIdentity: (p) => <PlayerIdentity name={p.name} club={p.club} nationality={p.nationality} />,
    intro: {
      title: 'Goal Duel',
      body: (
        <>
          <p>Two players, one stat: career goals. Guess whether the next player scored more or fewer than the one shown.</p>
          <p>{SCORING_NOTE}</p>
        </>
      ),
    },
  },
  'market-value': {
    gameType: 'market_value_duel',
    title: 'Market Value Duel',
    hint: 'Market value estimate, as of Summer 2026',
    dataset: players.filter((p) => Number.isFinite(p.market_value_eur) && p.market_value_eur >= MIN_VALUE_EUR),
    attribute: 'market_value_eur',
    formatValue: eur,
    renderIdentity: (p) => <PlayerIdentity name={p.name} club={p.club} nationality={p.nationality} />,
    intro: {
      title: 'Market Value Duel',
      body: (
        <>
          <p>Guess whether the next player's market value is higher or lower than the one shown.</p>
          <p>{SCORING_NOTE}</p>
        </>
      ),
    },
  },
  'assist-duel': {
    gameType: 'assist_duel',
    title: 'Assist Duel',
    // Goalkeepers excluded: near-universally 0 career assists, making every
    // duel against one a non-contest rather than a real trivia question.
    dataset: players.filter((p) => Number.isFinite(p.career_assists) && p.career_assists >= MIN_STAT && !isGoalkeeper(p) && wellKnown(p)),
    attribute: 'career_assists',
    formatValue: wholeNumber('assists'),
    renderIdentity: (p) => <PlayerIdentity name={p.name} club={p.club} nationality={p.nationality} />,
    intro: {
      title: 'Assist Duel',
      body: (
        <>
          <p>Guess whether the next player has more or fewer career assists than the one shown.</p>
          <p>{SCORING_NOTE}</p>
        </>
      ),
    },
  },
  'transfer-duel': {
    gameType: 'transfer_duel',
    title: 'Transfer Duel',
    dataset: transfers.filter((t) => Number.isFinite(t.fee_eur)),
    attribute: 'fee_eur',
    formatValue: eur,
    renderIdentity: (t) => (
      <div className="text-center">
        <p className="font-display text-lg font-semibold text-white leading-tight">{t.player_name}</p>
        <p className="mt-2 flex items-center justify-center gap-2">
          <Crest club={t.from_club} className="h-9 w-9" />
          <span className="text-white/30">→</span>
          <Crest club={t.to_club} className="h-9 w-9" />
        </p>
        <p className="mt-1 text-sm text-white/60">
          {t.from_club} → {t.to_club}
        </p>
        <p className="text-xs text-white/40">{t.year}</p>
      </div>
    ),
    intro: {
      title: 'Transfer Duel',
      body: (
        <>
          <p>Guess whether the next transfer's fee was higher or lower than the one shown.</p>
          <p>{SCORING_NOTE}</p>
        </>
      ),
    },
  },
}

// The four duels are one game, "Higher or Lower": the player picks what is compared. Each keeps its own address and leaderboard.
const DUEL_TABS = [
  ['market-value', 'Value'],
  ['transfer-duel', 'Transfers'],
  ['goal-duel', 'Goals'],
  ['assist-duel', 'Assists'],
]

export default function GamePage() {
  const { slug } = useParams()

  if (slug === 'guess-the-year') return <GuessTheYear />

  const config = DUEL_CONFIGS[slug]
  if (!config) return <Navigate to="/" replace />

  return (
    <div>
      <div className="mx-auto mb-5 max-w-3xl">
        <h1 className="mb-3 text-center font-display text-3xl font-bold text-white">Higher or Lower</h1>
        <nav className="grid grid-cols-4 gap-1 rounded-2xl bg-white/5 p-1" aria-label="What to compare">
          {DUEL_TABS.map(([to, label]) => (
            <Link
              key={to}
              to={`/game/${to}`}
              replace
              className={`rounded-xl px-1 py-2 text-center text-xs font-semibold transition sm:text-sm ${to === slug ? 'bg-orange-glow text-ink-950' : 'text-white/70 hover:bg-white/10'}`}
            >
              {label}
            </Link>
          ))}
        </nav>
      </div>
      <HigherLowerGame key={slug} {...config} />
    </div>
  )
}
