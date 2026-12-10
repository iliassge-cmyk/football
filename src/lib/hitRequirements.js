// Hit the Number: every pick has its own requirement ("played for Borussia Dortmund", "190 cm or taller" ...). A round has one per pick,
// the same for everybody: { t: type, v: value }.
import clubs from '../data/clubs.json'
import heights from '../data/heights.json'

const CLUBS = [
  'borussia-dortmund', 'bayern-munich', 'real-madrid', 'fc-barcelona', 'atletico-madrid', 'manchester-united', 'manchester-city', 'liverpool-fc',
  'chelsea-fc', 'arsenal-fc', 'tottenham-hotspur', 'juventus-fc', 'ac-milan', 'inter-milan', 'ssc-napoli', 'as-roma', 'paris-saint-germain',
  'olympique-lyon', 'as-monaco', 'ajax-amsterdam', 'bayer-04-leverkusen', 'rb-leipzig', 'sl-benfica', 'fc-porto', 'sevilla-fc',
]
const NATIONS = ['Germany', 'France', 'Spain', 'England', 'Italy', 'Brazil', 'Argentina', 'Netherlands', 'Portugal', 'Belgium', 'Croatia', 'Uruguay']
const TITLES = { 'World Cup winner': 'World Cup winner', 'UEFA Champions League winner': 'Champions League winner', 'English Champion': 'Premier League champion', 'German Champion': 'Bundesliga champion', 'Spanish champion': 'La Liga champion' }
const POSITIONS = ['Defender', 'Midfielder', 'Forward']
const MIN_FITS = 12 // a requirement is only used when this many footballers of the round's stat fit it

const CLUB_NAME = new Map(clubs.map((c) => [c.id, c.name]))

function positionOf(p) {
  const s = (p.position || '').toLowerCase()
  if (/keeper|\bgk\b/.test(s)) return 'Goalkeeper'
  if (/back|defend|\bdf\b/.test(s)) return 'Defender'
  if (/midfield|\bmf\b/.test(s)) return 'Midfielder'
  return 'Forward'
}
function age(p) {
  const born = Date.parse(p.born)
  return Number.isNaN(born) || p.status === 'retired' ? null : Math.floor((Date.now() - born) / 31557600000)
}

const TYPES = {
  club: { values: CLUBS.filter((id) => CLUB_NAME.has(id)), label: (v) => `Played for ${CLUB_NAME.get(v)}`, fits: (p, v) => p.clubs?.includes(v) ?? false },
  nat: { values: NATIONS, label: (v) => `From ${v}`, fits: (p, v) => p.nationality === v },
  tall: { values: [188, 190], label: (v) => `${v} cm or taller`, fits: (p, v) => (heights[p.id] ?? 0) >= v },
  short: { values: [175], label: (v) => `${v} cm or shorter`, fits: (p, v) => (heights[p.id] ?? 999) <= v },
  pos: { values: POSITIONS, label: (v) => v, fits: (p, v) => positionOf(p) === v },
  title: { values: Object.keys(TITLES), label: (v) => TITLES[v], fits: (p, v) => (p.titles?.[v] ?? 0) > 0 },
  young: { values: [23], label: (v) => `${v} years old or younger`, fits: (p, v) => age(p) !== null && age(p) <= v },
  old: { values: [32], label: (v) => `${v} years old or older`, fits: (p, v) => age(p) !== null && age(p) >= v },
}

export const reqLabel = (r) => TYPES[r.t].label(r.v)
export const fitsReq = (p, r) => TYPES[r.t].fits(p, r.v)
export const clubName = (id) => CLUB_NAME.get(id)
/** A requirement sent by another device (null when this version of the site does not know it). */
export const parseReq = (r) => (r && Object.hasOwn(TYPES, r.t) && TYPES[r.t].values.includes(r.v) ? { t: r.t, v: r.v } : null)

// which kinds of requirement a round is made of: one of each group, so five picks feel different
const GROUPS = [['club'], ['tall', 'short'], ['nat'], ['pos', 'title'], ['club', 'young', 'old']]

/** `count` different requirements, each fitting enough footballers of `pool`, in random order. */
export function drawRequirements(pool, count, rnd = Math.random) {
  const pick = (list) => list[Math.floor(rnd() * list.length)]
  const enough = (r) => pool.filter((p) => fitsReq(p, r)).length >= MIN_FITS
  const usable = (type) => TYPES[type].values.map((v) => ({ t: type, v })).filter(enough)
  const out = []
  for (let i = 0; i < count; i++) {
    const free = (types) => types.map((t) => usable(t).filter((r) => !out.some((o) => o.t === r.t && o.v === r.v))).filter((l) => l.length)
    let lists = free(GROUPS[i % GROUPS.length])
    if (!lists.length) lists = free(Object.keys(TYPES))
    out.push(pick(pick(lists)))
  }
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}
