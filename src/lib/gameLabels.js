// Display names for the internal game keys (the keys are what the database stores).
export const GAME_LABELS = {
  daily_top10: 'Daily Top 10',
  minefield: 'Minefield',
  goal_duel: 'Goal Duel',
  market_value_duel: 'Market Value Duel',
  assist_duel: 'Assist Duel',
  transfer_duel: 'Transfer Duel',
  guess_the_year: 'Guess the Year',
}

// Games with an endless-run leaderboard (the daily games are ranked by ELO instead).
export const RUN_LABELS = Object.fromEntries(Object.entries(GAME_LABELS).filter(([k]) => k !== 'daily_top10' && k !== 'minefield'))

export const gameLabel = (key) => GAME_LABELS[key] ?? key
