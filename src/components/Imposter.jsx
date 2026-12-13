import { useState } from 'react'
import { motion } from 'framer-motion'
import { CaretLeft, CaretRight, Detective, Eye, EyeSlash, SoccerBall } from '@phosphor-icons/react'
import PlayerIdentity from './PlayerIdentity'
import { similarPlayer } from '../lib/similarPlayer'
import players from '../data/players.json'
import { CLUB_LEAGUE, LEAGUE_OPTIONS } from '../lib/leagues'
import { useScrollTopOnChange } from '../lib/mobileScroll'

const MIN_PLAYERS = 3
const MAX_PLAYERS = 12
// Recognizable-enough that a one-word association is actually playable -
// this app's occasional obscure historical additions (no market value set)
// are naturally excluded by this filter too.
const PLAYER_POOL = players.filter((p) => Number.isFinite(p.market_value_eur) && p.market_value_eur >= 30_000_000)
// A single league is a smaller world, so the market value minimum is lower there.
const LEAGUE_MIN_VALUE = 10_000_000
const POOLS = Object.fromEntries(
  LEAGUE_OPTIONS.map((o) => [
    o.id,
    o.id === 'all'
      ? PLAYER_POOL
      : players.filter((p) => CLUB_LEAGUE[p.club] === o.id && Number.isFinite(p.market_value_eur) && p.market_value_eur >= LEAGUE_MIN_VALUE),
  ])
)
const LEAGUE_KEY = 'topbin-imposter-league'
function readLeague() {
  try {
    const v = localStorage.getItem(LEAGUE_KEY)
    return POOLS[v] ? v : 'all'
  } catch {
    return 'all'
  }
}

function randomFrom(arr) {
  return arr[Math.floor(Math.random() * arr.length)]
}

// Fair randomness: plain Math.random() lets one person be imposter five times in a row (or never).
// - the imposter is drawn with weights: whoever has been imposter less often is more likely, and the last imposter is unlikely again
// - the secret player is never one of the last SEEN_LIMIT shown on this device (remembered between sessions)
const SEEN_KEY = 'topbin-imposter-seen'
const SEEN_LIMIT = 150
function readSeen(key) {
  try {
    const v = JSON.parse(localStorage.getItem(key) ?? '[]')
    return Array.isArray(v) ? v : []
  } catch {
    return []
  }
}
function pickSecretPlayer(leagueId) {
  const pool = POOLS[leagueId] ?? PLAYER_POOL
  // each selection remembers its own recent players, at most 60% of its pool, so smaller leagues never run dry
  const key = `${SEEN_KEY}-${leagueId}`
  const limit = Math.min(SEEN_LIMIT, Math.floor(pool.length * 0.6))
  const seen = readSeen(key)
  const fresh = pool.filter((p) => !seen.includes(p.id))
  const player = randomFrom(fresh.length ? fresh : pool)
  try {
    localStorage.setItem(key, JSON.stringify([...seen.filter((id) => id !== player.id), player.id].slice(-limit)))
  } catch {
    // private mode: just no memory between sessions
  }
  return player
}
/** The footballer everybody gets, and the similar one only the Imposter gets. */
function dealPlayers(leagueId) {
  const secret = pickSecretPlayer(leagueId)
  return { secret, decoy: similarPlayer(secret, POOLS[leagueId] ?? PLAYER_POOL) }
}
function pickImposter(counts, last) {
  const min = Math.min(...counts)
  const weights = counts.map((c, i) => 2 ** -(c - min) * (i === last ? 0.15 : 1))
  let r = Math.random() * weights.reduce((a, b) => a + b, 0)
  for (let i = 0; i < weights.length; i++) {
    r -= weights[i]
    if (r < 0) return i
  }
  return weights.length - 1
}

