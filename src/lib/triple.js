// Rules of the Triple Challenge: a requirement is { nat?, club?, pos?, first?, last? } (always three of them).
export const ORDER = ['nat', 'club', 'pos', 'first', 'last']
export const LABEL = { nat: 'Nationality', club: 'Played for', pos: 'Position', first: 'First name starts with', last: 'Surname starts with' }
export const SHORT_POS = { 'Centre-Back': 'CB', 'Central Midfield': 'CM', 'Defensive Midfield': 'CDM', 'Attacking Midfield': 'CAM', 'Centre-Forward': 'ST', 'Right Winger': 'RW', 'Left Winger': 'LW', 'Right-Back': 'RB', 'Left-Back': 'LB', Goalkeeper: 'GK' }

export const kindsOf = (req) => ORDER.filter((k) => req[k] != null)
export const meets = (player, kind, want) => (kind === 'club' ? player.clubs.includes(want) : player[kind] === want)
export const fits = (player, req) => kindsOf(req).every((k) => meets(player, k, req[k]))
