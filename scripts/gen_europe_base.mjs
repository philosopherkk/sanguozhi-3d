#!/usr/bin/env node
/**
 * gen_europe_base.mjs — 歐洲（Wave 4/5 十一國共用）矢量底圖（經緯度註冊，非手繪）
 *
 * 來源：Natural Earth 1:50m 陸地（world-atlas@2 countries-50m.json，公有領域）
 * 輸出：src/geo/europeWarBase.ts —— 陸地輪廓 SVG path + 經緯網 + europePx(lon,lat)
 *
 * 坐標系：等圓柱投影；畫面經 -12–65°E、緯 34–70°N；畫布 1600×1000。
 * 西起大西洋伊比利亞外海、東至烏拉爾山脈歐俄邊界，南起地中海、北至斯堪地那維亞與白海，
 * 涵蓋 Wave 4（德英法義西）與 Wave 5（俄波烏羅荷比）十一國且不跨換日線。
 */
import fs from 'node:fs'
import path from 'node:path'

const SRC = process.argv[2] || 'scripts/.cache/countries-50m.json'
const OUT = path.resolve(import.meta.dirname, '../src/geo/europeWarBase.ts')

const LON0 = -12
const LON1 = 65
const LAT0 = 34
const LAT1 = 70
const W = 1600
const H = 1000
const TOL = Number(process.env.TOL || 0.7)

const pxRaw = (lon, lat) => [
  +(((lon - LON0) / (LON1 - LON0)) * W).toFixed(1),
  +(((LAT1 - lat) / (LAT1 - LAT0)) * H).toFixed(1),
]

function decodeArc(topo, idx) {
  const t = topo.transform
  const a0 = idx < 0 ? ~idx : idx
  let a = 0
  let b = 0
  return topo.arcs[a0].map((d) => {
    a += d[0]
    b += d[1]
    return [t ? a * t.scale[0] + t.translate[0] : a, t ? b * t.scale[1] + t.translate[1] : b]
  })
}

function ringOf(topo, arcIdxs) {
  const out = []
  for (const i of arcIdxs) {
    let seg = decodeArc(topo, i)
    if (i < 0) seg = seg.slice().reverse()
    if (out.length) seg = seg.slice(1)
    out.push(...seg)
  }
  return out
}

function dp(pts, tol) {
  if (pts.length < 3) return pts
  const keep = new Uint8Array(pts.length)
  keep[0] = keep[pts.length - 1] = 1
  const stack = [[0, pts.length - 1]]
  while (stack.length) {
    const [a, b] = stack.pop()
    if (b <= a + 1) continue
    let maxD = -1
    let idx = -1
    const [x1, y1] = pts[a]
    const [x2, y2] = pts[b]
    const dx = x2 - x1
    const dy = y2 - y1
    const len = Math.hypot(dx, dy) || 1e-9
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs(dy * pts[i][0] - dx * pts[i][1] + x2 * y1 - y2 * x1) / len
      if (d > maxD) {
        maxD = d
        idx = i
      }
    }
    if (maxD > tol) {
      keep[idx] = 1
      stack.push([a, idx], [idx, b])
    }
  }
  return pts.filter((_, i) => keep[i])
}

function simplifyRing(pts, tol) {
  let ring = pts
  if (ring.length > 3 && ring[0][0] === ring[ring.length - 1][0] && ring[0][1] === ring[ring.length - 1][1]) {
    ring = ring.slice(0, -1)
  }
  const n = ring.length
  if (n < 5) return ring
  let a = 0
  let b = 0
  let maxD = -1
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const d = Math.hypot(ring[i][0] - ring[j][0], ring[i][1] - ring[j][1])
      if (d > maxD) {
        maxD = d
        a = i
        b = j
      }
    }
  }
  if (a > b) {
    const t = a
    a = b
    b = t
  }
  const c1 = dp(ring.slice(a, b + 1), tol)
  const c2 = dp(ring.slice(b).concat(ring.slice(0, a + 1)), tol)
  return c1.concat(c2.slice(1, -1))
}

const area = (pts) => {
  let s = 0
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    s += (pts[j][0] + pts[i][0]) * (pts[j][1] - pts[i][1])
  }
  return Math.abs(s / 2)
}

const toPath = (pts) => 'M' + pts.map(([x, y]) => `${x} ${y}`).join('L') + 'Z'

const inside = (poly, p) => {
  let c = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i]
    const [xj, yj] = poly[j]
    if ((yi > p[1]) !== (yj > p[1]) && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi || 1e-9) + xi) c = !c
  }
  return c
}

const topo = JSON.parse(fs.readFileSync(path.resolve(SRC), 'utf8'))
const rawLand = topo.objects.land ? topo.objects.land.geometries ?? [] : topo.objects.countries.geometries
const land = []
const testPolys = []
let ringsIn = 0
let polysKept = 0

