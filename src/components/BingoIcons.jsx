// Pictures for Football Bingo: flag for a nation, crest for a club, a silhouette for a coach and a trophy for a title.
import { Shield } from '@phosphor-icons/react'
import { Crest, Flag } from './Visuals'
import { crestUrl } from '../lib/crests'

const GOLD = '#fbbf24', GOLD_DARK = '#b45309', SILVER = '#e2e8f0', SILVER_DARK = '#64748b'

const TROPHIES = {
  // golden ball on a stone
  ballon: (
    <>
      <path d="M13 34h14l3 5H10z" fill="#78716c" />
      <circle cx="20" cy="20" r="14" fill={GOLD} stroke={GOLD_DARK} strokeWidth="1.5" />
      <path d="M20 13l7 5-3 8h-8l-3-8zM20 6v7M33 16l-6 2M28 31l-4-5M12 31l4-5M7 16l6 2" fill="none" stroke={GOLD_DARK} strokeWidth="1.5" />
    </>
  ),
  // the cup with the big ears
  champions: (
    <>
      <path d="M12 8C0 6 1 24 15 25M28 8c12-2 11 16-3 17" fill="none" stroke={SILVER} strokeWidth="3" />
      <path d="M11 4h18c0 14-3 22-7 24v5l5 3v3H13v-3l5-3v-5c-4-2-7-10-7-24z" fill={SILVER} stroke={SILVER_DARK} strokeWidth="1.2" />
    </>
  ),
  // golden figures carrying the globe
  world: (
    <>
      <path d="M12 39h16v-4H12z" fill="#15803d" />
      <path d="M15 35c1-9 4-8 2-17h6c-2 9 1 8 2 17z" fill={GOLD} stroke={GOLD_DARK} />
      <circle cx="20" cy="11" r="9" fill={GOLD} stroke={GOLD_DARK} strokeWidth="1.2" />
      <path d="M12 9c5 3 8-4 15-1M14 16c4-4 8 1 12-3" fill="none" stroke={GOLD_DARK} />
    </>
  ),
  // league title: the champions' plate
  league: (
    <>
      <circle cx="20" cy="19" r="17" fill={SILVER} stroke={SILVER_DARK} strokeWidth="1.5" />
      <circle cx="20" cy="19" r="11" fill="none" stroke={SILVER_DARK} strokeWidth="1.2" />
      <path d="M20 10.5l2.5 5.5 6 .6-4.500 4 1.3 5.900-5.300-3.100-5.300 3.100 1.3-5.900-4.500-4 6-.6z" fill={GOLD} />
    </>
  ),
  cup: (
    <>
      <path d="M11 8H4c0 8 4 12 10 12M29 8h7c0 8-4 12-10 12" fill="none" stroke={GOLD} strokeWidth="3" />
      <path d="M10 4h20v8c0 8-4 13-7.500 14v6H28v7H12v-7h5.500v-6C14 25 10 20 10 12z" fill={GOLD} stroke={GOLD_DARK} strokeWidth="1.2" />
    </>
  ),
}

function trophyKind(key) {
  if (/Ballon/i.test(key)) return 'ballon'
  if (/Champions League/i.test(key)) return 'champions'
  if (/^World Cup/i.test(key)) return 'world'
  if (/champion$/i.test(key) && !/European/i.test(key)) return 'league'
  return 'cup'
}
// titles of one country carry its flag, so La Liga and Serie A can be told apart at a glance
const TITLE_NATION = [
  [/^English/, 'England'], [/^Spanish/, 'Spain'], [/^Italian/, 'Italy'], [/^German/, 'Germany'], [/^French/, 'France'], [/^Dutch/, 'Netherlands'],
  [/^Portuguese/, 'Portugal'], [/^Brazilian/, 'Brazil'], [/^Belgian/, 'Belgium'], [/^Turkish/, 'Turkey'], [/^Argentinian/, 'Argentina'],
]

export function Trophy({ title, className = 'h-8 w-8' }) {
  const nation = TITLE_NATION.find(([re]) => re.test(title))?.[1]
  return (
    <span className="relative inline-flex">
      <svg viewBox="0 0 40 40" className={className} aria-hidden="true">{TROPHIES[trophyKind(title)]}</svg>
      {nation && <Flag nation={nation} className="absolute -bottom-0.5 -right-2 h-2.5 w-[15px]" />}
    </span>
  )
}

/** Head and shoulders; `coach` adds the suit and tie. */
export function Silhouette({ coach, className = 'h-8 w-8' }) {
  return (
    <svg viewBox="0 0 40 40" className={className} fill="currentColor" aria-hidden="true">
      <circle cx="20" cy="12" r="9" />
      <path d="M4 40c0-12 7-17 16-17s16 5 16 17z" />
      {coach && <path d="M15 23.500l5 6 5-6zM20 28l-3 4 3 8 3-8z" fill="#0b0b12" />}
    </svg>
  )
}

export function CategoryIcon({ cat }) {
  if (cat.type === 'nat') return <Flag nation={cat.key} className="h-6 w-9" />
  if (cat.type === 'club') return crestUrl(cat.label) ? <Crest club={cat.label} className="h-8 w-8" /> : <Shield weight="fill" size={30} className="text-white/50" />
  if (cat.type === 'coach') return <Silhouette coach className="h-8 w-8 text-violet-300" />
  return <Trophy title={cat.key} />
}
