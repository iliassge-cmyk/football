import players from '../data/players.json'
import deep from '../data/players_deep.json'
import { drawRequirements, fitsReq } from './hitRequirements'

// Hit the Number: a target number is drawn for a stat (career goals, assists, market value ...). Everybody drafts 5 footballers, the stat values of the
// five are added up in the end and whoever is closest to the target wins (going over is fine - only the distance counts).

export const TEAM_SIZE = 5
export const MAX_PLAYERS = 4
const MIN_POOL = 100 // a category is only offered when at least this many footballers have the stat (goalkeeper clean sheets are too few for now)

const isKeeper = (p) => /keeper|\bgk\b/i.test(p.position || '')
const isRetired = (p) => p.status === 'retired'

export const CATEGORIES = [
  { id: 'goals', label: 'career goals', unit: 'goals', step: 5, value: (p) => p.career_goals, eligible: (p) => !isKeeper(p) && Number.isFinite(p.career_goals) },
  { id: 'assists', label: 'career assists', unit: 'assists', step: 5, value: (p) => p.career_assists, eligible: (p) => !isKeeper(p) && Number.isFinite(p.career_assists) },
  { id: 'value', label: 'market value', unit: '€m', step: 5, value: (p) => Math.round(p.market_value_eur / 1e6), eligible: (p) => !isRetired(p) && p.market_value_eur > 0 },
  { id: 'cleansheets', label: 'career clean sheets', unit: 'clean sheets', step: 5, value: (p) => p.career_clean_sheets, eligible: (p) => isKeeper(p) && Number.isFinite(p.career_clean_sheets) },
]

/** The categories that have enough footballers, each with its pool. */
export const ACTIVE_CATEGORIES = CATEGORIES.map((c) => {
  // pool: the well-known players - rules and target come from them; searchPool adds the deeper pool (players_deep.json) as valid picks
  const pool = players.filter(c.eligible).map((p) => ({ ...p, stat: c.value(p) }))
  const searchPool = [...pool, ...deep.filter(c.eligible).map((p) => ({ ...p, stat: c.value(p) }))]
  return { ...c, pool, searchPool }
}).filter((c) => c.pool.length >= MIN_POOL)

/**
 * A new round: a random category (not the one before, if there is a choice), one requirement per pick and a target.
 * The target is the sum of one possible team (a footballer for every requirement), so it can always be reached.
 */
export function drawRound(previousId = null, rnd = Math.random) {
  const options = ACTIVE_CATEGORIES.filter((c) => c.id !== previousId)
  const cat = (options.length ? options : ACTIVE_CATEGORIES)[Math.floor(rnd() * (options.length || ACTIVE_CATEGORIES.length))]
  const reqs = drawRequirements(cat.pool, TEAM_SIZE, rnd)
  const used = new Set()
  let sum = 0
  for (const r of reqs) {
    const fits = cat.pool.filter((p) => !used.has(p.id) && fitsReq(p, r)).sort((a, b) => a.stat - b.stat)
    const p = fits[Math.floor(fits.length * (0.4 + rnd() * 0.5))] // one of the better known ones
    used.add(p.id)
    sum += p.stat
  }
  return { categoryId: cat.id, target: Math.max(cat.step, Math.round(sum / cat.step) * cat.step), reqs }
}

/** Snake draft order: 0,1,2,3 then 3,2,1,0 then 0,1,2,3 ... (everybody picks TEAM_SIZE times). */
export function draftOrder(count) {
  const order = []
  for (let r = 0; r < TEAM_SIZE; r++) {
    const ids = Array.from({ length: count }, (_, i) => i)
    order.push(...(r % 2 ? ids.reverse() : ids))
  }
  return order
}

/** Final standings from the picks ([[player...], ...]): sum, distance to the target, rank (equal distance = equal rank). */
export function standings(teams, target) {
  const rows = teams.map((picks, i) => {
    const sum = picks.reduce((a, p) => a + (p?.stat ?? 0), 0) // a skipped turn is an empty place
    return { index: i, sum, diff: Math.abs(sum - target) }
  })
  const sorted = [...rows].sort((a, b) => a.diff - b.diff)
  return rows.map((r) => ({ ...r, rank: sorted.findIndex((x) => x.diff === r.diff) + 1 }))
}
