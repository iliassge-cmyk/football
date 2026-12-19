import { supabase } from './supabaseClient'
import { daysAgoCET } from './challengeApi'

/**
 * A game's streak (current/longest/perfect-count). `game` is 'daily_top10' or 'minefield'. Streak freezes were removed on
 * 2026-12-19 (the monthly ELO ranking replaced them): a bad ranked result now ends the streak at once. Works for any userId, not just the signed-in user - same
 * public visibility as streak_state itself, so it also powers friend
 * dashboards and leaderboards.
 */
export async function getStreak(userId, game) {
  if (!supabase || !userId) return { current_streak: 0, longest_streak: 0, perfect_count: 0, pending_break_at: null }
  const { data, error } = await supabase.rpc('get_streak', { p_user_id: userId, p_game: game })
  if (error) throw error
  return data ?? { current_streak: 0, longest_streak: 0, perfect_count: 0, pending_break_at: null }
}


/**
 * The streak number to show right now. The stored value is only reset lazily (see supabase/schema.sql), so it also has to
 * count as lost when a whole day was skipped: no pending break and the last counted day is older than yesterday
 * (it stays alive while that day is yesterday or today, because today's challenge can still be played).
 */
export function effectiveCurrentStreak(row) {
  if (!row) return 0
  if (row.pending_break_at) return 0 // old rows from the freeze era: a pending break means the streak is gone
  if (row.last_counted_date && row.last_counted_date < daysAgoCET(1)) return 0
  return row.current_streak ?? 0
}
