import { flagMarkup } from '../lib/flags'
import { Armchair } from '@phosphor-icons/react'
import { crestUrl } from '../lib/crests'

export function Flag({ nation, className = 'h-4 w-6' }) {
  const markup = flagMarkup(nation)
  // no drawn flag (Martinique, Haiti ...): a neutral flag of the same size with the first letters, so rows never shift
  if (!markup) return nation ? <span role="img" aria-label={nation} title={nation} className={`flex shrink-0 items-center justify-center rounded-[3px] bg-white/15 text-[7px] font-bold uppercase leading-none text-white/80 ring-1 ring-white/20 ${className}`}>{String(nation).slice(0, 3)}</span> : null
  return <svg viewBox="0 0 60 40" role="img" aria-label={nation} className={`shrink-0 rounded-[3px] ring-1 ring-white/20 ${className}`} dangerouslySetInnerHTML={{ __html: markup }} />
}

// words that say nothing about the club: left out of the initials ("FC Bayern Munich" -> BM)
const FILLER = /^(fc|cf|ac|as|sc|ss|ssc|afc|cd|rc|sv|vfb|vfl|tsg|bv|rb|ud|sd|ca|club|de|del|la|le|the|1\.|real|sporting|calcio|football|futbol)$/i
const initials = (name) => {
  const words = String(name).replace(/[()]/g, ' ').split(/[\s-]+/).filter((w) => w && /[a-z]/i.test(w))
  const main = words.filter((w) => !FILLER.test(w))
  return (main.length ? main : words).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || '?'
}
const hue = (name) => [...String(name)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7)

/**
 * The club crest. With `fallback` a club without a crest gets a round badge with its initials, and a retired footballer (`retired`, or a club
 * written "... (retired)") a round "retired" badge - always the same size as a crest, so lists and Bingo fields keep their layout.
 */
export function Crest({ club, className = 'h-5 w-5', fallback = false, retired = false }) {
  const clean = String(club ?? '').replace(/\s*\(retired\)$/i, '').replace(/^Free agent \(formerly (.+)\)$/i, '$1')
  const isRetired = retired || /\(retired\)$/i.test(String(club ?? ''))
  const url = crestUrl(clean)
  const badge = 'flex shrink-0 items-center justify-center overflow-hidden rounded-full font-display font-bold leading-none'
  if (fallback && isRetired) {
    return (
      <span role="img" aria-label={`Retired${clean ? `, last club ${clean}` : ''}`} title={`Retired${clean ? ` (last club: ${clean})` : ''}`} className={`${badge} bg-white/15 text-white/80 ring-1 ring-white/25 ${className}`}>
        <Armchair weight="fill" className="h-[62%] w-[62%]" />
      </span>
    )
  }
  if (url) return <img src={url} alt={clean} title={clean} loading="lazy" className={`shrink-0 rounded-full bg-white/90 object-contain p-[2px] ${className}`} />
  if (!fallback || !clean) return null
  return (
    <span role="img" aria-label={clean} title={clean} className={`${badge} text-white ${className}`} style={{ background: `hsl(${hue(clean)} 45% 32%)`, containerType: 'inline-size' }}>
      <span style={{ fontSize: '38cqw' }}>{initials(clean)}</span>
    </span>
  )
}

/** Mini pitch with a dot where the position plays. */
const SPOTS = {
  Goalkeeper: [30, 74], 'Centre-Back': [30, 62], 'Left-Back': [11, 58], 'Right-Back': [49, 58], 'Defensive Midfield': [30, 50],
  'Central Midfield': [30, 40], 'Attacking Midfield': [30, 29], 'Left Winger': [11, 22], 'Right Winger': [49, 22], 'Centre-Forward': [30, 14],
}
export function Pitch({ position, className = 'h-16' }) {
  const [x, y] = SPOTS[position] ?? [30, 40]
  return (
    <svg viewBox="0 0 60 80" className={className} aria-hidden="true">
      <rect x="1" y="1" width="58" height="78" rx="5" fill="#14532d" stroke="#ffffff" strokeOpacity="0.5" />
      <g fill="none" stroke="#ffffff" strokeOpacity="0.4">
        <path d="M1 40h58M18 1v11h24V1M18 79V68h24v11" />
        <circle cx="30" cy="40" r="9" />
      </g>
      <circle cx={x} cy={y} r="9" fill="#38bdf8" opacity="0.3" className="animate-pulse" />
      <circle cx={x} cy={y} r="5" fill="#38bdf8" stroke="#fff" strokeWidth="1.5" />
    </svg>
  )
}