export default function Imposter() {
  const [phase, setPhase] = useState('setup') // setup | reveal | done
  const [count, setCount] = useState(4)
  const [leagueId, setLeagueId] = useState(readLeague)
  const [names, setNames] = useState(['', '', '', ''])
  const [participants, setParticipants] = useState([])
  const [deal, setDeal] = useState(null) // { secret, decoy }
  const [imposterIndex, setImposterIndex] = useState(null)
  const [imposterCounts, setImposterCounts] = useState([])
  const [turnIndex, setTurnIndex] = useState(0)
  const [cardStage, setCardStage] = useState('pass') // pass | faceDown | revealed
  const [answerRevealed, setAnswerRevealed] = useState(false)
  useScrollTopOnChange(`${phase}:${turnIndex}`)

  function setCountAndResize(n) {
    const clamped = Math.max(MIN_PLAYERS, Math.min(MAX_PLAYERS, n))
    setCount(clamped)
    setNames((prev) => {
      const next = prev.slice(0, clamped)
      while (next.length < clamped) next.push('')
      return next
    })
  }

  function startGame() {
    const finalNames = names.map((n, i) => n.trim() || `Player ${i + 1}`)
    // same group of people as the last game -> keep their imposter history, otherwise start fresh
    const sameGroup = finalNames.length === participants.length && finalNames.every((n, i) => n === participants[i])
    const counts = sameGroup && imposterCounts.length === finalNames.length ? imposterCounts : finalNames.map(() => 0)
    const pick = pickImposter(counts, sameGroup ? imposterIndex : null)
    setParticipants(finalNames)
    setDeal(dealPlayers(leagueId))
    setImposterIndex(pick)
    setImposterCounts(counts.map((c, i) => (i === pick ? c + 1 : c)))
    setTurnIndex(0)
    setCardStage('pass')
    setAnswerRevealed(false)
    setPhase('reveal')
  }

  function revealCard() {
    setCardStage('revealed')
  }

  function nextTurn() {
    if (turnIndex + 1 >= participants.length) {
      setPhase('done')
    } else {
      setTurnIndex((i) => i + 1)
      setCardStage('pass')
    }
  }

  function playAgainSamePlayers() {
    const pick = pickImposter(imposterCounts, imposterIndex)
    setDeal(dealPlayers(leagueId))
    setImposterIndex(pick)
    setImposterCounts(imposterCounts.map((c, i) => (i === pick ? c + 1 : c)))
    setTurnIndex(0)
    setCardStage('pass')
    setAnswerRevealed(false)
    setPhase('reveal')
  }

  function chooseLeague(id) {
    setLeagueId(id)
    try {
      localStorage.setItem(LEAGUE_KEY, id)
    } catch {
      // not remembered, that is fine
    }
  }

  function changePlayers() {
    setPhase('setup')
  }

  if (phase === 'setup') {
    return (
      <div className="mx-auto max-w-md">

        <div className="mb-8 mt-2 text-center">
          <span className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-orange-glow text-ink-950"><Detective weight="fill" size={26} /></span>
          <h1 className="font-display text-4xl font-extrabold text-white">Imposter</h1>
          <p className="mt-1 text-sm text-white/50">Set up your players, then pass the phone around.</p>
        </div>

        <label className="block text-sm text-white/70 mb-2">League</label>
        <div className="flex flex-wrap gap-2 mb-6">
          {LEAGUE_OPTIONS.map((o) => (
            <button
              key={o.id}
              type="button"
              onClick={() => chooseLeague(o.id)}
              aria-pressed={leagueId === o.id}
              className={`rounded-full px-3.5 py-1.5 text-sm font-semibold transition ${
                leagueId === o.id ? 'bg-orange-glow text-ink-950' : 'bg-white/10 text-white/80 hover:bg-white/20'
              }`}
            >
              {o.label}
            </button>
          ))}
        </div>
        <label className="block text-sm text-white/70 mb-1">Number of players</label>
        <div className="flex items-center gap-3 mb-6">
          <button
            onClick={() => setCountAndResize(count - 1)}
            disabled={count <= MIN_PLAYERS}
            className="rounded-lg bg-white/10 p-2 text-white hover:bg-white/20 transition disabled:opacity-30"
          >
            <CaretLeft weight="bold" />
          </button>
          <span className="font-display text-2xl font-bold text-white w-10 text-center">{count}</span>
          <button
            onClick={() => setCountAndResize(count + 1)}
            disabled={count >= MAX_PLAYERS}
            className="rounded-lg bg-white/10 p-2 text-white hover:bg-white/20 transition disabled:opacity-30"
          >
            <CaretRight weight="bold" />
          </button>
        </div>

        <label className="block text-sm text-white/70 mb-2">Player names</label>
        <div className="space-y-2 mb-6">
          {names.map((name, i) => (
            <input
              key={i}
              value={name}
              onChange={(e) =>
                setNames((prev) => prev.map((n, idx) => (idx === i ? e.target.value : n)))
              }
              placeholder={`Player ${i + 1}`}
              className="w-full rounded-xl border border-white/15 bg-white/[0.05] px-4 py-2.5 text-white placeholder:text-white/30 focus:outline-none focus:border-orange-glow"
            />
          ))}
        </div>

        <button
          onClick={startGame}
          className="w-full rounded-xl bg-orange-glow px-4 py-3 text-sm font-bold text-ink-950 hover:brightness-110 transition"
        >
          Start Game
        </button>
      </div>
    )
  }

  if (phase === 'reveal') {
    const currentName = participants[turnIndex]
    const card = turnIndex === imposterIndex ? deal.decoy : deal.secret

    if (cardStage === 'pass') {
      return (
        <div className="mx-auto max-w-sm text-center">
          <p className="text-xs uppercase tracking-wide text-orange-glow font-semibold mb-2">
            Player {turnIndex + 1} of {participants.length}
          </p>
          <h2 className="font-display text-3xl font-bold text-white mb-3">Pass to {currentName}</h2>
          <p className="text-sm text-white/60 mb-8">Everyone else look away - only {currentName} should see the screen now.</p>
          <button
            onClick={() => setCardStage('faceDown')}
            className="w-full rounded-xl bg-orange-glow px-4 py-3 text-sm font-bold text-ink-950 hover:brightness-110 transition"
          >
            I'm {currentName}, I'm ready
          </button>
        </div>
      )
    }

    return (
      <div className="mx-auto max-w-sm text-center">
        <p className="text-xs uppercase tracking-wide text-orange-glow font-semibold mb-4">{currentName}'s card</p>

        <div className="relative mx-auto h-64 w-full max-w-xs" style={{ perspective: 1200 }}>
          <motion.div
            className="relative h-full w-full cursor-pointer [transform-style:preserve-3d]"
            animate={{ rotateY: cardStage === 'revealed' ? 180 : 0 }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            onClick={() => cardStage === 'faceDown' && revealCard()}
          >
            <div className="glass-card absolute inset-0 flex flex-col items-center justify-center gap-3 rounded-2xl border border-white/15 [backface-visibility:hidden]">
              <SoccerBall size={40} className="text-white/30" />
              <p className="text-sm text-white/50">Tap to reveal</p>
            </div>

            {/* both cards look exactly the same: the Imposter must not notice */}
            <div
              className="absolute inset-0 flex flex-col items-center justify-center rounded-2xl border border-orange-glow bg-orange-glow/10 p-4 [backface-visibility:hidden]"
              style={{ transform: 'rotateY(180deg)' }}
            >
              <PlayerIdentity name={card.name} club={card.club} nationality={card.nationality} />
            </div>
          </motion.div>
        </div>

        {cardStage === 'revealed' && (
          <div className="mt-6">
            <p className="text-xs text-white/40 mb-3">Don't let anyone else see - hide it before you pass the phone.</p>
            <button
              onClick={nextTurn}
              className="w-full rounded-xl bg-orange-glow px-4 py-3 text-sm font-bold text-ink-950 hover:brightness-110 transition"
            >
              Hide card & pass it on
            </button>
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-md text-center">
      <h2 className="font-display text-3xl font-bold text-white mb-3">Everyone's seen their card!</h2>
      <div className="glass-card rounded-2xl p-6 text-left text-sm text-white/70 leading-relaxed space-y-2 mb-6">
        <p>1. Go around the group - each person says <strong className="text-white">one word</strong> about their player. Two rounds.</p>
        <p>2. One of you has a different, similar player - and maybe doesn't know it yet. Vote out loud: who is the Imposter?</p>
        <p>3. Once you've voted, reveal the answer below.</p>
      </div>

      {!answerRevealed ? (
        <button
          onClick={() => setAnswerRevealed(true)}
          className="w-full rounded-xl bg-white/10 px-4 py-3 text-sm font-bold text-white hover:bg-white/20 transition inline-flex items-center justify-center gap-2"
        >
          <Eye weight="bold" /> Reveal the answer
        </button>
      ) : (
        <div className="glass-card rounded-2xl p-6 mb-4">
          <p className="text-sm text-white/50 mb-1">The Imposter was</p>
          <p className="font-display text-3xl font-bold text-red-400 mb-5">{participants[imposterIndex]}</p>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-orange-glow/50 bg-orange-glow/10 p-3">
              <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-orange-glow">Everyone else</p>
              <PlayerIdentity name={deal.secret.name} club={deal.secret.club} nationality={deal.secret.nationality} />
            </div>
            <div className="rounded-xl border border-red-500/60 bg-red-500/10 p-3">
              <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-red-400">Imposter</p>
              <PlayerIdentity name={deal.decoy.name} club={deal.decoy.club} nationality={deal.decoy.nationality} />
            </div>
          </div>
        </div>
      )}

      <div className="mt-6 flex gap-3">
        <button
          onClick={playAgainSamePlayers}
          className="flex-1 rounded-xl bg-orange-glow px-4 py-2.5 text-sm font-bold text-ink-950 hover:brightness-110 transition"
        >
          Play Again
        </button>
        <button
          onClick={changePlayers}
          className="flex-1 rounded-xl bg-white/10 px-4 py-2.5 text-sm font-bold text-white hover:bg-white/20 transition inline-flex items-center justify-center gap-2"
        >
          <EyeSlash weight="bold" /> Change Players
        </button>
      </div>
    </div>
  )
}
