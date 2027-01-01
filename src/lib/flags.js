// Simplified national flags as SVG (drawn here, no downloads), 60 x 40. A nation without a drawing simply shows no flag.
const rect = (x, y, w, h, c) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>`
const v = (...c) => c.map((col, i) => rect((60 / c.length) * i, 0, 60 / c.length + 0.5, 40, col)).join('')
const h = (...c) => c.map((col, i) => rect(0, (40 / c.length) * i, 60, 40 / c.length + 0.5, col)).join('')
const nordic = (bg, a, b) => rect(0, 0, 60, 40, bg) + rect(17, 0, 9, 40, a) + rect(0, 15.5, 60, 9, a) + (b ? rect(19.5, 0, 4, 40, b) + rect(0, 18, 60, 4, b) : '')
const dot = (x, y, r, c) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`
const poly = (p, c) => `<polygon points="${p}" fill="${c}"/>`
const star = (x, y, r, c) => poly(Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + (i * Math.PI) / 5, d = i % 2 ? r * 0.42 : r; return `${(x + d * Math.cos(a)).toFixed(1)},${(y + d * Math.sin(a)).toFixed(1)}` }).join(' '), c)
const korea = rect(0, 0, 60, 40, '#fff') + '<path d="M20 20a10 10 0 0 1 20 0" fill="#cd2e3a"/><path d="M20 20a10 10 0 0 0 20 0" fill="#0047a0"/>'
const ivory = v('#f77f00', '#fff', '#009e60')
const czech = h('#fff', '#d7141a') + poly('0,0 30,20 0,40', '#11457e')
const bosnia = rect(0, 0, 60, 40, '#002395') + poly('16,0 48,0 48,40', '#fecb00')
const georgia = [13, 47].flatMap((x) => [8, 32].map((y) => rect(x - 3.5, y - 1, 7, 2, '#f00') + rect(x - 1, y - 3.5, 2, 7, '#f00'))).join('') // the four small crosses; without them it is England's flag

