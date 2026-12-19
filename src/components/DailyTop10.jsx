import { useEffect, useMemo, useRef, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Heart, HeartBreak, Trophy } from '@phosphor-icons/react'
import Celebration, { Stamp } from './Celebration'
import ShareResult from './ShareResult'
import EloResult from './EloResult'
import { eloTop10 } from '../lib/elo'
import DayPicker from './DayPicker'
import { useAuth } from '../lib/AuthContext'
import {
  getTodayChallenge,
  getChallengeForDate,
  getDailyAvailableDates,
  getMyRankedAttempt,
  submitDailyAttempt,
} from '../lib/dailyChallenge'
import players from '../data/players.json'
import extraNames from '../data/extra_search_names.json'
import { CLUB_NAMES } from '../lib/clubNames'
import { buildSuggestionPool } from '../lib/suggestionPool'
import { normalizeSearch } from '../lib/textNormalize'
import { scrollToTopOnFocus, useDropUp } from '../lib/mobileScroll'
import { canonicalClub } from '../lib/clubAlias'
import { Crest, Flag } from './Visuals'
import answerExtra from '../data/answer_extra.json'

const START_LIVES = 3
const MEDAL = { 1: 'bg-amber-glow text-ink-950', 2: 'bg-slate-300 text-ink-950', 3: 'bg-orange-700 text-white' }
const SCAN_STEP_MS = 130
// One base pool per kind of answer; they are never mixed (a club question must not suggest players and vice versa).
const SEARCH_POOLS = {
  players: [...new Set([...players.map((p) => p.name), ...extraNames.players])],
  clubs: [...new Set([...CLUB_NAMES, ...extraNames.clubs])],
  managers: extraNames.managers,
}
const KIND_PLACEHOLDER = { player: 'Type a name…', club: 'Type a club…', manager: 'Type a manager…' }
const normalize = normalizeSearch
// answer_extra.json adds answers that are not in the player list (legends, other spellings) and wins over it
const PLAYER_INFO = new Map([
  ...players.map((p) => [normalize(p.name), p]),
  ...Object.entries(answerExtra).map(([name, [nationality, club]]) => [normalize(name), { nationality, club }]),
])

