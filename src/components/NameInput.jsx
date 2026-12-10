import { useMemo, useState } from 'react'
import { normalizeSearch } from '../lib/textNormalize'

/** Search box with suggestions; only a name from the list can be sent. */
export default function NameInput({ names, onPick, placeholder = 'Type a player…' }) {
  const [input, setInput] = useState('')
  const hits = useMemo(() => {
    const q = normalizeSearch(input)
    if (q.length < 2) return []
    return names.filter((n) => normalizeSearch(n).includes(q)).slice(0, 6)
  }, [input, names])

  function pick(name) {
    setInput('')
    onPick(name)
  }

  return (
    <div className="relative">
      <input
        value={input}
        onChange={(e) => setInput(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== 'Enter' || !hits.length) return
          pick(hits.find((n) => normalizeSearch(n) === normalizeSearch(input)) ?? hits[0])
        }}
        placeholder={placeholder}
        aria-label={placeholder}
        className="w-full rounded-xl border border-white/15 bg-white/[0.05] px-4 py-3 text-white placeholder:text-white/30 focus:outline-none focus:border-orange-glow"
      />
      {hits.length > 0 && (
        <ul className="absolute z-20 mt-1 w-full overflow-hidden rounded-xl border border-white/10 shadow-xl shadow-black/60" style={{ background: '#1c1108' }}>
          {hits.map((n) => (
            <li key={n}>
              <button onClick={() => pick(n)} className="block w-full px-4 py-2.5 text-left text-sm text-white/80 hover:bg-white/10">
                {n}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
