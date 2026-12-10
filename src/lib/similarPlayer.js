// Imposter: the second footballer has to be close enough that one-word clues fit both for a while.
import triple from '../data/triple.json'

// exact position (Left Winger, Centre-Back ...) where known; players.json itself only has the rough one
const EXACT = new Map(triple.players.map(([name, , pos]) => [name, pos]))
const year = (p) => Number(String(p.born ?? '').slice(0, 4)) || null

function distance(a, b) {
  let d = 0
  const pa = EXACT.get(a.name), pb = EXACT.get(b.name)
  if (!pa || !pb || pa !== pb) d += 1.5
  d += Math.abs(Math.log((a.market_value_eur || 1) / (b.market_value_eur || 1))) * 1.5 // similarly famous
  const ya = year(a), yb = year(b)
  d += ya && yb ? Math.abs(ya - yb) / 5 : 1 // same generation
  if (a.nationality !== b.nationality) d += 0.8
  if (a.club !== b.club) d += 0.5
  return d
}

/** A different footballer who is similar to `player`: same kind of position, then one of the closest few at random. */
export function similarPlayer(player, pool) {
  const others = pool.filter((p) => p.id !== player.id)
  const samePosition = others.filter((p) => p.position === player.position)
  const candidates = (samePosition.length ? samePosition : others)
    .map((p) => [distance(player, p), p])
    .sort((a, b) => a[0] - b[0])
    .slice(0, 5)
  return candidates[Math.floor(Math.random() * candidates.length)][1]
}
