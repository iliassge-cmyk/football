import { createContext, useContext, useEffect, useState } from 'react'
import { supabase } from './supabaseClient'
import { signInAnonymously } from './auth'

const AuthContext = createContext({ user: null, profile: null, loading: true, isAnonymous: false, refreshProfile: async () => {}, ensureAccount: async () => null })

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)

  async function loadProfile(userId) {
    if (!supabase || !userId) {
      setProfile(null)
      return
    }
    const { data } = await supabase.from('profiles').select('*').eq('id', userId).single()
    setProfile(data ?? null)
  }

  useEffect(() => {
    if (!supabase) {
      setLoading(false)
      return
    }

    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null)
      if (session?.user) loadProfile(session.user.id)
      setLoading(false)
    })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      // A password-reset link may land on any page (e.g. when the redirect URL is not on Supabase's allow list): send the
      // visitor to the page where they choose the new password.
      if (event === 'PASSWORD_RECOVERY' && window.location.pathname !== '/reset-password') window.location.replace('/reset-password')
      setUser(session?.user ?? null)
      if (session?.user) {
        loadProfile(session.user.id)
      } else {
        setProfile(null)
      }
    })

    return () => subscription.unsubscribe()
  }, [])

  const value = {
    user,
    profile,
    loading,
    // an account made in the background (no email yet); it can be saved with Google later
    isAnonymous: !!user?.is_anonymous,
    refreshProfile: () => (user ? loadProfile(user.id) : Promise.resolve()),
    ensureAccount,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// one anonymous sign-in at a time, even if several games ask at once
let pendingAccount = null
async function ensureAccount() {
  if (!supabase) return null
  const { data } = await supabase.auth.getSession()
  if (data.session?.user) return data.session.user
  pendingAccount ??= signInAnonymously().finally(() => (pendingAccount = null))
  return pendingAccount
}

/** Ranked games call this: a visitor without an account gets an anonymous one, so the result counts in the leaderboard. */
export function useAutoAccount(active = true) {
  const { loading, user } = useContext(AuthContext)
  useEffect(() => {
    if (active && !loading && !user) ensureAccount()
  }, [active, loading, user])
}

export function useAuth() {
  return useContext(AuthContext)
}
