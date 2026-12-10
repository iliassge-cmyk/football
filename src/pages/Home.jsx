import { Bomb, CalendarBlank, Calculator, ChartLineUp, Gavel, ListNumbers, SquaresFour, ArrowsDownUp, Skull, Target, Trophy } from '@phosphor-icons/react'
import GameCard from '../components/GameCard'
import ComingSoonTile from '../components/ComingSoonTile'
import { GuessArt, MinefieldArt, TopTenArt, TripleArt } from '../components/HomeArt'
import { useRankedStatus } from '../lib/useRankedStatus'

const TODAY_GAMES = [
  {
    to: '/game/guess-the-player',
    name: 'Guess the Player',
    tagline: 'One market value curve. Who is it?',
    icon: <ChartLineUp weight="fill" size={32} />,
    badge: 'New',
    fresh: true,
    art: <GuessArt />,
  },
  {
    to: '/game/triple-challenge',
    name: 'Triple Challenge',
    tagline: 'Name a player who meets all three. Can you score 9?',
    icon: <Target weight="fill" size={32} />,
    badge: 'New',
    fresh: true,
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
  { to: '/game/imposter', name: 'Imposter', tagline: 'Pass-the-phone party game. One of you doesn’t know the player.', icon: <Skull weight="fill" size={32} /> },
  { to: '/game/bidding-war', name: 'Bidding War', tagline: 'Pass-the-phone auction draft. Budget, bids, bragging rights.', icon: <Gavel weight="fill" size={32} /> },
  { to: '/game/blind-ranking', name: 'Blind Ranking', tagline: 'Rank footballers one by one, blind. Pick your own topic.', icon: <ListNumbers weight="fill" size={32} /> },
  { to: '/game/hit-the-number', name: 'Hit the Number', tagline: 'Draft 5 footballers whose stats add up to the target.', icon: <Calculator weight="fill" size={32} /> },
  { to: '/game/football-bingo', name: 'Football Bingo', tagline: 'Fill the 3x3 grid: a footballer for every pair of clubs, nations and titles.', icon: <SquaresFour weight="fill" size={32} /> },
]

const CLASSIC_GAMES = [
  { to: '/game/market-value', name: 'Higher or Lower', tagline: 'Market value, transfer fees, goals or assists. How long is your streak?', icon: <ArrowsDownUp weight="bold" size={32} /> },
  { to: '/game/guess-the-year', name: 'Guess the Year', tagline: 'When did this match happen?', icon: <CalendarBlank weight="fill" size={32} /> },
]

function GameSection({ title, description, games, trailing, statusByGame, columns = 'lg:grid-cols-3' }) {
  return (
    <section className="mb-10">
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
  const today = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })
  return (
    <div>
      <div className="mb-6 text-center">
        <h1 className="font-display text-4xl sm:text-5xl font-extrabold text-white">
          How good is your <span className="text-orange-glow">ball knowledge?</span>
        </h1>
        <p className="mt-2 text-sm text-white/60">Free football games. New puzzles every day.</p>
      </div>

      <GameSection title="Today" description={today} games={TODAY_GAMES} statusByGame={rankedStatus} columns="lg:grid-cols-4" />

      <GameSection title="Play with friends" description="Pass the phone around. No leaderboard, just bragging rights." games={MULTIPLAYER_GAMES} />

      <GameSection title="Play endlessly" description="As often as you like." games={CLASSIC_GAMES} trailing={<ComingSoonTile />} />
    </div>
  )
}
