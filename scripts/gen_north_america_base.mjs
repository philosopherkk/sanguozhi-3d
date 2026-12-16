#!/usr/bin/env node
/**
 * gen_north_america_base.mjs — 北美洲（美國／加拿大／墨西哥共用）矢量底圖（經緯度註冊，非手繪）
 *
 * 來源：Natural Earth 1:50m 陸地（world-atlas@2 countries-50m.json，公有領域）
 * 輸出：src/geo/northAmericaWarBase.ts —— 陸地輪廓 SVG path + 經緯網 + northAmericaPx(lon,lat)
 *
 * 坐標系：等圓柱投影；畫面經 -170–-52°E、緯 14–72°N；畫布 1600×1000。
 * 西起阿拉斯加至東起紐芬蘭、北起北極群島至南起猶加敦與加勒比海北緣，全境位於西半球不跨換日線。
 */
import fs from 'node:fs'
import path from 'node:path'

const SRC = process.argv[2] || 'scripts/.cache/countries-50m.json'
const OUT = path.resolve(import.meta.dirname, '../src/geo/northAmericaWarBase.ts')

const LON0 = -170
const LON1 = -52
const LAT0 = 14
const LAT1 = 72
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
for (let lo = -160; lo < LON1; lo += 10) {
  const [x1, y1] = pxRaw(lo, LAT0)
  const [x2, y2] = pxRaw(lo, LAT1)
  grat.push(`M${x1} ${y1}L${x2} ${y2}`)
}
for (let la = 20; la < LAT1; la += 10) {
  const [x1, y1] = pxRaw(LON0, la)
  const [x2, y2] = pxRaw(LON1, la)
  grat.push(`M${x1} ${y1}L${x2} ${y2}`)
}

const body = `/**
 * 北美洲底圖（自動生成，不要手改）
 *
 * 資料：Natural Earth 1:50m 陸地（world-atlas@2 countries-50m.json，公有領域）
 * 生成：node scripts/gen_north_america_base.mjs scripts/.cache/countries-50m.json
 * 投影：等圓柱；畫面經 ${LON0}–${LON1}°E、緯 ${LAT0}–${LAT1}°N；畫布 ${W}×${H}
 * 渲染：陸地 path 用 fill-rule="evenodd"；勢力範圍用 clipPath 夾於陸地之上
 */

export const NORTH_AMERICA_WAR_W = ${W}
export const NORTH_AMERICA_WAR_H = ${H}
export const NORTH_AMERICA_LON0 = ${LON0}
export const NORTH_AMERICA_LON1 = ${LON1}
export const NORTH_AMERICA_LAT0 = ${LAT0}
export const NORTH_AMERICA_LAT1 = ${LAT1}

/** 經緯度 -> 畫布像素（同底圖同一套坐標；西經 170° 至西經 52° 無須換日線折回） */
export function northAmericaPx(lon: number, lat: number): [number, number] {
  return [
    +(((lon - NORTH_AMERICA_LON0) / (NORTH_AMERICA_LON1 - NORTH_AMERICA_LON0)) * NORTH_AMERICA_WAR_W).toFixed(1),
    +(((NORTH_AMERICA_LAT1 - lat) / (NORTH_AMERICA_LAT1 - NORTH_AMERICA_LAT0)) * NORTH_AMERICA_WAR_H).toFixed(1),
  ]
}

export const NORTH_AMERICA_GRATICULE: string[] = [
${grat.map((dd) => `  '${dd}',`).join('\n')}
]

export const NORTH_AMERICA_LAND: string[] = [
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
  ['華盛頓', -77.04, 38.91, true],
  ['芝加哥', -87.65, 41.88, true],
  ['丹佛', -104.99, 39.74, true],
  ['亞特蘭大', -84.39, 33.75, true],
  ['達拉斯', -96.80, 32.78, true],
  ['渥太華', -75.70, 45.42, true],
  ['蒙特婁', -73.57, 45.50, true],
  ['溫尼伯', -97.14, 49.90, true],
  ['卡加利', -114.07, 51.05, true],
  ['墨西哥城', -99.13, 19.43, true],
  ['瓜達拉哈拉', -103.35, 20.66, true],
  ['蒙特雷', -100.32, 25.69, true],
  ['墨西哥灣中央', -90.0, 25.0, false],
  ['哈德遜灣中央', -85.0, 60.0, false],
  ['大西洋西岸外海', -65.0, 35.0, false],
  ['東太平洋外海', -125.0, 30.0, false],
  ['加勒比海北部', -78.0, 17.5, false],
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
