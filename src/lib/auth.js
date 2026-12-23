import { supabase } from './supabaseClient'

export async function signUp({ email, password, username }) {
  if (!supabase) throw new Error('Accounts are not available right now.')
  // The profiles row is created server-side by a database trigger reading
  // this metadata (see handle_new_user() in supabase/schema.sql) - a
  // client-side insert right after signUp() would fail RLS whenever email
  // confirmation is required, since there's no session yet at that point.
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { username } },
  })
  if (error) throw error
  return data
}

export async function signIn({ email, password }) {
  if (!supabase) throw new Error('Accounts are not available right now.')
  const { data, error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) throw error
  return data
}

export async function signOut() {
  if (!supabase) return
  const { error } = await supabase.auth.signOut()
  if (error) throw error
}

export async function getCurrentProfile() {
  if (!supabase) return null
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return null
  const { data } = await supabase.from('profiles').select('*').eq('id', user.id).single()
  return data
}

export async function deleteAccount() {
  if (!supabase) return
  // Cascading deletes for highscores/friendships/daily_attempts are handled
  // by ON DELETE CASCADE foreign keys in the schema (see supabase/schema.sql).
  // Actual auth.users deletion requires the service role, so this calls a
  // Postgres RPC that runs with elevated rights via SECURITY DEFINER.
  const { error } = await supabase.rpc('delete_own_account')
  if (error) throw error
}

/** Sends the "reset your password" email; the link opens /reset-password (also caught app-wide, see AuthContext). */
export async function requestPasswordReset(email) {
  if (!supabase) throw new Error('Accounts are not available right now.')
  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/reset-password` })
  if (error) throw error
}

/** Sets a new password for the signed-in user (after following the reset link, Supabase has signed them in). */
export async function updatePassword(password) {
  if (!supabase) throw new Error('Accounts are not available right now.')
  const { error } = await supabase.auth.updateUser({ password })
  if (error) throw error
}

/** Sends the sign-up confirmation email again. */
export async function resendConfirmation(email) {
  if (!supabase) throw new Error('Accounts are not available right now.')
  const { error } = await supabase.auth.resend({ type: 'signup', email, options: { emailRedirectTo: `${window.location.origin}/login` } })
  if (error) throw error
}

// ---- Accounts without signup (2026-12-20) ----------------------------------------------------------------------------
// A visitor who starts a ranked game gets an anonymous account in the background (no email, no password), so the result
// counts in the leaderboard at once. Later "Continue with Google" links Google to that same account (progress kept),
// and on a new device the same button logs back in.

const BOT = /bot|crawl|spider|slurp|preview|lighthouse|headless/i

/** Creates an anonymous account if nobody is signed in. Fails quietly (e.g. anonymous sign-ins switched off). */
export async function signInAnonymously() {
  if (!supabase || navigator.webdriver || BOT.test(navigator.userAgent)) return null
  const { data, error } = await supabase.auth.signInAnonymously()
  if (error) {
    console.info('Anonymous account not created:', error.message)
    return null
  }
  return data.user
}

let providersPromise = null
/** Which sign-in methods Supabase has switched on, e.g. { google: true, email: true } (read once per visit). */
export function getAuthProviders() {
  if (!providersPromise) {
    const url = import.meta.env.VITE_SUPABASE_URL
    const key = import.meta.env.VITE_SUPABASE_ANON_KEY
    providersPromise = url && key
      ? fetch(`${url}/auth/v1/settings`, { headers: { apikey: key } }).then((r) => r.json()).then((d) => d.external ?? {}).catch(() => ({}))
      : Promise.resolve({})
  }
  return providersPromise
}

const back = () => window.location.href

/** Log in (or sign up) with Google; comes back to the page you were on. */
export async function signInWithGoogle() {
  if (!supabase) throw new Error('Accounts are not available right now.')
  const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: back() } })
  if (error) throw error
}

/** Keeps the anonymous account and adds Google to it, so it can be opened on any device. */
export async function linkGoogle() {
  if (!supabase) throw new Error('Accounts are not available right now.')
  const { error } = await supabase.auth.linkIdentity({ provider: 'google', options: { redirectTo: back() } })
  if (error) throw error
}

/**
 * Keeps the anonymous account and adds an email and a password to it (2026-12-23). With "Confirm email" off in Supabase the
 * account is saved at once: returns { pending: false }. If Supabase still asks for a confirmation, it sends a link
 * (opens /reset-password?new=1 to pick the password again) and this returns { pending: true }.
 */
export async function linkEmail(email, password) {
  if (!supabase) throw new Error('Accounts are not available right now.')
  const { data, error } = await supabase.auth.updateUser({ email }, { emailRedirectTo: `${window.location.origin}/reset-password?new=1` })
  if (error) throw error
  if (data.user?.email?.toLowerCase() !== email.toLowerCase()) return { pending: true }
  const { error: pwError } = await supabase.auth.updateUser({ password })
  if (pwError) throw pwError
  return { pending: false }
}

/** Sets the player's name (the first chosen name has no 30-day cooldown, see supabase/auto-accounts.sql). */
export async function setUsername(userId, username) {
  if (!supabase) throw new Error('Accounts are not available right now.')
  const { error } = await supabase.from('profiles').update({ username }).eq('id', userId)
  if (error) {
    if (error.code === '23505') throw new Error('That name is taken. Try another one.')
    if (/username_charset|username_length/.test(error.message)) throw new Error('3–20 letters, numbers or _ only.')
    throw error
  }
}
