import { Suspense } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider } from './lib/AuthContext'
import Layout from './components/Layout'
import Home from './pages/Home'
import NotFound from './pages/NotFound'
import { lazyRetry } from './lib/lazyRetry'

const GamePage = lazyRetry(() => import('./pages/GamePage'))
const DailyTop10 = lazyRetry(() => import('./components/DailyTop10'))
const Minefield = lazyRetry(() => import('./components/Minefield'))
const Imposter = lazyRetry(() => import('./components/Imposter'))
const BiddingWar = lazyRetry(() => import('./components/BiddingWar'))
const HitTheNumber = lazyRetry(() => import('./components/HitTheNumber'))
const FootballBingo = lazyRetry(() => import('./components/FootballBingo'))
const GuessPlayer = lazyRetry(() => import('./components/GuessPlayer'))
const TripleChallenge = lazyRetry(() => import('./components/TripleChallenge'))
const Leaderboard = lazyRetry(() => import('./pages/Leaderboard'))
const EloLeaderboard = lazyRetry(() => import('./pages/EloLeaderboard'))
const Dashboard = lazyRetry(() => import('./pages/Dashboard'))
const Friends = lazyRetry(() => import('./pages/Friends'))
const Login = lazyRetry(() => import('./pages/Login'))
const Signup = lazyRetry(() => import('./pages/Signup'))
const ForgotPassword = lazyRetry(() => import('./pages/ForgotPassword'))
const ResetPassword = lazyRetry(() => import('./pages/ResetPassword'))
const Legal = lazyRetry(() => import('./pages/Legal'))
const Admin = lazyRetry(() => import('./pages/Admin'))

function PageFallback() {
  return <p className="text-white/50 text-center py-12">Loading…</p>
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Suspense fallback={<PageFallback />}>
          <Routes>
            <Route element={<Layout />}>
              <Route path="/" element={<Home />} />
              <Route path="/game/daily-top10" element={<DailyTop10 mode="today" />} />
              <Route path="/game/daily-top10/archive" element={<Navigate to="/game/daily-top10" replace />} />
              <Route path="/game/daily-top10/:date" element={<DailyTop10 mode="date" />} />
              <Route path="/game/minefield" element={<Minefield mode="today" />} />
              <Route path="/game/minefield/:date" element={<Minefield mode="date" />} />
              <Route path="/game/imposter" element={<Imposter />} />
              <Route path="/game/bidding-war" element={<BiddingWar />} />
              <Route path="/game/blind-ranking" element={<Navigate to="/" replace />} />
              <Route path="/game/hit-the-number" element={<HitTheNumber />} />
              <Route path="/game/football-bingo" element={<FootballBingo />} />
              <Route path="/game/guess-the-player" element={<GuessPlayer />} />
              <Route path="/game/triple-challenge" element={<TripleChallenge />} />
              <Route path="/game/higher-lower" element={<Navigate to="/game/market-value" replace />} />
              <Route path="/game/:slug" element={<GamePage />} />
              <Route path="/leaderboard/elo" element={<EloLeaderboard />} />
              <Route path="/leaderboard/:game" element={<Leaderboard />} />
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/dashboard/:userId" element={<Dashboard />} />
              <Route path="/friends" element={<Friends />} />
              <Route path="/login" element={<Login />} />
              <Route path="/signup" element={<Signup />} />
              <Route path="/forgot-password" element={<ForgotPassword />} />
              <Route path="/reset-password" element={<ResetPassword />} />
              <Route path="/legal" element={<Legal />} />
              <Route path="/admin" element={<Admin />} />
              <Route path="/leaderboard" element={<Navigate to="/leaderboard/elo" replace />} />
              <Route path="*" element={<NotFound />} />
            </Route>
          </Routes>
        </Suspense>
      </BrowserRouter>
    </AuthProvider>
  )
}
