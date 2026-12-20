import { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Bomb, CheckCircle, Heart, HeartBreak } from '@phosphor-icons/react'
import { Crest, Flag } from './Visuals'
import players from '../data/players.json'
import answerExtra from '../data/answer_extra.json'
import { normalizeSearch } from '../lib/textNormalize'
import Celebration from './Celebration'
import ShareResult from './ShareResult'
import EloResult from './EloResult'
import { eloMinefield } from '../lib/elo'
import DayPicker from './DayPicker'
import { useAuth, useAutoAccount } from '../lib/AuthContext'
import { loadOwnedRound, roundOwner, saveOwnedRound } from '../lib/roundStore'
import {
  getTodayMinefield,
  getMinefieldForDate,
  getMinefieldAvailableDates,
  getMyRankedMinefieldAttempt,
  submitMinefieldAttempt,
} from '../lib/minefieldChallenge'

// Lives: how many of the 16 tiles' 6 mines you may hit before losing. Lower
// than the mine count on purpose - the board still has all 6 mines in it,
// you just don't get to survive hitting more than MAX_BOMBS of them.
const MAX_BOMBS = 4

// flag + crest on each tile, the same badges as in the Daily Top 10
const PLAYER_INFO = new Map([
  ...players.map((p) => [normalizeSearch(p.name), p]),
  ...Object.entries(answerExtra).map(([name, [nationality, club]]) => [normalizeSearch(name), { nationality, club }]),
])

// Each day's round is persisted so switching days and coming back restores
// progress instead of resetting it - otherwise navigating away and back (or
// closing the tab) would be a free retry on today's ranked run. localStorage
// (not sessionStorage) specifically so a closed tab doesn't reset it either.
function roundKey(date) {
  return `topbin:minefield:${date}`
}

// owner: the account the round belongs to (see roundStore.js)
function loadRound(date, owner, isAnonymous) {
  return loadOwnedRound(roundKey(date), owner, isAnonymous)
}

function saveRound(date, owner, round) {
  saveOwnedRound(roundKey(date), owner, round)
}


function shuffledTiles(challenge) {
  const tiles = challenge.tiles.map((t, i) => ({ ...t, tileId: i }))
  for (let i = tiles.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[tiles[i], tiles[j]] = [tiles[j], tiles[i]]
  }
  return tiles
}

export default function Minefield({ mode }) {
  const { date: dateParam } = useParams()
  const { user, loading, isAnonymous } = useAuth()
  useAutoAccount(mode === 'today') // ranked day: an account in the background, so the result counts
  if (loading) return null // which account's round to show is only known once the session is read
  const owner = roundOwner(user)
  // key: a new account (log-out, other log-in) starts from its own saved round, nothing of the previous one stays
  return <MinefieldRunner key={owner} mode={mode} date={mode === 'date' ? dateParam : null} isSignedIn={!!user} owner={owner} isAnonymous={isAnonymous} />
}

