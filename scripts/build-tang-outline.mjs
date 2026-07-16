#!/usr/bin/env node
/**
 * 从一次函数/teachany 唐代 GeoJSON 提取国界并简化，供离线地图底图使用。
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const candidates = [
  '/Users/wepon/CodeBuddy/一次函数/teachany-courseware/assets/maps/chrono-cn/010-tang-dynasty.geojson',
  '/Users/wepon/CodeBuddy/一次函数/teachany-images/historical-china/tang-dynasty.geojson',
]

const src = candidates.find((p) => existsSync(p))
if (!src) {
  console.error('Tang geojson not found. Skip outline build.')
  process.exit(0)
}

const g = JSON.parse(readFileSync(src, 'utf8'))
const country =
  g.features.find((f) => f.properties?.LEVEL === 'country') ||
  g.features.find((f) => f.properties?.NAME_EN === 'Tang Empire')

if (!country) {
  console.error('No country feature in', src)
  process.exit(1)
}

function flattenRings(geom) {
  const rings = []
  if (geom.type === 'Polygon') rings.push(...geom.coordinates)
  else if (geom.type === 'MultiPolygon') for (const p of geom.coordinates) rings.push(...p)
  return rings
}

function perpendicularDistance(p, a, b) {
  const [x, y] = p
  const [x1, y1] = a
  const [x2, y2] = b
  const dx = x2 - x1
  const dy = y2 - y1
  if (dx === 0 && dy === 0) return Math.hypot(x - x1, y - y1)
  const t = ((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy)
  return Math.hypot(x - (x1 + t * dx), y - (y1 + t * dy))
}

function simplifyRing(points, epsilon) {
  if (points.length < 3) return points
  let dmax = 0
  let index = 0
  const end = points.length - 1
  for (let i = 1; i < end; i++) {
    const d = perpendicularDistance(points[i], points[0], points[end])
    if (d > dmax) {
      dmax = d
      index = i
    }
  }
  if (dmax > epsilon) {
    const left = simplifyRing(points.slice(0, index + 1), epsilon)
    const right = simplifyRing(points.slice(index), epsilon)
    return left.slice(0, -1).concat(right)
  }
  return [points[0], points[end]]
}

const epsilon = 0.08
const simplified = flattenRings(country.geometry)
  .map((r) => {
    const open =
      r[0][0] === r[r.length - 1][0] && r[0][1] === r[r.length - 1][1] ? r.slice(0, -1) : r
    let s = simplifyRing(open, epsilon)
    if (s.length < 4) s = simplifyRing(open, epsilon / 2)
    if (s.length && (s[0][0] !== s[s.length - 1][0] || s[0][1] !== s[s.length - 1][1])) {
      s = [...s, s[0]]
    }
    return s.map(([lon, lat]) => [Math.round(lon * 1000) / 1000, Math.round(lat * 1000) / 1000])
  })
  .filter((r) => r.length >= 4)

let minLon = Infinity
let maxLon = -Infinity
let minLat = Infinity
let maxLat = -Infinity
for (const ring of simplified) {
  for (const [lon, lat] of ring) {
    minLon = Math.min(minLon, lon)
    maxLon = Math.max(maxLon, lon)
    minLat = Math.min(minLat, lat)
    maxLat = Math.max(maxLat, lat)
  }
}

const out = {
  type: 'FeatureCollection',
  name: '唐疆域（简化）',
  source: src,
  bbox: [minLon, minLat, maxLon, maxLat],
  features: [
    {
      type: 'Feature',
      properties: { NAME_CH: '唐', LEVEL: 'country' },
      geometry:
        simplified.length === 1
          ? { type: 'Polygon', coordinates: simplified }
          : { type: 'MultiPolygon', coordinates: simplified.map((r) => [r]) },
    },
  ],
}

mkdirSync(join(root, 'src/data/bundled'), { recursive: true })
mkdirSync(join(root, 'public/data'), { recursive: true })
const compact = JSON.stringify(out)
writeFileSync(join(root, 'src/data/bundled/tang-outline.json'), compact)
writeFileSync(join(root, 'public/data/tang-outline.json'), JSON.stringify(out, null, 2))
console.log(`Tang outline: ${simplified.reduce((s, r) => s + r.length, 0)} pts, ${compact.length} bytes`)
console.log('bbox', out.bbox)
