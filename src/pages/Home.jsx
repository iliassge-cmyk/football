import { Bomb, CalendarBlank, Calculator, ChartLineUp, Gavel, SquaresFour, ArrowsDownUp, Skull, Target, Trophy } from '@phosphor-icons/react'
import GameCard from '../components/GameCard'
import ComingSoonTile from '../components/ComingSoonTile'
import { GuessArt, MinefieldArt, TopTenArt, TripleArt } from '../components/HomeArt'
import { BiddingArt, BingoArt, HigherLowerArt, ImposterArt, NumberArt, YearArt } from '../components/CardArt'
import EloBanner from '../components/EloBanner'
import HomeHero from '../components/HomeHero'
import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { useRankedStatus } from '../lib/useRankedStatus'

const TODAY_GAMES = [
  {
    to: '/game/guess-the-player',
    name: 'Guess the Player',
    tagline: 'Three players, four hints each. The fewer you need, the more points.',
    icon: <ChartLineUp weight="fill" size={32} />,
    badge: 'Ranked · Daily',
    ranked: true,
    statusKey: 'guess_the_player',
    art: <GuessArt />,
  },
  {
    to: '/game/triple-challenge',
    name: 'Triple Challenge',
    tagline: 'One try per round, one point per match. Can you score 9?',
    icon: <Target weight="fill" size={32} />,
    badge: 'Ranked · Daily',
    ranked: true,
    statusKey: 'triple_challenge',
    art: <TripleArt />,
  },
  {
    to: '/game/daily-top10',
    name: 'Daily Top 10',
    tagline: 'Name all 10. One ranked shot a day.',
    icon: <Trophy weight="fill" size={32} />,
    badge: 'Ranked · Daily',
    ranked: true,
    statusKey: 'daily_top10',
    art: <TopTenArt />,
  },
  {
    to: '/game/minefield',
    name: 'Minefield',
    tagline: '10 safe tiles, 6 mines. New category daily.',
    icon: <Bomb weight="fill" size={32} />,
    badge: 'Ranked · Daily',
    ranked: true,
    statusKey: 'minefield',
    art: <MinefieldArt />,
  },
]

const MULTIPLAYER_GAMES = [
  { to: '/game/imposter', art: <ImposterArt />, name: 'Imposter', tagline: 'Pass-the-phone party game. One of you has a different player – maybe you.', icon: <Skull weight="fill" size={32} /> },
  { to: '/game/bidding-war', art: <BiddingArt />, name: 'Bidding War', tagline: 'Pass-the-phone auction draft. Budget, bids, bragging rights.', icon: <Gavel weight="fill" size={32} /> },
  { to: '/game/hit-the-number', art: <NumberArt />, name: 'Hit the Number', tagline: 'Draft 5 footballers whose stats add up to the target.', icon: <Calculator weight="fill" size={32} /> },
  { to: '/game/football-bingo', art: <BingoArt />, name: 'Football Bingo', tagline: 'Fill the 3x3 grid: a footballer for every pair of clubs, nations and titles.', icon: <SquaresFour weight="fill" size={32} /> },
]

const CLASSIC_GAMES = [
  { to: '/game/market-value', art: <HigherLowerArt />, name: 'Higher or Lower', tagline: 'Market value, transfer fees, goals or assists. How long is your streak?', icon: <ArrowsDownUp weight="bold" size={32} /> },
  { to: '/game/guess-the-year', art: <YearArt />, name: 'Guess the Year', tagline: 'When did this match happen?', icon: <CalendarBlank weight="fill" size={32} /> },
]

function GameSection({ id, title, description, games, trailing, statusByGame, columns = 'lg:grid-cols-3' }) {
  return (
    <section id={id} className="mb-10 scroll-mt-20">
      <div className="mb-4">
        <h2 className="font-display text-xl font-bold text-white">{title}</h2>
        <p className="text-sm text-white/50">{description}</p>
      </div>
      <div className={`grid grid-cols-1 sm:grid-cols-2 ${columns} gap-4`}>
        {games.map(({ statusKey, ...g }) => (
          <GameCard key={g.to} {...g} status={statusKey ? statusByGame?.[statusKey] : undefined} />
        ))}
        {trailing}
      </div>
    </section>
  )
}

export default function Home() {
  const rankedStatus = useRankedStatus() // null for guests / while loading: the cards then show no status
  const { hash } = useLocation()
  // "/#friends" (after all daily games): scroll to that section once the page has rendered
  useEffect(() => {
    if (!hash) return undefined
    const t = setTimeout(() => document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'smooth' }), 150)
    return () => clearTimeout(t)
  }, [hash])
  const today = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })
  return (
    <div>
      <HomeHero />

      <EloBanner className="mx-auto mb-8 max-w-xl" />

      <GameSection title="Today" description={today} games={TODAY_GAMES} statusByGame={rankedStatus} columns="lg:grid-cols-4" />

      <GameSection id="friends" title="Play with friends" description="Pass the phone around. No leaderboard, just bragging rights." games={MULTIPLAYER_GAMES} />

      <GameSection title="Play endlessly" description="As often as you like." games={CLASSIC_GAMES} trailing={<ComingSoonTile />} />
    </div>
  )
}
