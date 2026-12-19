import { lazy, Suspense } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider } from './lib/AuthContext'
import Layout from './components/Layout'
import Home from './pages/Home'
import NotFound from './pages/NotFound'

const GamePage = lazy(() => import('./pages/GamePage'))
const DailyTop10 = lazy(() => import('./components/DailyTop10'))
const Minefield = lazy(() => import('./components/Minefield'))
const Imposter = lazy(() => import('./components/Imposter'))
const BiddingWar = lazy(() => import('./components/BiddingWar'))
const HitTheNumber = lazy(() => import('./components/HitTheNumber'))
const FootballBingo = lazy(() => import('./components/FootballBingo'))
const GuessPlayer = lazy(() => import('./components/GuessPlayer'))
const TripleChallenge = lazy(() => import('./components/TripleChallenge'))
const Leaderboard = lazy(() => import('./pages/Leaderboard'))
const EloLeaderboard = lazy(() => import('./pages/EloLeaderboard'))
const Dashboard = lazy(() => import('./pages/Dashboard'))
const Friends = lazy(() => import('./pages/Friends'))
const Login = lazy(() => import('./pages/Login'))
const Signup = lazy(() => import('./pages/Signup'))
const ForgotPassword = lazy(() => import('./pages/ForgotPassword'))
const ResetPassword = lazy(() => import('./pages/ResetPassword'))
const Legal = lazy(() => import('./pages/Legal'))
const Admin = lazy(() => import('./pages/Admin'))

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