function MinefieldRunner({ mode, date, isSignedIn, owner, isAnonymous }) {
  const [challenge, setChallenge] = useState(undefined) // undefined = loading, null = not found
  const [availableDates, setAvailableDates] = useState([])
  const [tiles, setTiles] = useState([])
  const [revealed, setRevealed] = useState({})
  const [justHitTileId, setJustHitTileId] = useState(null)
  const [bombsHit, setBombsHit] = useState(0)
  const [shake, setShake] = useState(false)
  const [status, setStatus] = useState('playing') // playing | won | lost
  const [justFinished, setJustFinished] = useState(false) // finished in this visit (not opened again later): celebrate
  const [submitted, setSubmitted] = useState(false)
  // finished without an account (the server did not take it): only such a round is sent later, never one that was
  // just rebuilt from the server (2026-12-20: a deleted result came back that way)
  const [pendingSync, setPendingSync] = useState(false)
  const [safeAtEnd, setSafeAtEnd] = useState(null) // safe tiles found by the player (at the end all tiles are turned over)

  const isRankedRun = mode === 'today'

  useEffect(() => {
    let cancelled = false
    setChallenge(undefined)
    setTiles([])
    async function load() {
      const [data, dates] = await Promise.all([
        mode === 'today' ? getTodayMinefield() : getMinefieldForDate(date),
        getMinefieldAvailableDates(),
      ])
      if (cancelled) return
      setChallenge(data ?? null)
      setAvailableDates(dates)
      if (data) {
        setTiles(shuffledTiles(data))
      }

      if (data) {
        const saved = loadRound(data.date, owner, isAnonymous)
        setJustHitTileId(null)
        setShake(false)
        if (saved) {
          setRevealed(saved.revealed)
          setBombsHit(saved.bombsHit)
          setStatus(saved.status)
          setJustFinished(false)
          setSubmitted(saved.submitted)
          setPendingSync(!!saved.pendingSync)
          setSafeAtEnd(saved.safeAtEnd ?? null)
        } else {
          setRevealed({})
          setBombsHit(0)
          setStatus('playing')
          setJustFinished(false)
          setSubmitted(false)
          setSafeAtEnd(null)
          setPendingSync(false)
        }
      }

      // Covers playing today's ranked round from a different device/browser
      // than it was completed on: no local round to restore, but the server
      // already has the result, so reconstruct the finished view from it
      // (full board revealed) instead of leaving the round stuck on "playing".
      if (mode === 'today' && isSignedIn && data) {
        const attempt = await getMyRankedMinefieldAttempt(data.date)
        if (cancelled) return
        const local = loadRound(data.date, owner, false)
        // This account finished the round here but the result never reached the server (e.g. played as a guest just
        // before the background account was ready, 2026-12-20): send it now.
        if (!attempt && local && local.status !== 'playing') {
          if (local.pendingSync) {
            submitMinefieldAttempt({
              challengeDate: data.date,
              bombsHit: local.bombsHit,
              safeFound: local.status === 'won' ? 10 : local.safeAtEnd ?? 0,
              completed: local.status === 'won',
            })
              .then((row) => row && !cancelled && setPendingSync(false))
              .catch((err) => console.error('late submitMinefieldAttempt failed:', err))
          } else {
            // finished here but the server has no result (it was removed): the saved round is stale, start fresh
            resetRound(data)
          }
        }
        if (attempt && !local) {
          setRevealed(Object.fromEntries(data.tiles.map((_, i) => [i, true])))
          setBombsHit(attempt.bombs_hit)
          setStatus(attempt.completed ? 'won' : 'lost')
          setJustFinished(false)
          setSubmitted(true)
          setSafeAtEnd(attempt.safe_found)
        }
      }
    }
    load().catch(() => !cancelled && setChallenge(null))
    return () => {
      cancelled = true
    }
  }, [mode, date, isSignedIn, owner, isAnonymous])

  useEffect(() => {
    if (challenge) {
      saveRound(challenge.date, owner, { revealed, bombsHit, status, submitted, safeAtEnd, pendingSync })
    }
  }, [challenge, owner, revealed, bombsHit, status, submitted, safeAtEnd, pendingSync])

  function resetRound(data) {
    setTiles(shuffledTiles(data))
    setRevealed({})
    setJustHitTileId(null)
    setBombsHit(0)
    setShake(false)
    setStatus('playing')
    setJustFinished(false)
    setSubmitted(false)
    setSafeAtEnd(null)
  }

  const safeRevealedCount = tiles.filter((t) => t.meets_criteria && revealed[t.tileId]).length

  async function finish(nextStatus, finalBombs) {
    setStatus(nextStatus)
    setJustFinished(true)
    setSafeAtEnd(nextStatus === 'won' ? 10 : safeRevealedCount)
    if (!submitted) {
      setSubmitted(true)
      try {
        const row = await submitMinefieldAttempt({
          challengeDate: challenge.date,
          bombsHit: finalBombs,
          safeFound: nextStatus === 'won' ? 10 : safeRevealedCount,
          completed: nextStatus === 'won',
        })
        if (!row) setPendingSync(true) // no account yet: sent as soon as there is one
      } catch (err) {
        // best-effort - the round result is still shown locally either way,
        // but log it: a silently-swallowed insert failure here (e.g. a
        // missing profiles row) means this result never reaches the
        // leaderboard/dashboard with no visible sign anything went wrong.
        console.error('submitMinefieldAttempt failed:', err)
      }
    }
  }

  function clickTile(tile) {
    if (status !== 'playing' || bombsHit >= MAX_BOMBS || revealed[tile.tileId]) return

    setRevealed((r) => ({ ...r, [tile.tileId]: true }))

    if (tile.meets_criteria) {
      const nextSafeCount = safeRevealedCount + 1
      if (nextSafeCount >= 10) {
        setTimeout(() => {
          setRevealed(Object.fromEntries(tiles.map((t) => [t.tileId, true])))
          finish('won', bombsHit)
        }, 500)
      }
    } else {
      setJustHitTileId(tile.tileId)
      const nextBombs = bombsHit + 1
      setBombsHit(nextBombs)
      setShake(true)
      setTimeout(() => setShake(false), 550)
      if (nextBombs >= MAX_BOMBS) {
        setTimeout(() => {
          setRevealed(Object.fromEntries(tiles.map((t) => [t.tileId, true])))
          finish('lost', nextBombs)
        }, 500)
      }
    }
  }

  if (challenge === undefined) return <p className="text-white/60">Loading…</p>

  if (challenge === null) {
    return (
      <div className="mx-auto max-w-xl text-center">
        <DayPicker basePath="/game/minefield" activeDate={date} availableDates={availableDates} />
        <p className="text-white/60">
          {mode === 'today'
            ? "Today's Minefield needs a connected Supabase project with seeded content."
            : 'No Minefield category found for that date.'}
        </p>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-3xl">

      <DayPicker basePath="/game/minefield" activeDate={date} availableDates={availableDates} />


      <motion.div animate={shake ? { x: [0, -12, 11, -9, 8, -5, 4, 0] } : { x: 0 }} transition={{ duration: 0.55, ease: 'easeInOut' }}>
        {justFinished && (
          <Celebration level={status === 'won' ? (bombsHit === 0 ? 'perfect' : 'good') : (safeAtEnd ?? 0) >= 6 ? 'small' : null} />
        )}

        <div className="mb-4 text-center">
          <p className="text-xs uppercase tracking-wide text-orange-glow font-semibold">
            {isRankedRun ? 'Today · ranked' : 'Practice · unranked'}
          </p>
          <h2 className="font-display text-2xl font-bold text-white mt-1">{challenge.title}</h2>
          <p className="mt-1 text-xs italic text-white/40">10 of these 16 fit. The other 6 are mines.</p>
          <div className="mt-2 flex justify-center gap-1" aria-label={`${MAX_BOMBS - bombsHit} lives remaining`}>
            {Array.from({ length: MAX_BOMBS }, (_, i) =>
              i < MAX_BOMBS - bombsHit ? (
                <Heart key={i} weight="fill" size={22} className="text-red-500" />
              ) : (
                <motion.span key={i} initial={{ scale: 1.5 }} animate={{ scale: 1 }} transition={{ duration: 0.35 }}>
                  <HeartBreak weight="fill" size={22} className="text-white/25" />
                </motion.span>
              ),
            )}
          </div>
        </div>

        {/* progress: safe names found, one segment each */}
        <div className="mb-4">
          <div className="mb-1.5 flex items-center justify-between text-xs font-semibold">
            <span className="flex items-center gap-1 text-orange-glow">
              <CheckCircle weight="fill" size={14} /> Safe {safeRevealedCount}/10
            </span>
            <span className="flex items-center gap-1 text-white/40">
              <Bomb weight="fill" size={14} /> {bombsHit} hit
            </span>
          </div>
          <div className="flex gap-1">
            {Array.from({ length: 10 }, (_, i) => (
              <div key={i} className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
                <motion.div
                  className="h-full rounded-full bg-orange-glow"
                  initial={false}
                  animate={{ width: i < safeRevealedCount ? '100%' : '0%' }}
                  transition={{ duration: 0.35, ease: 'easeOut' }}
                />
              </div>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2" style={{ perspective: 1000 }}>
          {tiles.map((tile, i) => (
            <MinefieldTile
              key={tile.tileId}
              tile={tile}
              wave={justFinished && status === 'won' ? i : null}
              isRevealed={!!revealed[tile.tileId]}
              justHit={tile.tileId === justHitTileId}
              disabled={status !== 'playing'}
              onClick={() => clickTile(tile)}
            />
          ))}
        </div>

        {status === 'playing' && (
          <p className="mt-4 text-center text-xs text-white/40">
            Tap the names that fit. Every mine costs a life - lose all {MAX_BOMBS} and the round is over.
          </p>
        )}

        {status !== 'playing' && (
          <div className="glass-card mt-6 rounded-2xl p-5 text-center">
            <h3 className="font-display text-2xl font-bold text-white">
              {status === 'won' ? 'You cleared the minefield!' : `Boom - you hit ${MAX_BOMBS} mines.`}
            </h3>
            {isRankedRun && <EloResult delta={eloMinefield(bombsHit, safeAtEnd ?? 0, status === 'won')} live={justFinished} />}
            <div className="mt-4 flex justify-center gap-3">
              {!isRankedRun && (
                <button
                  onClick={() => resetRound(challenge)}
                  className="rounded-xl bg-white/10 px-5 py-2.5 text-sm font-bold text-white hover:bg-white/20 transition"
                >
                  Play Again
                </button>
              )}
              <ShareResult
                gameName="Minefield"
                lines={[
                  challenge.title,
                  status === 'won' ? `Cleared with ${bombsHit}/${MAX_BOMBS} bombs hit` : `Hit ${MAX_BOMBS} bombs (${safeAtEnd ?? 0}/10 safe found)`,
                ]}
                card={{
                  title: challenge.title,
                  score: status === 'won' ? 10 : safeAtEnd ?? 0,
                  max: 10,
                  label: status === 'won' ? (bombsHit ? `Cleared · ${bombsHit} ${bombsHit === 1 ? 'mine' : 'mines'} hit` : 'Cleared without a single mine') : 'safe picks before the 4th mine',
                }}
              />
            </div>
            {isRankedRun ? (
              <p className="mt-4 text-sm text-white/40">Come back tomorrow for a new category.</p>
            ) : (
              <Link to="/game/minefield" className="mt-4 inline-block text-orange-glow underline underline-offset-2 text-sm">
                Play today's ranked Minefield →
              </Link>
            )}
          </div>
        )}
      </motion.div>
    </div>
  )
}

function MinefieldTile({ tile, isRevealed, justHit, disabled, onClick, wave = null }) {
  const faceClass =
    'absolute inset-0 flex h-full w-full items-center gap-2 rounded-lg border px-3 py-2 text-left text-sm [backface-visibility:hidden]'
  const info = PLAYER_INFO.get(normalizeSearch(tile.name))
  const badges = info && (
    <span className="ml-auto flex shrink-0 flex-col items-center gap-1">
      {info.nationality && <Flag nation={info.nationality} className="h-3 w-[18px]" />}
      {info.club && <Crest club={info.club} className="h-5 w-5" fallback />}
    </span>
  )

  const celebrating = wave !== null
  const waveDelay = celebrating ? 0.65 + (Math.floor(wave / 4) + (wave % 4)) * 0.09 : 0
  return (
    <motion.div
      className="relative h-16 rounded-lg"
      animate={
        celebrating
          ? tile.meets_criteria
            ? { scale: [1, 1.08, 1], boxShadow: ['0 0 0 rgba(52,211,153,0)', '0 0 20px rgba(52,211,153,0.75)', '0 0 0 rgba(52,211,153,0)'] }
            : { scale: [1, 0.9, 1], opacity: [1, 1, 0.55] }
          : {}
      }
      transition={{ delay: waveDelay, duration: 0.5 }}
    >
      <motion.div
        className="relative h-full w-full [transform-style:preserve-3d]"
        animate={{ rotateY: isRevealed ? 180 : 0 }}
        transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
      >
        <button
          onClick={onClick}
          disabled={disabled || isRevealed}
          className={`${faceClass} border-white/10 bg-white/[0.03] font-semibold text-white hover:bg-white/[0.08] hover:border-orange-glow/50 active:scale-[0.98] transition disabled:hover:bg-white/[0.03]`}
        >
          <span className="min-w-0 break-words leading-tight">{tile.name}</span>
          {badges}
        </button>

        <div
          className={`${faceClass} ${
            tile.meets_criteria ? 'border-orange-glow bg-orange-glow/15 text-white' : 'border-red-500 bg-red-500/15 text-white'
          }`}
          style={{ transform: 'rotateY(180deg)' }}
        >
          {isRevealed && (
            <>
              <motion.span
                initial={{ scale: 0, rotate: tile.meets_criteria ? -15 : 0, opacity: 0 }}
                animate={{ scale: 1, rotate: 0, opacity: 1 }}
                transition={{ delay: 0.3, duration: 0.35, ease: 'backOut' }}
                className={`shrink-0 ${tile.meets_criteria ? 'text-orange-glow' : 'text-red-400'}`}
              >
                {tile.meets_criteria ? <CheckCircle weight="fill" size={20} /> : <Bomb weight="fill" size={20} />}
              </motion.span>
              <span className="min-w-0 leading-tight">
                <span className="block break-words font-semibold">{tile.name}</span>
                <span className={`block text-[11px] ${tile.meets_criteria ? 'text-orange-glow/90' : 'text-red-300/90'}`}>{tile.actual_value}</span>
              </span>
              {badges}
            </>
          )}
        </div>
      </motion.div>

      {justHit && isRevealed && <BombBurst />}
      {celebrating && !tile.meets_criteria && <BombBurst delay={waveDelay} colors={['#f5b942', '#34d399', '#f7f0ea']} />}
    </motion.div>
  )
}

/** A bomb going off. With `colors` (cleared minefield): a harmless gold firework instead. */
function BombBurst({ delay = 0, colors }) {
  const firework = !!colors
  const count = firework ? 18 : 12
  const [particles] = useState(() =>
    Array.from({ length: count }, (_, i) => ({
      id: i,
      angle: (i / count) * 360 + Math.random() * 15,
      distance: (firework ? 34 : 26) + Math.random() * 22,
      delay: delay + Math.random() * 0.05,
      size: 3 + Math.random() * 4,
      color: firework ? colors[i % colors.length] : i % 2 === 0 ? '#ef4444' : '#fb7a24',
    })),
  )

  return (
    <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center overflow-visible">
      <motion.span
        initial={{ scale: 0, opacity: 0 }}
        animate={{ scale: [0, 1.6, 1.1], opacity: [0, 1, 0] }}
        transition={{ duration: 0.5, delay, ease: 'easeOut' }}
        className={`absolute ${firework ? 'text-amber-glow' : 'text-red-500'}`}
      >
        <Bomb weight="fill" size={32} />
      </motion.span>
      {particles.map((p) => (
        <motion.span
          key={p.id}
          initial={{ x: 0, y: 0, opacity: 1, scale: 1 }}
          animate={{
            x: Math.cos((p.angle * Math.PI) / 180) * p.distance,
            y: Math.sin((p.angle * Math.PI) / 180) * p.distance,
            opacity: 0,
            scale: 0,
          }}
          transition={{ duration: 0.55, delay: p.delay, ease: 'easeOut' }}
          className="absolute rounded-full"
          style={{ width: p.size, height: p.size, backgroundColor: p.color }}
        />
      ))}
    </div>
  )
}