const FLAGS = {
  Germany: h('#000', '#d00', '#ffce00'),
  France: v('#0055a4', '#fff', '#ef4135'),
  Italy: v('#009246', '#fff', '#ce2b37'),
  Belgium: v('#000', '#fdda24', '#ef3340'),
  Netherlands: h('#ae1c28', '#fff', '#21468b'),
  Spain: rect(0, 0, 60, 40, '#aa151b') + rect(0, 10, 60, 20, '#f1bf00') + '<rect x="14" y="14" width="7" height="11" rx="2" fill="#aa151b"/>',
  England: rect(0, 0, 60, 40, '#fff') + rect(25, 0, 10, 40, '#ce1124') + rect(0, 15, 60, 10, '#ce1124'),
  Denmark: nordic('#c8102e', '#fff'),
  Sweden: nordic('#006aa7', '#fecc00'),
  Norway: nordic('#ba0c2f', '#fff', '#00205b'),
  Finland: nordic('#fff', '#002f6c'),
  Iceland: nordic('#02529c', '#fff', '#dc1e35'),
  Japan: rect(0, 0, 60, 40, '#fff') + dot(30, 20, 12, '#bc002d'),
  Brazil: rect(0, 0, 60, 40, '#009b3a') + poly('30,4 56,20 30,36 4,20', '#fedf00') + dot(30, 20, 9, '#002776'),
  Argentina: h('#74acdf', '#fff', '#74acdf') + dot(30, 20, 4.5, '#f6b40e'),
  Portugal: rect(0, 0, 60, 40, '#da291c') + rect(0, 0, 24, 40, '#046a38') + dot(24, 20, 9, '#ffcd00') + dot(24, 20, 5, '#da291c'),
  Croatia: h('#f00', '#fff', '#171796') + Array.from({ length: 20 }, (_, i) => rect(22 + (i % 4) * 4, 10 + Math.floor(i / 4) * 4, 4, 4, ((i % 4) + Math.floor(i / 4)) % 2 ? '#fff' : '#f00')).join(''),
  'United States': Array.from({ length: 13 }, (_, i) => rect(0, i * (40 / 13), 60, 40 / 13 + 0.3, i % 2 ? '#fff' : '#b22234')).join('') + rect(0, 0, 27, 21.5, '#3c3b6e') + [5, 13.5, 22].flatMap((x) => [5, 11, 17].map((y) => star(x, y, 2, '#fff'))).join(''),
  Austria: h('#ed2939', '#fff', '#ed2939'),
  Switzerland: rect(0, 0, 60, 40, '#d52b1e') + rect(26, 9, 8, 22, '#fff') + rect(19, 16, 22, 8, '#fff'),
  Nigeria: v('#008751', '#fff', '#008751'),
  Serbia: h('#c6363c', '#0c4076', '#fff'),
  Uruguay: h('#fff', '#0038a8', '#fff', '#0038a8', '#fff', '#0038a8', '#fff', '#0038a8', '#fff') + rect(0, 0, 25, 22, '#fff') + dot(12.5, 11, 6, '#fcd116'),
  Morocco: rect(0, 0, 60, 40, '#c1272d') + star(30, 20, 10, '#006233'),
  Poland: h('#fff', '#dc143c'),
  Senegal: v('#00853f', '#fdef42', '#e31b23') + star(30, 20, 6, '#00853f'),
  Turkey: rect(0, 0, 60, 40, '#e30a17') + dot(22, 20, 10, '#fff') + dot(25, 20, 8, '#e30a17') + star(37, 20, 5, '#fff'),
  'Türkiye': rect(0, 0, 60, 40, '#e30a17') + dot(22, 20, 10, '#fff') + dot(25, 20, 8, '#e30a17') + star(37, 20, 5, '#fff'),
  Ukraine: h('#0057b7', '#ffd700'),
  'Ivory Coast': ivory,
  "Cote d'Ivoire": ivory,
  Colombia: rect(0, 0, 60, 20, '#fcd116') + rect(0, 20, 60, 10, '#003893') + rect(0, 30, 60, 10, '#ce1126'),
  Ghana: h('#ce1126', '#fcd116', '#006b3f') + star(30, 20, 6.5, '#000'),
  Wales: h('#fff', '#00ab39') + '<path d="M17 24c6-12 12-3 17-9l9-2-5 7 6 4-10 1-3 6-3-6z" fill="#c8102e"/>',
  Algeria: v('#006233', '#fff') + dot(30, 20, 9, '#d21034') + dot(33, 20, 7, '#fff') + star(34, 20, 4, '#d21034'),
  Scotland: rect(0, 0, 60, 40, '#005eb8') + '<path d="M0 0L60 40M60 0L0 40" stroke="#fff" stroke-width="7"/>',
  Greece: Array.from({ length: 9 }, (_, i) => rect(0, i * (40 / 9), 60, 40 / 9 + 0.3, i % 2 ? '#fff' : '#0d5eaf')).join('') + rect(0, 0, 22, 22, '#0d5eaf') + rect(9, 0, 4.5, 22, '#fff') + rect(0, 9, 22, 4.5, '#fff'),
  'Czech Republic': czech,
  Czechia: czech,
  'South Korea': korea,
  'Korea, South': korea,
  'Bosnia and Herzegovina': bosnia,
  'Bosnia-Herzegovina': bosnia,
  Cameroon: v('#007a5e', '#ce1126', '#fcd116') + star(30, 20, 6, '#fcd116'),
  Hungary: h('#ce2939', '#fff', '#477050'),
  Georgia: rect(0, 0, 60, 40, '#fff') + rect(26, 0, 8, 40, '#f00') + rect(0, 16, 60, 8, '#f00') + georgia,
  Slovakia: h('#fff', '#0b4ea2', '#ee1c25'),
  Slovenia: h('#fff', '#005da4', '#ed1c24'),
  Mali: v('#14b53a', '#fcd116', '#ce1126'),
  Guinea: v('#ce1126', '#fcd116', '#009460'),
  'Northern Ireland': rect(0, 0, 60, 40, '#fff') + rect(26, 0, 8, 40, '#c8102e') + rect(0, 16, 60, 8, '#c8102e') + star(30, 20, 8, '#fff'),
  Ireland: v('#169b62', '#fff', '#ff883e'),
  Canada: v('#d80621', '#fff', '#fff', '#d80621') + star(30, 20, 9, '#d80621'),
  Ecuador: rect(0, 0, 60, 20, '#fd0') + rect(0, 20, 60, 10, '#034ea2') + rect(0, 30, 60, 10, '#ed1c24'),
  Mexico: v('#006847', '#fff', '#ce1126') + dot(30, 20, 5, '#8c6d46'),
  Chile: h('#fff', '#d52b1e') + rect(0, 0, 20, 20, '#0039a6') + star(10, 10, 6, '#fff'),
  Russia: h('#fff', '#0039a6', '#d52b1e'),
  Romania: v('#002b7f', '#fcd116', '#ce1126'),
  Egypt: h('#ce1126', '#fff', '#000') + dot(30, 20, 4, '#c09300'),
  Peru: v('#d91023', '#fff', '#d91023'),
  Bulgaria: h('#fff', '#00966e', '#d62612'),
  Paraguay: h('#d52b1e', '#fff', '#0038a8') + dot(30, 20, 4, '#009b3a'),
  Armenia: h('#d90012', '#0033a0', '#f2a800'),
  Gabon: h('#009e60', '#fcd116', '#3a75c4'),
  Kenya: h('#000', '#bb0000', '#006600') + rect(0, 12.3, 60, 2, '#fff') + rect(0, 25.7, 60, 2, '#fff') + '<ellipse cx="30" cy="20" rx="5" ry="11" fill="#bb0000" stroke="#fff"/>',
  Kosovo: rect(0, 0, 60, 40, '#244aa5') + poly('24,17 32,15 39,22 33,31 27,28 21,23', '#d0a650') + [17, 23, 30, 37, 43].map((x, i) => star(x, i === 2 ? 7 : i % 2 ? 8 : 10, 2.4, '#fff')).join(''),
  'North Macedonia': rect(0, 0, 60, 40, '#d20000') + '<path d="M0 0L60 40M60 0L0 40M30 0V40M0 20H60" stroke="#ffe600" stroke-width="5"/>' + dot(30, 20, 8, '#ffe600'),
  'Central African Republic': h('#003082', '#fff', '#289728', '#ffce00') + rect(26, 0, 8, 40, '#d21034') + star(8, 5, 4, '#ffce00'),
  Australia: rect(0, 0, 60, 40, '#012169') + '<path d="M0 0L30 20M30 0L0 20" stroke="#fff" stroke-width="4"/>' + rect(12, 0, 6, 20, '#fff') + rect(0, 7, 30, 6, '#fff') + rect(13.5, 0, 3, 20, '#c8102e') + rect(0, 8.5, 30, 3, '#c8102e') + star(15, 31, 6, '#fff') + [[45, 7], [38, 18], [52, 16], [45, 33]].map(([x, y]) => star(x, y, 3, '#fff')).join(''),
}

export const flagMarkup = (nation) => FLAGS[nation] ?? null
