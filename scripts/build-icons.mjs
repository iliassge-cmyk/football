// Renders public/favicon.svg to the PNG/ICO icons that Google, iPhones and Android ask for (2026-12-23).
// Run: node scripts/build-icons.mjs   (uses sharp from marketing/node_modules)
import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const require = createRequire(new URL('../marketing/package.json', import.meta.url))
const sharp = require('sharp')
const svg = readFileSync(new URL('../public/favicon.svg', import.meta.url))
const out = (name) => fileURLToPath(new URL(`../public/${name}`, import.meta.url))

const sizes = { 'favicon-48.png': 48, 'favicon-96.png': 96, 'favicon-192.png': 192, 'icon-512.png': 512, 'apple-touch-icon.png': 180 }
for (const [name, size] of Object.entries(sizes)) {
  await sharp(svg, { density: 72 * (size / 64) * 2 }).resize(size, size).png().toFile(out(name))
}

// favicon.ico with a 48 px PNG inside (an ICO may hold PNG data)
const png = await sharp(svg, { density: 144 }).resize(48, 48).png().toBuffer()
const head = Buffer.alloc(22)
head.writeUInt16LE(0, 0)
head.writeUInt16LE(1, 2)
head.writeUInt16LE(1, 4)
head.writeUInt8(48, 6)
head.writeUInt8(48, 7)
head.writeUInt16LE(1, 10)
head.writeUInt16LE(32, 12)
head.writeUInt32LE(png.length, 14)
head.writeUInt32LE(22, 18)
writeFileSync(out('favicon.ico'), Buffer.concat([head, png]))
console.log('icons written')
