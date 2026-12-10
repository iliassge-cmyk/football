import { supabase } from './supabaseClient'
import { todayCET } from './challengeApi'

// ELO: everybody starts at 400, every ranked daily challenge adds or takes points, the monthly table restarts on the 1st.
// The point rules must match supabase/add-elo.sql (the database does the counting, these are for showing the result at once).
export const START_ELO = 400
export const eloTop10 = (found, lives, completed) => (completed ? 50 - 5 * (3 - lives) : found * 8 - 30)
export const eloMinefield = (bombs, safe, completed) => (completed ? 50 - 10 * bombs : safe * 5 - 30)
export const eloTriple = (score) => Math.round((score * 80) / 9) - 30
export const eloGuess = (score) => Math.round((score * 80) / 12) - 30

const thisMonth = () => `${todayCET().slice(0, 7)}-01`

function query(scope) {
  if (scope === 'all') return supabase.from('elo_alltime').select('user_id, username, rating, games')
  return supabase.from('elo_monthly').select('user_id, username, rating, games').eq('month', thisMonth())
}

/** Ranked list ('month' or 'all'); null if the ranking is not set up in the database yet. */
export async function getEloTable(scope) {
  if (!supabase) return null
  const { data, error } = await query(scope).order('rating', { ascending: false }).order('games', { ascending: false }).limit(1000)
  if (error) return null
  return data.map((r, i) => ({ rank: i + 1, userId: r.user_id, username: r.username, rating: r.rating, games: r.games }))
}

/** Rating and place of one player: { month: {rating, games, rank, of}, all: {...} }, or null. */
export async function getElo(userId) {
  const [month, all] = await Promise.all([getEloTable('month'), getEloTable('all')])
  if (!month || !all) return null
  const mine = (rows) => {
    const r = rows.find((x) => x.userId === userId)
    return r ? { rating: r.rating, games: r.games, rank: r.rank, of: rows.length } : { rating: START_ELO, games: 0, rank: null, of: rows.length }
  }
  return { month: mine(month), all: mine(all) }
}

/** The saved score of a daily game: a number, null = not played, undefined = unknown (offline / not set up). */
export async function getMyResult(userId, game, date) {
  if (!supabase) return undefined
  const { data, error } = await supabase.from('challenge_results').select('score').eq('user_id', userId).eq('game', game).eq('challenge_date', date).maybeSingle()
  if (error) return undefined
  return data ? data.score : null
}

export async function saveResult(userId, game, date, score) {
  const { error } = await supabase.from('challenge_results').insert({ user_id: userId, game, challenge_date: date, score })
  if (error) throw error
}