for (const g of rawLand) {
  if (!g || g.type === 'GeometryCollection') continue
  const polygons = g.type === 'Polygon' ? [g.arcs] : g.type === 'MultiPolygon' ? g.arcs : []
  for (const rings of polygons) {
    const d = []
    const polyRings = []
    for (const arcIdxs of rings) {
      ringsIn++
      const piece = ringOf(topo, arcIdxs)
      let minLo = Infinity
      let maxLo = -Infinity
      let minLa = Infinity
      let maxLa = -Infinity
      for (const [lo, la] of piece) {
        if (lo < minLo) minLo = lo
        if (lo > maxLo) maxLo = lo
        if (la < minLa) minLa = la
        if (la > maxLa) maxLa = la
      }
      if (maxLo < LON0 || minLo > LON1 || maxLa < LAT0 || minLa > LAT1) continue
      const projected = piece.map(([lo, la]) => pxRaw(lo, la))
      const simple = simplifyRing(projected, TOL)
      const a0 = area(projected)
      const a1 = area(simple)
      const use =
        simple.length >= 3 && (a0 === 0 || Math.abs(a1 - a0) / Math.max(a0, 1) < 0.02)
          ? simple
          : projected
      if (use.length < 3) continue
      let sx0 = Infinity
      let sx1 = -Infinity
      let sy0 = Infinity
      let sy1 = -Infinity
      for (const [x, y] of use) {
        if (x < sx0) sx0 = x
        if (x > sx1) sx1 = x
        if (y < sy0) sy0 = y
        if (y > sy1) sy1 = y
      }
      if (sx1 - sx0 < 0.6 && sy1 - sy0 < 0.6) continue
      polyRings.push(use)
      d.push(toPath(use))
    }
    if (d.length) {
      land.push(d.join(''))
      testPolys.push(polyRings)
      polysKept++
    }
  }
}

const grat = []
for (let lo = -10; lo < LON1; lo += 5) {
  const [x1, y1] = pxRaw(lo, LAT0)
  const [x2, y2] = pxRaw(lo, LAT1)
  grat.push(`M${x1} ${y1}L${x2} ${y2}`)
}
for (let la = 35; la < LAT1; la += 5) {
  const [x1, y1] = pxRaw(LON0, la)
  const [x2, y2] = pxRaw(LON1, la)
  grat.push(`M${x1} ${y1}L${x2} ${y2}`)
}

const body = `/**
 * 歐洲底圖（自動生成，不要手改）
 *
 * 資料：Natural Earth 1:50m 陸地（world-atlas@2 countries-50m.json，公有領域）
 * 生成：node scripts/gen_europe_base.mjs scripts/.cache/countries-50m.json
 * 投影：等圓柱；畫面經 ${LON0}–${LON1}°E、緯 ${LAT0}–${LAT1}°N；畫布 ${W}×${H}
 * 渲染：陸地 path 用 fill-rule="evenodd"；勢力範圍用 clipPath 夾於陸地之上
 */

export const EUROPE_WAR_W = ${W}
export const EUROPE_WAR_H = ${H}
export const EUROPE_LON0 = ${LON0}
export const EUROPE_LON1 = ${LON1}
export const EUROPE_LAT0 = ${LAT0}
export const EUROPE_LAT1 = ${LAT1}

/** 經緯度 -> 畫布像素（同底圖同一套坐標；西經 12° 至東經 65° 無須換日線折回） */
export function europePx(lon: number, lat: number): [number, number] {
  return [
    +(((lon - EUROPE_LON0) / (EUROPE_LON1 - EUROPE_LON0)) * EUROPE_WAR_W).toFixed(1),
    +(((EUROPE_LAT1 - lat) / (EUROPE_LAT1 - EUROPE_LAT0)) * EUROPE_WAR_H).toFixed(1),
  ]
}

export const EUROPE_GRATICULE: string[] = [
${grat.map((dd) => `  '${dd}',`).join('\n')}
]

export const EUROPE_LAND: string[] = [
${land.map((dd) => `  '${dd}',`).join('\n')}
]
`

fs.writeFileSync(OUT, body, 'utf8')
const bytes = Buffer.byteLength(body)
console.log(`rings in=${ringsIn} polys=${polysKept} grat=${grat.length} asset=${(bytes / 1024).toFixed(0)}KB`)

const isLandEvenOdd = (p) =>
  testPolys.some((polyRings) => {
    let hit = false
    for (const r of polyRings) if (inside(r, p)) hit = !hit
    return hit
  })

const MARKS = [
  ['倫敦', -0.12, 51.51, true],
  ['愛丁堡（內陸）', -3.22, 55.90, true],
  ['巴黎', 2.35, 48.86, true],
  ['里昂', 4.83, 45.76, true],
  ['柏林', 13.40, 52.52, true],
  ['慕尼黑', 11.58, 48.14, true],
  ['羅馬', 12.50, 41.90, true],
  ['米蘭', 9.19, 45.46, true],
  ['馬德里', -3.70, 40.42, true],
  ['塞維亞', -5.98, 37.39, true],
  ['華沙', 21.01, 52.23, true],
  ['基輔', 30.52, 50.45, true],
  ['布加勒斯特', 26.10, 44.43, true],
  ['布魯塞爾', 4.35, 50.85, true],
  ['莫斯科', 37.62, 55.76, true],
  ['北海中央', 3.0, 56.0, false],
  ['英吉利海峽中央', -2.0, 49.8, false],
  ['比斯開灣中央', -5.0, 45.0, false],
  ['西地中海中央', 5.0, 39.5, false],
  ['亞得里亞海中央', 15.5, 43.0, false],
  ['波羅的海中央', 19.0, 57.5, false],
  ['黑海中央', 34.0, 43.0, false],
  ['裏海北部中央', 50.5, 43.0, false],
]
let bad = 0
for (const [name, lo, la, wantLand] of MARKS) {
  const p = pxRaw(lo, la)
  const hit = isLandEvenOdd(p)
  const ok = hit === wantLand
  if (!ok) bad++
  console.log(`  ${ok ? 'OK ' : 'BAD'} ${name} -> ${hit ? '陸' : '海'}（期望${wantLand ? '陸' : '海'}）`)
}
console.log(bad === 0 ? '地標驗證全部通過' : `地標驗證 ${bad} 項不符`)
if (bad) process.exit(1)
