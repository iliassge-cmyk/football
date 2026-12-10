// The three requirement cards of the Triple Challenge (used by the game and by its tile on the home page).
import { Crest, Flag, Pitch } from './Visuals'
import { crestUrl } from '../lib/crests'
import { LABEL, SHORT_POS, kindsOf } from '../lib/triple'

const COLORS = { nat: 'border-amber-glow/60', club: 'border-violet-400/60', pos: 'border-sky-400/60', first: 'border-pink-400/60', last: 'border-emerald-400/60' }

export default function Requirements({ req, small }) {
  return (
    <div className="grid grid-cols-3 gap-2">
      {kindsOf(req).map((k) => (
        <div key={k} className={`flex min-w-0 flex-col items-center justify-between rounded-2xl border-2 bg-black/30 px-1 text-center ${COLORS[k]} ${small ? 'gap-1 py-2' : 'gap-2 py-3'}`}>
          <p className="text-[10px] font-bold uppercase leading-tight tracking-wide text-white/60">{LABEL[k]}</p>
          <div className={`flex items-center justify-center ${small ? 'h-10' : 'h-20'}`}>
            {k === 'nat' && <Flag nation={req.nat} className={small ? 'h-8 w-12' : 'h-14 w-[84px]'} />}
            {k === 'club' && (crestUrl(req.club) ? <Crest club={req.club} className={small ? 'h-10 w-10' : 'h-16 w-16'} /> : <span className="text-2xl">🛡️</span>)}
            {k === 'pos' && <Pitch position={req.pos} className={small ? 'h-10' : 'h-20'} />}
            {(k === 'first' || k === 'last') && <span className={`font-display font-extrabold text-white ${small ? 'text-4xl' : 'text-6xl'}`}>{req[k]}…</span>}
          </div>
          <p className={`w-full break-words font-display font-bold leading-tight text-white ${small ? 'text-sm' : 'text-lg'}`}>{k === 'pos' ? SHORT_POS[req.pos] : k === 'first' || k === 'last' ? 'Letter' : req[k]}</p>
        </div>
      ))}
    </div>
  )
}
