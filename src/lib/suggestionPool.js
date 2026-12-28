import { canonicalClub, clubKey, clubSpellings } from './clubAlias.js'
import { canonicalPlayer } from './playerAlias.js'
import { normalizeSearch } from './textNormalize.js'

/**
 * Names offered in the Daily Top 10 search box for one challenge.
 *
 * Three rules keep the search from giving the answer away:
 *  - the base pool depends on what the answers ARE (players / clubs / managers) and never mixes kinds,
 *  - the challenge's own answers are always included,
 *  - so are its near misses (`also_ran`, places 11+): without them a player who just missed the top 10 would
 *    not show up in the search at all, which would reveal "if you can find him, he is probably an answer".
 *
 * `pools` = { players, clubs, managers } - plain arrays of names (injected so this stays easy to test).
 */
export function buildSuggestionPool(challenge, pools) {
  const type = challenge?.question_type ?? 'player'
  const base = type === 'club' ? pools.clubs : type === 'manager' ? pools.managers : pools.players
  const own = [...(challenge?.entries ?? []), ...(challenge?.also_ran ?? [])].map((e) => e.name)
  return [...new Set([...base, ...own])]
}

/** The key two names are compared by: equal for every spelling of the same club or footballer. */
export function answerKey(name, type = 'player') {
  if (type === 'club') return clubKey(canonicalClub(name))
  return normalizeSearch(type === 'player' ? canonicalPlayer(name) : name)
}

/** The suggestions for what was typed: found under any spelling, but every club or footballer is offered once. */
export function searchNames(pool, input, type = 'player', limit = 6) {
  const q = type === 'club' ? clubKey(input) : normalizeSearch(input)
  if (!q) return []
  const out = new Map()
  for (const name of pool) {
    const hit = type === 'club' ? clubSpellings(name).some((k) => k.includes(q)) : normalizeSearch(name).includes(q)
    const key = hit && answerKey(name, type)
    if (hit && !out.has(key)) out.set(key, type === 'club' ? canonicalClub(name) : type === 'player' ? canonicalPlayer(name) : name)
    if (out.size >= limit) break
  }
  return [...out.values()]
}
