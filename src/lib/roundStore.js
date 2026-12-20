// Rounds kept in this browser belong to one account (2026-12-20). Before, the key held only the date, so after a
// log-out or a switch to another account the old account's rounds were shown - and could even be counted for the
// new account. Now every key ends in the account id, or "guest".

export function roundOwner(user) {
  return user?.id ?? 'guest'
}

export function ownedKey(base, owner) {
  return `${base}:${owner}`
}

function read(key) {
  try {
    return JSON.parse(localStorage.getItem(key) || 'null')
  } catch {
    return null
  }
}

/**
 * The saved round of this account. A background account (anonymous) also takes over a round played in this browser
 * as a guest just before the account was ready - only that kind, so a real log-in never inherits someone else's round.
 */
export function loadOwnedRound(base, owner, isAnonymous) {
  const own = read(ownedKey(base, owner))
  if (own || owner === 'guest' || !isAnonymous) return own
  const guest = read(ownedKey(base, 'guest'))
  if (!guest) return null
  try {
    localStorage.setItem(ownedKey(base, owner), JSON.stringify(guest))
    localStorage.removeItem(ownedKey(base, 'guest'))
  } catch {
    /* storage blocked: use it for this visit only */
  }
  return guest
}

export function saveOwnedRound(base, owner, round) {
  try {
    localStorage.setItem(ownedKey(base, owner), JSON.stringify(round))
  } catch {
    // private mode or full storage: the round just is not remembered
  }
}
