import { Suspense, useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { List, X } from '@phosphor-icons/react'
import { useAuth } from '../lib/AuthContext'
import { signOut } from '../lib/auth'
import { isBackendConfigured } from '../lib/supabaseClient'
import { usePageTitle } from '../lib/pageTitle'
import SeoText from './SeoText'
import ErrorBoundary from './ErrorBoundary'

const navLinkClass = ({ isActive }) =>
  `px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
    isActive ? 'text-orange-glow bg-white/5' : 'text-white/70 hover:text-white hover:bg-white/5'
  }`

const mobileNavLinkClass = ({ isActive }) =>
  `block px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
    isActive ? 'text-orange-glow bg-white/5' : 'text-white/70 hover:text-white hover:bg-white/5'
  }`

const NAV_ITEMS = [
  { to: '/', end: true, label: 'Home' },
  { to: '/dashboard', label: 'Profile' },
  { to: '/friends', label: 'Friends' },
  { to: '/leaderboard/elo', label: 'Leaderboard' },
]

export default function Layout() {
  const { user, profile, isAnonymous } = useAuth()
  const [menuOpen, setMenuOpen] = useState(false)
  const location = useLocation()
  usePageTitle()

  useEffect(() => {
    setMenuOpen(false)
    // React Router keeps the scroll position across navigations by default -
    // without this, a game page opened while scrolled down on Home renders
    // with its top content cut off above the fold (mobile especially).
    window.scrollTo(0, 0)
  }, [location.pathname])

  return (
    <div className="min-h-screen flex flex-col">
      <header className="sticky top-0 z-40 border-b border-white/10 bg-ink-950/80 backdrop-blur-md">
        <nav className="max-w-6xl mx-auto flex items-center justify-between px-4 py-3">
          <Link to="/" className="font-display text-2xl font-bold tracking-wide text-white">
            Top<span className="text-orange-glow">Bin</span>
          </Link>
          <div className="hidden sm:flex items-center gap-1">
            {NAV_ITEMS.map((item) => (
              <NavLink key={item.to} to={item.to} end={item.end} className={navLinkClass}>
                {item.label}
              </NavLink>
            ))}
          </div>
          <div className="flex items-center gap-2">
            {user ? (
              <>
                <span className="hidden sm:inline text-sm text-white/60">
                  {profile?.username ?? '…'}
                </span>
                {/* an account made in the background has nothing to log out of (it would be lost); offer Log In instead */}
                {isAnonymous ? (
                  <Link to="/login" className="hidden sm:inline-block px-3 py-2 rounded-lg text-sm font-medium text-white/70 hover:text-white hover:bg-white/5 transition-colors">
                    Log In
                  </Link>
                ) : (
                  <button
                    onClick={() => signOut()}
                    className="hidden sm:inline-block px-3 py-2 rounded-lg text-sm font-medium text-white/70 hover:text-white hover:bg-white/5 transition-colors"
                  >
                    Log Out
                  </button>
                )}
              </>
            ) : (
              <>
                <Link to="/login" className="hidden sm:inline-block px-3 py-2 rounded-lg text-sm font-medium text-white/70 hover:text-white hover:bg-white/5 transition-colors">
                  Log In
                </Link>
                <Link
                  to="/signup"
                  className="hidden sm:inline-block px-3 py-2 rounded-lg text-sm font-semibold bg-orange-glow text-ink-950 hover:brightness-110 transition"
                >
                  Sign Up
                </Link>
              </>
            )}
            <button
              onClick={() => setMenuOpen((v) => !v)}
              aria-label={menuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={menuOpen}
              className="sm:hidden p-2 rounded-lg text-white/80 hover:text-white hover:bg-white/5 transition-colors"
            >
              {menuOpen ? <X size={22} /> : <List size={22} />}
            </button>
          </div>
        </nav>

        {menuOpen && (
          <div className="sm:hidden border-t border-white/10 px-4 py-3 space-y-1">
            {NAV_ITEMS.map((item) => (
              <NavLink key={item.to} to={item.to} end={item.end} className={mobileNavLinkClass}>
                {item.label}
              </NavLink>
            ))}
            <div className="border-t border-white/10 my-2" />
            {user ? (
              <>
                <p className="px-3 py-1 text-xs text-white/40">{profile?.username ?? '…'}</p>
                {isAnonymous ? (
                  <Link to="/login" className="block w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium text-white/70 hover:text-white hover:bg-white/5 transition-colors">
                    Log In
                  </Link>
                ) : (
                  <button
                    onClick={() => signOut()}
                    className="block w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium text-white/70 hover:text-white hover:bg-white/5 transition-colors"
                  >
                    Log Out
                  </button>
                )}
              </>
            ) : (
              <div className="flex gap-2 px-1">
                <Link
                  to="/login"
                  className="flex-1 text-center px-3 py-2.5 rounded-lg text-sm font-medium text-white/70 hover:text-white hover:bg-white/5 transition-colors"
                >
                  Log In
                </Link>
                <Link
                  to="/signup"
                  className="flex-1 text-center px-3 py-2.5 rounded-lg text-sm font-semibold bg-orange-glow text-ink-950 hover:brightness-110 transition"
                >
                  Sign Up
                </Link>
              </div>
            )}
          </div>
        )}

        {!isBackendConfigured && (
          <div className="bg-amber-glow/15 text-amber-glow text-xs text-center py-1.5 px-4">
            Running in guest-only preview mode - connect a Supabase project (see .env.example) to enable accounts, friends and leaderboards.
          </div>
        )}
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-6">
        {/* a broken or missing page never empties the whole screen; the header stays usable */}
        <ErrorBoundary key={location.pathname}>
          <Suspense fallback={<p className="py-12 text-center text-white/50">Loading…</p>}>
            <Outlet />
          </Suspense>
        </ErrorBoundary>
        <SeoText />
      </main>

      <footer className="border-t border-white/10 mt-12">
        <div className="max-w-6xl mx-auto px-4 py-6 text-xs text-white/50 flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
          <p className="max-w-2xl">
            All club names, logos, and trademarks are the property of their respective owners. This
            site is not affiliated with FIFA, UEFA, any national football association, or any of the
            clubs mentioned. Used for non-commercial, editorial/statistical purposes.
          </p>
          <div className="shrink-0 flex gap-4">
            {/* plain link: the answer archive is static HTML (scripts/prerender-archive.mjs), not a route of the app */}
            <a href="/top-10" className="text-white/70 hover:text-white underline underline-offset-2">
              Top 10 answers
            </a>
            <Link to="/legal" className="text-white/70 hover:text-white underline underline-offset-2">
              Legal &amp; Privacy
            </Link>
          </div>
        </div>
      </footer>
    </div>
  )
}
