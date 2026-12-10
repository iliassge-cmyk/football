// Games with one new puzzle a day: the day number and the saved round.
import { todayCET } from './challengeApi'

export const todayKey = () => todayCET() // the new day starts at midnight German time, like the other daily games
export const dayNumber = (start, date = todayKey()) => Math.max(0, Math.round((Date.parse(date) - Date.parse(start)) / 864e5))

export const GUESS_ROUNDS = 3
/** The three players of the day for Guess the Player (data = guess_player.json). */
export function guessPlayersFor(data, date = todayKey()) {
  const first = dayNumber(data.start, date) * GUESS_ROUNDS
  return Array.from({ length: GUESS_ROUNDS }, (_, i) => data.order[(first + i) % data.order.length])
}

export function loadSaved(key) {
  try {
    return JSON.parse(localStorage.getItem(key))
  } catch {
    return null
  }
}

export function save(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // private mode or full storage: the round just is not remembered
  }
}