/** Flag and club crest behind a revealed answer (only the crest for a club answer). */
function AnswerBadges({ name, kind }) {
  if (!name) return null
  const p = kind === 'player' ? PLAYER_INFO.get(normalize(name)) : null
  return (
    <motion.span initial={{ scale: 0, rotate: -30 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', delay: 0.15 }} className="ml-auto flex shrink-0 flex-col items-center gap-1">
      {p && <Flag nation={p.nationality} className="h-3 w-[18px]" />}
      {(p || kind === 'club') && <Crest club={kind === 'club' ? canonicalClub(name) : p.club} className="h-5 w-5" fallback />}
    </motion.span>
  )
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

// Each day's round is persisted so switching days and coming back restores
// progress instead of resetting it - otherwise navigating away and back (or
// closing the tab) would be a free retry on today's ranked run. localStorage
// (not sessionStorage) specifically so a closed tab doesn't reset it either.
function roundKey(date) {
  return `topbin:daily-top10:${date}`
}

function loadRound(date) {
  try {
    const raw = localStorage.getItem(roundKey(date))
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

function saveRound(date, round) {
  try {
    localStorage.setItem(roundKey(date), JSON.stringify(round))
  } catch {
    // ignore storage errors (private mode, quota, etc.) - worst case the round doesn't persist
  }
}

export default function DailyTop10({ mode }) {
  const { date: dateParam } = useParams()
  const { user } = useAuth()
  return <ChallengeRunner mode={mode} date={mode === 'date' ? dateParam : null} isSignedIn={!!user} />
}

function ChallengeRunner({ mode, date, isSignedIn }) {
  const [challenge, setChallenge] = useState(undefined) // undefined = loading, null = not found
  const [availableDates, setAvailableDates] = useState([])
  const [input, setInput] = useState('')
  const [found, setFound] = useState({}) // rank -> name
  const [lives, setLives] = useState(START_LIVES)
  const [shakeInput, setShakeInput] = useState(false)
  const [status, setStatus] = useState('playing') // playing | won | lost
  const [justFinished, setJustFinished] = useState(false) // finished in this visit (not opened again later): celebrate
  const [submitted, setSubmitted] = useState(false)
  const [scanningRank, setScanningRank] = useState(null)
  const [dbFoundCount, setDbFoundCount] = useState(null)
  const [toast, setToast] = useState(null)
  const roundIdRef = useRef(0)
  // A guess entered while the previous one is still being "scanned" waits here and runs right after it
  // (before, the input was locked for ~1.3 s and fast typing was lost)
  const queuedGuessRef = useRef(null)

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), 2500)
    return () => clearTimeout(t)
  }, [toast])

  useEffect(() => {
    let cancelled = false
    roundIdRef.current += 1
    setChallenge(undefined)
    async function load() {
      const [data, dates] = await Promise.all([
        mode === 'today' ? getTodayChallenge() : getChallengeForDate(date),
        getDailyAvailableDates(),
      ])
      if (cancelled) return
      setChallenge(data ?? null)
      setAvailableDates(dates)

      if (data) {
        const saved = loadRound(data.date)
        setInput('')
        setShakeInput(false)
        setScanningRank(null)
        setDbFoundCount(null)
        if (saved) {
          setFound(saved.found)
          setLives(saved.lives)
          setStatus(saved.status)
          setJustFinished(false)
          setSubmitted(saved.submitted)
        } else {
          setFound({})
          setLives(START_LIVES)
          setStatus('playing')
          setJustFinished(false)
          setSubmitted(false)
        }
      }

      // Covers playing today's ranked round from a different device/browser
      // than it was completed on: no local round to restore, but the server
      // already has the result, so reconstruct the finished view from it
      // (full board revealed) instead of leaving the round stuck on "playing".
      if (mode === 'today' && isSignedIn && data) {
        const attempt = await getMyRankedAttempt(data.date)
        if (cancelled) return
        if (attempt && !loadRound(data.date)) {
          setStatus(attempt.completed ? 'won' : 'lost')
          setJustFinished(false)
          setLives(attempt.lives_remaining)
          setSubmitted(true)
          setDbFoundCount(attempt.found_count)
        }
      }
    }
    load().catch(() => !cancelled && setChallenge(null))
    return () => {
      cancelled = true
    }
  }, [mode, date, isSignedIn])

  useEffect(() => {
    if (challenge) {
      saveRound(challenge.date, { found, lives, status, submitted })
    }
  }, [challenge, found, lives, status, submitted])

  const questionKind = challenge?.question_type ?? 'player'

  const suggestions = useMemo(() => {
    if (!input.trim() || !challenge) return []
    // Includes the challenge's near misses (places 11+), so someone who just missed the top 10 is still findable.
    const pool = buildSuggestionPool(challenge, SEARCH_POOLS)
    const q = normalize(input)
    const hits = pool.filter((n) => normalize(n).includes(q))
    // club answers saved under an old spelling are shown under today's spelling, once
    const shown = questionKind === 'club' ? [...new Set(hits.map((n) => canonicalClub(n)))] : hits
    return shown.slice(0, 6)
  }, [input, challenge, questionKind])
  const inputBoxRef = useRef(null)
  // phones: the keyboard covers the space under the field, so the list opens upwards there
  const dropUp = useDropUp(inputBoxRef, suggestions.length > 0)

  function resetRound() {
    queuedGuessRef.current = null
    setInput('')
    setFound({})
    setLives(START_LIVES)
    setShakeInput(false)
    setStatus('playing')
    setJustFinished(false)
    setSubmitted(false)
    setScanningRank(null)
  }

  const isRankedRun = mode === 'today'

  async function finish(nextStatus, foundMap, livesLeft) {
    setStatus(nextStatus)
    setJustFinished(true)
    if (!submitted) {
      setSubmitted(true)
      try {
        await submitDailyAttempt({
          challengeDate: challenge.date,
          livesRemaining: livesLeft,
          foundCount: Object.keys(foundMap).length,
          completed: nextStatus === 'won',
        })
      } catch (err) {
        // best-effort - the round result is still shown locally either way,
        // but log it: a silently-swallowed insert failure here (e.g. a
        // missing profiles row) means this result never reaches the
        // leaderboard/dashboard with no visible sign anything went wrong.
        console.error('submitDailyAttempt failed:', err)
      }
    }
  }

  /** Enter / tap on a suggestion: runs the guess now, or queues it while the previous guess is still being checked. */
  function handleSubmit(name) {
    if (!name.trim()) return
    if (scanningRank !== null) {
      queuedGuessRef.current = name
      setInput('')
      return
    }
    submitGuess(name)
  }

  async function submitGuess(name) {
    if (status !== 'playing' || scanningRank !== null || !name.trim()) return
    const roundId = roundIdRef.current
    // club answers saved under an old spelling ("Lyon") also accept the current one ("Olympique Lyon")
    const answerKey = (n) => normalize(questionKind === 'club' ? canonicalClub(n) : n)
    const guess = answerKey(name)
    const match = challenge.entries.find((e) => answerKey(e.name) === guess)
    const alreadyFound = match && found[match.rank]

    setInput('')

    if (alreadyFound) {
      // Already-revealed name typed again - no suspense needed, just a nudge.
      const nextLives = lives - 1
      setLives(nextLives)
      setShakeInput(true)
      setTimeout(() => setShakeInput(false), 400)
      if (nextLives <= 0) finish('lost', found, 0)
      return
    }

    // Countdown from rank 10 down to either the guess's actual rank (correct
    // guess) or rank 1 (not in the list at all) before revealing the result.
    const targetRank = match ? match.rank : 1
    for (let rank = 10; rank >= targetRank; rank--) {
      setScanningRank(rank)
      await sleep(SCAN_STEP_MS)
      // Bail if the player switched to a different day mid-scan - otherwise
      // this guess would land on whatever day they navigated to instead.
      if (roundIdRef.current !== roundId) return
    }
    setScanningRank(null)

    if (match) {
      const nextFound = { ...found, [match.rank]: match.name }
      setFound(nextFound)
      const count = Object.keys(nextFound).length
      if (isRankedRun) {
        if (count === 5) setToast('Halfway there - 5/10!')
        else if (count === 8) setToast('8/10 - so close!')
      }
      if (count >= 10) finish('won', nextFound, lives)
    } else {
      const nextLives = lives - 1
      setLives(nextLives)
      setShakeInput(true)
      setTimeout(() => setShakeInput(false), 400)
      if (nextLives <= 0) finish('lost', found, 0)
    }
  }

  // Run a queued guess as soon as the previous one is finished (fresh state, so lives/found are up to date).
  useEffect(() => {
    if (scanningRank === null && status === 'playing' && queuedGuessRef.current) {
      const next = queuedGuessRef.current
      queuedGuessRef.current = null
      submitGuess(next)
    }
  })

  if (challenge === undefined) return <p className="text-white/60">Loading…</p>

  if (challenge === null) {
    return (
      <div className="mx-auto max-w-xl text-center">
        <DayPicker basePath="/game/daily-top10" activeDate={date} availableDates={availableDates} />
        <p className="text-white/60">
          {mode === 'today'
            ? "Today's challenge needs a connected Supabase project with seeded content."
            : 'No challenge found for that date.'}
        </p>
      </div>
    )
  }

  const foundCount = dbFoundCount ?? Object.keys(found).length
  const shownFound = Object.keys(found).length
  const nameAt = (rank) => found[rank] ?? (status !== 'playing' ? challenge.entries[rank - 1]?.name : null)

  // Redesign 2026-12-20: hero card like the other daily games, the input sticks under the header while playing
  // (the list below can be long, the field never scrolls away), medals for the top 3.
  return (
    <div className="mx-auto max-w-2xl">
      <DayPicker basePath="/game/daily-top10" activeDate={date} availableDates={availableDates} />

      {toast && (
        <div className="fixed top-20 left-1/2 z-50 -translate-x-1/2 rounded-xl border border-amber-glow/40 bg-ink-900 px-4 py-2 text-sm font-semibold text-amber-glow shadow-lg">
          {toast}
        </div>
      )}

      {justFinished && (
        <Celebration level={status === 'won' ? (lives === START_LIVES ? 'perfect' : 'good') : shownFound >= 5 ? 'small' : null} />
      )}

      <div className="relative mb-4 overflow-hidden rounded-3xl border border-amber-glow/30 bg-gradient-to-br from-orange-glow/20 via-ink-900 to-ink-950 p-5 text-center sm:p-6">
        <div className="pointer-events-none absolute -right-16 -top-20 size-56 rounded-full bg-amber-glow/20 blur-3xl" aria-hidden="true" />
        <p className="relative inline-flex items-center gap-1.5 rounded-full bg-black/30 px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-orange-glow">
          <Trophy weight="fill" size={12} /> {isRankedRun ? 'Today · ranked' : 'Practice · unranked'}
        </p>
        <h2 className="relative mt-2 font-display text-2xl font-extrabold leading-tight text-white sm:text-3xl">{challenge.title}</h2>
        {challenge.sort_hint && <p className="relative mt-1 text-xs italic text-white/45">{challenge.sort_hint}</p>}
        <div className="relative mt-4 flex items-center justify-between">
          <div className="flex gap-1" aria-label={`${lives} lives remaining`}>
            {Array.from({ length: START_LIVES }, (_, i) =>
              i < lives ? (
                <Heart key={i} weight="fill" size={22} className="text-red-500 drop-shadow-[0_0_6px_rgba(239,68,68,0.5)]" />
              ) : (
                <motion.span key={i} initial={{ scale: 1.5 }} animate={{ scale: 1 }} transition={{ duration: 0.35 }}>
                  <HeartBreak weight="fill" size={22} className="text-white/25" />
                </motion.span>
              ),
            )}
          </div>
          <span className="font-display text-2xl font-extrabold tabular-nums text-white">
            {shownFound}
            <span className="text-base text-white/40">/10 found</span>
          </span>
        </div>
        <div className="relative mt-2 flex gap-1">
          {Array.from({ length: 10 }, (_, i) => (
            <div key={i} className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
              <motion.div
                className="h-full rounded-full bg-gradient-to-r from-orange-glow to-amber-glow"
                initial={false}
                animate={{ width: i < shownFound ? '100%' : '0%' }}
                transition={{ duration: 0.35, ease: 'easeOut' }}
              />
            </div>
          ))}
        </div>
      </div>

      {status === 'playing' && (
        <div ref={inputBoxRef} className={`sticky top-[62px] z-30 -mx-2 mb-3 rounded-2xl bg-ink-950/85 p-2 backdrop-blur-md ${shakeInput ? 'animate-[shake_0.4s]' : ''}`}>
          <style>{`
            @keyframes shake {
              0%, 100% { transform: translateX(0); }
              20%, 60% { transform: translateX(-8px); }
              40%, 80% { transform: translateX(8px); }
            }
          `}</style>
          <input
            autoFocus
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onFocus={() => scrollToTopOnFocus(inputBoxRef.current)}
            onKeyDown={(e) => e.key === 'Enter' && handleSubmit(input)}
            autoComplete="off"
            enterKeyHint="send"
            placeholder={scanningRank !== null ? 'Checking…' : KIND_PLACEHOLDER[questionKind]}
            className="w-full rounded-xl border border-orange-glow/40 bg-white/[0.06] py-3 pl-4 pr-28 text-white placeholder:text-white/35 focus:border-orange-glow focus:outline-none"
          />
          {/* lives and progress stay in sight while the keyboard is up */}
          <span className="pointer-events-none absolute right-5 top-1/2 flex -translate-y-1/2 items-center gap-1.5 text-xs font-bold text-white/70">
            <span className="flex">
              {Array.from({ length: START_LIVES }, (_, i) => (
                <Heart key={i} weight="fill" size={14} className={i < lives ? 'text-red-500' : 'text-white/20'} />
              ))}
            </span>
            <span className="tabular-nums">{shownFound}/10</span>
          </span>
          {suggestions.length > 0 && (
            // opaque (not the see-through glass look): the list below must not shine through the suggestions
            <ul className={`absolute inset-x-2 z-10 flex overflow-hidden rounded-xl border border-white/10 shadow-xl shadow-black/60 ${dropUp ? 'bottom-full mb-1 flex-col-reverse' : 'top-full -mt-1 flex-col'}`} style={{ background: '#1c1108' }}>
              {suggestions.map((s) => (
                <li key={s}>
                  <button onClick={() => handleSubmit(s)} className="block w-full px-4 py-2.5 text-left text-sm text-white/80 hover:bg-white/10">
                    {s}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div className="relative mb-5 grid grid-cols-2 gap-2" style={{ perspective: 900 }}>
        {justFinished && (
          <Stamp delay={1.1} tone={status === 'won' ? 'gold' : 'grey'}>
            {shownFound}/10
          </Stamp>
        )}
        {Array.from({ length: 10 }, (_, i) => i + 1).map((rank) => {
          const isFound = !!found[rank]
          const isScanningHere = scanningRank === rank
          const finale = justFinished && status !== 'playing'
          const name = nameAt(rank)
          return (
            <motion.div
              key={rank}
              animate={
                finale
                  ? isFound
                    ? { scale: [1, 1.1, 1], boxShadow: ['0 0 0 rgba(245,185,66,0)', '0 0 22px rgba(245,185,66,0.7)', '0 0 0 rgba(245,185,66,0)'] }
                    : { rotateX: [90, 0], opacity: [0, 1] }
                  : isFound
                    ? { scale: [0.85, 1.08, 1] }
                    : isScanningHere
                      ? { scale: [1, 1.1, 1] }
                      : { scale: 1 }
              }
              transition={finale ? { delay: 0.15 + rank * 0.08, duration: 0.45, ease: 'easeOut' } : { duration: isFound ? 0.45 : SCAN_STEP_MS / 1000, ease: 'easeOut' }}
              className={`flex min-h-[52px] items-center gap-2 rounded-xl border px-2.5 py-2 text-sm transition-colors duration-150 ${
                isFound
                  ? 'border-orange-glow/80 bg-gradient-to-r from-orange-glow/25 to-amber-glow/5 text-white'
                  : isScanningHere
                    ? 'border-amber-glow bg-amber-glow/15 text-white shadow-[0_0_18px_rgba(245,185,66,0.45)]'
                    : name
                      ? 'border-white/10 bg-white/[0.03] text-white/55'
                      : 'border-white/10 bg-white/[0.03] text-white/30'
              }`}
            >
              <span className={`grid size-7 shrink-0 place-items-center rounded-full font-display text-sm font-extrabold ${MEDAL[rank] ?? 'bg-white/10 text-white/70'} ${isFound || !name ? '' : 'opacity-60'}`}>{rank}</span>
              {name ? <span className="min-w-0 flex-1 break-words font-semibold leading-tight">{name}</span> : <span className="h-2 flex-1 rounded-full bg-white/[0.07]" />}
              <AnswerBadges name={name} kind={questionKind} />
            </motion.div>
          )
        })}
      </div>

      {status !== 'playing' && (
        <div className="glass-card rounded-3xl p-5 text-center">
          <h3 className="font-display text-2xl font-bold text-white">{status === 'won' ? 'You found all 10!' : `You found ${foundCount} of 10`}</h3>
          {isRankedRun && <EloResult delta={eloTop10(foundCount, lives, status === 'won')} live={justFinished} />}
          <div className="mt-4 flex justify-center gap-3">
            {!isRankedRun && (
              <button onClick={resetRound} className="rounded-xl bg-white/10 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-white/20">
                Play Again
              </button>
            )}
            <ShareResult gameName="Daily Top 10" lines={[challenge.title, status === 'won' ? `Found 10/10 with ${lives} ❤️ left` : `Found ${foundCount}/10`]} />
          </div>
          {isRankedRun ? (
            <p className="mt-4 text-sm text-white/40">Come back tomorrow for a new category.</p>
          ) : (
            <Link to="/game/daily-top10" className="mt-4 inline-block text-sm text-orange-glow underline underline-offset-2">
              Play today's ranked challenge →
            </Link>
          )}
        </div>
      )}
    </div>
  )
}
