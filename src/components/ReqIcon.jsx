// The picture of a Hit the Number requirement: crest, flag, trophy, ruler ...
import { Cake, Ruler } from '@phosphor-icons/react'
import { Silhouette, Trophy } from './BingoIcons'
import { Crest, Flag, Pitch } from './Visuals'
import { clubName } from '../lib/hitRequirements'
import { crestUrl } from '../lib/crests'

const SPOT = { Defender: 'Centre-Back', Midfielder: 'Central Midfield', Forward: 'Centre-Forward' }

export default function ReqIcon({ req, big }) {
  const box = big ? 'h-12 w-12' : 'h-7 w-7'
  if (req.t === 'club') return crestUrl(clubName(req.v)) ? <Crest club={clubName(req.v)} className={box} /> : <Silhouette className={`${box} text-white/60`} />
  if (req.t === 'nat') return <Flag nation={req.v} className={big ? 'h-8 w-12' : 'h-4 w-6'} />
  if (req.t === 'title') return <Trophy title={req.v} className={box} />
  if (req.t === 'pos') return <Pitch position={SPOT[req.v]} className={big ? 'h-12' : 'h-7'} />
  const Icon = req.t === 'tall' || req.t === 'short' ? Ruler : Cake
  return (
    <span className="flex flex-col items-center leading-none text-sky-300">
      <Icon weight="fill" size={big ? 28 : 15} />
      <span className={`font-display font-bold ${big ? 'text-sm' : 'text-[9px]'}`}>{req.t === 'tall' || req.t === 'old' ? `${req.v}+` : `≤${req.v}`}</span>
    </span>
  )
}
