// Games with one new puzzle a day, played without an account: the day number and the saved round.
export const todayKey = () => new Date().toLocaleDateString('en-CA') // YYYY-MM-DD in the player's own time zone
export const dayNumber = (start, date = todayKey()) => Math.max(0, Math.round((Date.parse(date) - Date.parse(start)) / 864e5))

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
