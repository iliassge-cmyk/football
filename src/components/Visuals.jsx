import { flagMarkup } from '../lib/flags'
import { crestUrl } from '../lib/crests'

export function Flag({ nation, className = 'h-4 w-6' }) {
  const markup = flagMarkup(nation)
  if (!markup) return null
  return <svg viewBox="0 0 60 40" role="img" aria-label={nation} className={`shrink-0 rounded-[3px] ring-1 ring-white/20 ${className}`} dangerouslySetInnerHTML={{ __html: markup }} />
}

/** The club crest; a club without one is written out when `fallback` is set (so the club never just disappears). */
export function Crest({ club, className = 'h-5 w-5', fallback = false }) {
  const url = crestUrl(club)
  if (!url) return fallback && club ? <span className="max-w-[5.5rem] truncate text-[10px] font-semibold leading-tight text-white/60">{String(club).replace(/\s*\(retired\)$/i, '')}</span> : null
  return <img src={url} alt={club} title={club} loading="lazy" className={`shrink-0 rounded-full bg-white/90 object-contain p-[2px] ${className}`} />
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
