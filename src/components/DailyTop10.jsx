import { useEffect, useMemo, useRef, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Heart, HeartBreak } from '@phosphor-icons/react'
import Celebration, { Stamp } from './Celebration'
import ShareResult from './ShareResult'
import EloResult from './EloResult'
import { eloTop10 } from '../lib/elo'
import DayPicker from './DayPicker'
import { useAuth, useAutoAccount } from '../lib/AuthContext'
import { loadOwnedRound, roundOwner, saveOwnedRound } from '../lib/roundStore'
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
    <motion.span initial={{ scale: 0, rotate: -30 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', delay: 0.15 }} className="ml-auto flex shrink-0 items-center gap-1.5">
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

// owner: the account the round belongs to (see roundStore.js)
function loadRound(date, owner, isAnonymous) {
  return loadOwnedRound(roundKey(date), owner, isAnonymous)
}

function saveRound(date, owner, round) {
  saveOwnedRound(roundKey(date), owner, round)
}


export default function DailyTop10({ mode }) {
  const { date: dateParam } = useParams()
  const { user, loading, isAnonymous } = useAuth()
  useAutoAccount(mode === 'today') // ranked day: an account in the background, so the result counts
  if (loading) return null // which account's round to show is only known once the session is read
  const owner = roundOwner(user)
  // key: a new account (log-out, other log-in) starts from its own saved round, nothing of the previous one stays
  return <ChallengeRunner key={owner} mode={mode} date={mode === 'date' ? dateParam : null} isSignedIn={!!user} owner={owner} isAnonymous={isAnonymous} />
}

function ChallengeRunner({ mode, date, isSignedIn, owner, isAnonymous }) {
  const [challenge, setChallenge] = useState(undefined) // undefined = loading, null = not found
  const [availableDates, setAvailableDates] = useState([])
  const [input, setInput] = useState('')
  const [found, setFound] = useState({}) // rank -> name
  const [lives, setLives] = useState(START_LIVES)
  const [shakeInput, setShakeInput] = useState(false)
  const [status, setStatus] = useState('playing') // playing | won | lost
  const [justFinished, setJustFinished] = useState(false) // finished in this visit (not opened again later): celebrate
  const [submitted, setSubmitted] = useState(false)
  // finished without an account (the server did not take it): only such a round is sent later, never one that was
  // just rebuilt from the server (2026-12-20: a deleted result came back that way)
  const [pendingSync, setPendingSync] = useState(false)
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
        const saved = loadRound(data.date, owner, isAnonymous)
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
          setPendingSync(!!saved.pendingSync)
        } else {
          setFound({})
          setLives(START_LIVES)
          setStatus('playing')
          setJustFinished(false)
          setSubmitted(false)
          setPendingSync(false)
        }
      }

      // Covers playing today's ranked round from a different device/browser
      // than it was completed on: no local round to restore, but the server
      // already has the result, so reconstruct the finished view from it
      // (full board revealed) instead of leaving the round stuck on "playing".
      if (mode === 'today' && isSignedIn && data) {
        const attempt = await getMyRankedAttempt(data.date)
        if (cancelled) return
        const local = loadRound(data.date, owner, false)
        // This account finished the round here but the result never reached the server (e.g. played as a guest just
        // before the background account was ready, 2026-12-20): send it now.
        if (!attempt && local && local.status !== 'playing') {
          if (local.pendingSync) {
            submitDailyAttempt({
              challengeDate: data.date,
              livesRemaining: local.lives,
              foundCount: Object.keys(local.found ?? {}).length,
              completed: local.status === 'won',
            })
              .then((row) => row && !cancelled && setPendingSync(false))
              .catch((err) => console.error('late submitDailyAttempt failed:', err))
          } else {
            // finished here but the server has no result (it was removed): the saved round is stale, start fresh
            setFound({})
            setLives(START_LIVES)
            setStatus('playing')
            setSubmitted(false)
            setDbFoundCount(null)
          }
        }
        if (attempt && !local) {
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
  }, [mode, date, isSignedIn, owner, isAnonymous])

  useEffect(() => {
    if (challenge) {
      saveRound(challenge.date, owner, { found, lives, status, submitted, pendingSync })
    }
  }, [challenge, owner, found, lives, status, submitted, pendingSync])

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
        const row = await submitDailyAttempt({
          challengeDate: challenge.date,
          livesRemaining: livesLeft,
          foundCount: Object.keys(foundMap).length,
          completed: nextStatus === 'won',
        })
        if (!row) setPendingSync(true) // no account yet: sent as soon as there is one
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

  // Design D (2026-12-20, chosen by the user): short question line, one column, a found name fills its row in orange.
  // The input sticks under the header while playing and shows lives and count, so it never scrolls away.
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

      {/* compact head: the question is one short line, so all 10 places fit on a phone screen without scrolling */}
      <div className="mb-3">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-orange-glow">{isRankedRun ? 'Today · ranked' : 'Practice · unranked'}</p>
        <h2 className="mt-0.5 font-display text-lg font-bold leading-snug text-white sm:text-xl">{challenge.title}</h2>
        {challenge.sort_hint && <p className="text-xs text-white/45">{challenge.sort_hint}</p>}
        {status !== 'playing' && (
          <div className="mt-2 flex items-center justify-between text-sm font-bold text-white/80">
            <span className="flex gap-0.5" aria-label={`${lives} lives remaining`}>
              {Array.from({ length: START_LIVES }, (_, i) =>
                i < lives ? <Heart key={i} weight="fill" size={18} className="text-red-500" /> : <HeartBreak key={i} weight="fill" size={18} className="text-white/25" />,
              )}
            </span>
            <span className="tabular-nums">{shownFound}/10</span>
          </div>
        )}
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

      <div className="relative mb-5 flex flex-col gap-1.5" style={{ perspective: 900 }}>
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
            <div key={rank} className="flex items-center gap-2.5">
              <span className="w-5 shrink-0 text-right font-display text-base font-extrabold text-orange-glow">{rank}</span>
              <motion.div
                animate={
                  finale
                    ? isFound
                      ? { scale: [1, 1.04, 1], boxShadow: ['0 0 0 rgba(251,122,36,0)', '0 0 20px rgba(251,122,36,0.7)', '0 0 0 rgba(251,122,36,0)'] }
                      : { rotateX: [90, 0], opacity: [0, 1] }
                    : isFound
                      ? { scaleX: [0.6, 1.03, 1], opacity: [0.4, 1, 1] }
                      : isScanningHere
                        ? { scale: [1, 1.03, 1] }
                        : { scale: 1 }
                }
                transition={finale ? { delay: 0.15 + rank * 0.08, duration: 0.45, ease: 'easeOut' } : { duration: isFound ? 0.4 : SCAN_STEP_MS / 1000, ease: 'easeOut' }}
                style={{ originX: 0 }}
                className={`flex min-h-[38px] flex-1 items-center gap-2 rounded-lg px-3 py-1.5 text-sm transition-colors duration-150 ${
                  isFound
                    ? 'bg-orange-glow font-bold text-ink-950'
                    : isScanningHere
                      ? 'bg-amber-glow/25 text-white ring-1 ring-amber-glow'
                      : name
                        ? 'bg-white/[0.06] text-white/55'
                        : 'bg-white/[0.05] text-white/25'
                }`}
              >
                <span className="min-w-0 flex-1 break-words leading-tight">{name ?? '?'}</span>
                <AnswerBadges name={name} kind={questionKind} />
              </motion.div>
            </div>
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
            <ShareResult
              gameName="Daily Top 10"
              lines={[challenge.title, status === 'won' ? `Found 10/10 with ${lives} ❤️ left` : `Found ${foundCount}/10`]}
              card={{ title: challenge.title, score: foundCount, max: 10, label: status === 'won' ? `All found · ${lives} ${lives === 1 ? 'life' : 'lives'} left` : 'answers found' }}
            />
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
