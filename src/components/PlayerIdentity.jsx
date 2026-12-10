import { Crest, Flag } from './Visuals'
import { crestUrl } from '../lib/crests'

const SILHOUETTE = '/assets/silhouettes/striker_1.svg'

export default function PlayerIdentity({ name, club, nationality }) {
  return (
    <div className="flex flex-col items-center gap-2">
      {crestUrl(club) ? <Crest club={club} className="h-16 w-16" /> : <img src={SILHOUETTE} alt="" className="h-16 w-16 opacity-90" />}
      <p className="font-display text-lg font-semibold text-white leading-tight">{name}</p>
      <div className="flex items-center justify-center gap-1.5 text-xs text-white/60">
        <Flag nation={nationality} />
        <span>{club}</span>
      </div>
    </div>
  )
}
