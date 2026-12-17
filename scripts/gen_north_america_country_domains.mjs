#!/usr/bin/env node
/**
 * gen_north_america_country_domains.mjs — 北美洲三國領域環（美國／加拿大／墨西哥）生成器
 *
 * 方法：讀取 Natural Earth 1:10m 國界多邊形（world-atlas@2 countries-10m.json，公有領域；
 *       數碼 id：美國 840、加拿大 124、墨西哥 484），依序以剩餘國土做差
 *       （remaining = difference(remaining, env)），最後一項 env 為 null 承接該國剩餘領土。
 *
 * 輸出：src/geo/northAmericaCountryDomains.ts
 * 用法：node scripts/gen_north_america_country_domains.mjs [scripts/.cache/countries-10m.json]
 */
import fs from 'node:fs'
import path from 'node:path'
import polygonClipping from 'polygon-clipping'
import { ringOf, simplifyRing, area, bboxOf } from './geo_lib.mjs'

function loadRawCountryMultiPolygon(srcPath, numericId) {
  const topo = JSON.parse(fs.readFileSync(srcPath, 'utf8'))
  const geoms = topo.objects.countries?.geometries ?? []
  const multi = []
  for (const g of geoms) {
    if (!g || String(g.id).padStart(3, '0') !== String(numericId).padStart(3, '0')) continue
    const polygons = g.type === 'Polygon' ? [g.arcs] : g.type === 'MultiPolygon' ? g.arcs : []
    for (const rings of polygons) {
      const ringsOut = rings.map((arcIdxs) => ringOf(topo, arcIdxs)).filter((r) => r.length >= 3)
      if (ringsOut.length) multi.push(ringsOut)
    }
  }
  if (!multi.length) throw new Error(`Natural Earth countries 找不到 id ${numericId} 的多邊形`)
  return multi
}

const SRC = process.argv[2] || 'scripts/.cache/countries-10m.json'
const OUT = path.resolve(import.meta.dirname, '../src/geo/northAmericaCountryDomains.ts')
const TOL = Number(process.env.TOL || 0.04)
const NOISE_DEG = Number(process.env.NOISE_DEG || 0.12)

const rect = (w, s, e, n) => [
  [w, s],
  [e, s],
  [e, n],
  [w, n],
]

function segInt(a, b, c, d) {
  const d1 = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
  const d2 = (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0])
  const d3 = (c[0] - d[0]) * (a[1] - c[1]) - (c[1] - d[1]) * (a[0] - c[0])
  const d4 = (c[0] - d[0]) * (b[1] - c[1]) - (c[1] - d[1]) * (b[0] - c[0])
  return (d1 > 0) !== (d2 > 0) && (d3 > 0) !== (d4 > 0)
}

function firstCrossing(ring) {
  const n = ring.length
  for (let i = 0; i < n; i++) {
    const a = ring[i]
    const b = ring[(i + 1) % n]
    for (let j = i + 2; j < i + n - 1; j++) {
      if (segInt(a, b, ring[j % n], ring[(j + 1) % n])) return [i, j % n]
    }
  }
  return null
}

function uncrossRing(ring) {
  let cur = ring.map((p) => [p[0], p[1]])
  for (let guard = 0; guard < 50; guard++) {
    const n = cur.length
    if (n < 5) return cur
    const cross = firstCrossing(cur)
    if (!cross) return cur
    const [i, j] = cross
    cur = cur.slice(i).concat(cur.slice(0, i))
    const jj = j >= i ? j - i : j - i + n
    cur = jj + 1 >= n - jj - 1 ? cur.slice(0, jj + 1) : cur.slice(jj + 1)
  }
  return cur
}

function extractRings(id, clipped, tol = TOL, noise = NOISE_DEG) {
  const rings = []
  for (const poly of clipped || []) {
    const outer = poly[0]
    if (!outer || outer.length < 4) continue
    const b = bboxOf(outer)
    if (b.maxX - b.minX < noise && b.maxY - b.minY < noise) continue
    let r = simplifyRing(outer, tol)
    if (r.length < 3) continue
    r = uncrossRing(r)
    if (r.length < 3) continue
    rings.push({ ring: r, a: area(r) })
  }
  rings.sort((x, y) => y.a - x.a)
  if (!rings.length) throw new Error(`${id} 剪裁結果為空`)
  return rings.map((x) => x.ring)
}

function fmtRing(ring, indent) {
  const pts = ring.map(([lo, la]) => `[${lo.toFixed(2)}, ${la.toFixed(2)}]`)
  const rows = []
  for (let i = 0; i < pts.length; i += 6) {
    rows.push(`${indent}  ${pts.slice(i, i + 6).join(', ')},`)
  }
  return `[\n${rows.join('\n')}\n${indent}]`
}

const GROUPS = [
  {
    exportName: 'USA_DOMAINS',
    clipTo: '840',
    bounds: rect(-126.0, 24.0, -66.0, 50.0),
    doc: '美國本土四十八州：東岸十三州（阿帕拉契山脊為西界）、南方與墨西哥灣（梅森—狄克遜線與俄亥俄河為北界）、中西部大湖與大平原（洛磯山前緣為西界）、西部洛磯山與太平洋岸（1:10m 國界依序差集剪裁）',
    items: [
      {
        id: 'us_east',
        name: '東岸十三州與大西洋沿岸（華盛頓・紐約・費城・波士頓）',
        // 沿阿帕拉契山脊—阿勒格尼高原—波多馬克河—梅森狄克遜線劃出東岸十三州核心
        env: [
          [-75.2, 36.55], [-77.4, 36.55], [-79.2, 36.6], [-80.6, 37.3],
          [-81.1, 38.4], [-80.5, 39.7], [-80.2, 41.2], [-79.1, 42.9],
          [-76.2, 44.3], [-73.5, 45.2], [-66.0, 48.0], [-66.0, 36.5],
        ],
      },
      {
        id: 'us_south',
        name: '美國南方與墨西哥灣沿岸（亞特蘭大・紐奧良・休士頓・達拉斯）',
        // 北界循維吉尼亞南界—坎伯蘭山—俄亥俄河—密蘇里南界—紅河至西德州格蘭德河
        env: [
          [-106.5, 24.0], [-74.5, 24.0], [-75.2, 36.55], [-79.2, 36.6],
          [-82.2, 37.2], [-84.8, 37.5], [-87.6, 37.2], [-89.4, 36.9],
          [-91.5, 36.5], [-94.6, 36.5], [-97.4, 35.4], [-100.0, 35.8],
          [-103.2, 36.4], [-106.5, 32.2],
        ],
      },
      {
        id: 'us_midwest',
        name: '中西部大湖區與大平原（芝加哥・聖路易・底特律・明尼亞波利斯）',
        // 東接阿帕拉契西麓、南沿俄亥俄河與密蘇里南界、西止洛磯山前緣（丹佛在西側）
        env: [
          [-103.2, 36.4], [-103.8, 38.5], [-104.2, 40.8], [-104.3, 43.2],
          [-104.5, 45.8], [-104.2, 49.5], [-80.0, 49.5], [-79.1, 42.9],
          [-80.2, 41.2], [-80.5, 39.7], [-81.1, 38.4], [-82.2, 37.2],
          [-84.8, 37.5], [-87.6, 37.2], [-89.4, 36.9], [-94.6, 36.5],
          [-100.0, 35.8],
        ],
      },
      {
        id: 'us_west',
        name: '西部洛磯山與太平洋沿岸（丹佛・舊金山・洛杉磯・西雅圖）',
        env: null,
      },
    ],
  },
  {
    exportName: 'CANADA_DOMAINS',
    clipTo: '124',
    bounds: rect(-141.0, 41.5, -52.0, 70.0),
    doc: '加拿大：安大略與大湖區（東循渥太華河、西沿林木湖）、魁北克與大西洋諸省、中部大草原（西止洛磯山分水嶺）、不列顛哥倫比亞與北方領地（1:10m 國界依序差集剪裁）',
    items: [
      {
        id: 'ca_ontario',
        name: '安大略與大湖區核心（渥太華・多倫多）',
        // 東界循聖羅倫斯河—渥太華河谷—阿比蒂比河至詹姆斯灣；西界循曼尼托巴省界
        env: [
          [-95.15, 48.8], [-95.15, 52.8], [-89.0, 57.0], [-79.5, 52.2],
          [-79.5, 47.6], [-77.4, 46.2], [-75.5, 45.55], [-74.35, 45.15],
          [-75.5, 41.5], [-84.0, 41.5], [-90.5, 47.2],
        ],
      },
      {
        id: 'ca_atlantic',
        name: '魁北克與大西洋諸省（魁北克市・蒙特婁・哈利法克斯）',
        env: [
          [-79.5, 47.6], [-79.5, 62.6], [-52.0, 62.6], [-52.0, 43.0],
          [-74.35, 43.0], [-74.35, 45.15], [-75.5, 45.55], [-77.4, 46.2],
        ],
      },
      {
        id: 'ca_prairies',
        name: '中部大草原諸省（溫尼伯・卡加利・愛德蒙頓）',
        // 西界循洛磯山分水嶺斜向西北（卡加利・愛德蒙頓在東，卑詩省喬治王子城在西）
        env: [
          [-114.8, 48.8], [-115.6, 50.8], [-117.6, 52.4], [-119.4, 54.0],
          [-120.0, 56.5], [-120.0, 60.0], [-94.0, 60.0], [-95.15, 52.8],
          [-95.15, 48.8],
        ],
      },
      {
        id: 'ca_west_north',
        name: '不列顛哥倫比亞與北方領地（溫哥華・育空・西北地區）',
        env: null,
      },
    ],
  },
  {
    exportName: 'MEXICO_DOMAINS',
    clipTo: '484',
    bounds: rect(-118.0, 14.0, -86.0, 33.0),
    doc: '墨西哥：中部高原谷地（東西馬德雷山脈與跨墨西哥火山帶）、南方瓦哈卡與猶加敦、東北高原與墨西哥灣北岸、西北高原與下加利福尼亞（1:10m 國界依序差集剪裁）',
    items: [
      {
        id: 'mx_central',
        name: '墨西哥谷地與中部高原（墨西哥城・普埃布拉・瓜達拉哈拉）',
        // 循西馬德雷山南麓—巴希奧盆地—墨西哥谷地—南馬德雷山北緣
        env: [
          [-105.6, 19.6], [-105.4, 21.3], [-103.6, 22.1], [-101.8, 21.8],
          [-100.1, 21.6], [-98.4, 21.4], [-96.6, 20.5], [-96.3, 19.1],
          [-97.4, 18.4], [-99.2, 18.1], [-101.4, 18.2], [-103.6, 18.6],
        ],
      },
      {
        id: 'mx_south',
        name: '南方瓦哈卡・恰帕斯與猶加敦半島（瓦哈卡・梅里達）',
        env: [
          [-101.4, 14.0], [-86.0, 14.0], [-86.0, 22.0], [-96.6, 20.5],
          [-96.3, 19.1], [-97.4, 18.4], [-99.2, 18.1], [-101.4, 18.2],
        ],
      },
      {
        id: 'mx_north_east',
        name: '東北高原與墨西哥灣北岸（蒙特雷・聖路易斯波托西）',
        // 西界循西馬德雷山東麓—奇瓦瓦沙漠分界（蒙特雷・聖路易斯波托西在東，奇瓦瓦在西）
        env: [
          [-103.6, 22.1], [-103.8, 24.4], [-103.6, 26.8], [-103.2, 29.8],
          [-96.0, 29.8], [-96.0, 20.5], [-98.4, 21.4], [-100.1, 21.6],
          [-101.8, 21.8],
        ],
      },
      {
        id: 'mx_north_west',
        name: '西北高原與下加利福尼亞（奇瓦瓦・埃莫西約）',
        env: null,
      },
    ],
  },
]

const blocks = []
for (const g of GROUPS) {
  console.log(`\n${g.exportName} (clipTo=${g.clipTo}):`)
  let remaining = loadRawCountryMultiPolygon(SRC, g.clipTo)
  if (g.bounds) {
    const b = g.bounds.map(([lo, la]) => [lo, la])
    b.push(b[0])
    remaining = polygonClipping.intersection(remaining, [[b]]) || []
  }
  const lines = [`/** ${g.doc} */`, `export const ${g.exportName}: DeepDiveDomain[] = [`]
  for (const item of g.items) {
    let rings
    if (item.env === null) {
      rings = extractRings(item.id, remaining, TOL, NOISE_DEG)
      remaining = []
    } else {
      const closed = item.env.map(([lo, la]) => [lo, la])
      closed.push(closed[0])
      const clipped = polygonClipping.intersection(remaining, [[closed]])
      remaining = polygonClipping.difference(remaining, [[closed]]) || []
      rings = extractRings(item.id, clipped, TOL, NOISE_DEG)
    }
    const totalPts = rings.reduce((s, r) => s + r.length, 0)
    console.log(`  ${item.id.padEnd(18)} rings=${rings.length} pts=${totalPts}`)
    lines.push('  {')
    lines.push(`    id: '${item.id}',`)
    lines.push(`    name: '${item.name}',`)
    if (rings.length === 1) {
      lines.push(`    d: poly(${fmtRing(rings[0], '    ')}),`)
    } else {
      lines.push('    d: polys([')
      for (const r of rings) lines.push(`      ${fmtRing(r, '      ')},`)
      lines.push('    ]),')
    }
    lines.push('  },')
  }
  lines.push(']')
  blocks.push(lines.join('\n'))
}

// ViewBoxes in northAmericaPx (-170..-52E -> 0..1600, 14..72N -> 1000..0)
const viewOf = (w, s, e, n) => {
  const x = +(((w - -170) / 118) * 1600).toFixed(1)
  const y = +(((72 - n) / 58) * 1000).toFixed(1)
  const bw = +(((e - w) / 118) * 1600).toFixed(1)
  const bh = +(((n - s) / 58) * 1000).toFixed(1)
  return `{ x: ${x}, y: ${y}, w: ${bw}, h: ${bh} }`
}

const outText = `/**
 * 北美洲三國（美國／加拿大／墨西哥）之領域名海岸剪裁多邊形與矢量底圖
 *
 * 生成：node scripts/gen_north_america_country_domains.mjs scripts/.cache/countries-10m.json
 * 資料：Natural Earth 1:10m 陸地（world-atlas@2 countries-10m.json，公有領域）；
 *       三國以 countries-10m 之多邊形（數碼 id 840／124／484）逐項依序差集剪裁。
 * 投影：\`northAmericaPx(lon, lat)\`（等圓柱，西經 170° 至西經 52°、北緯 14–72°，畫布 1600×1000），
 *       與 \`northAmericaWarBase.ts\` 同一套座標；頂點一律以經緯度撰寫，不手填畫布像素。
 */

import type { DeepDiveDomain, DeepDiveVectorBasemap } from '../japanEras/deepDiveTypes'
import { NORTH_AMERICA_GRATICULE, NORTH_AMERICA_LAND, northAmericaPx } from './northAmericaWarBase'

const round1 = (n: number): number => Math.round(n * 10) / 10

export function poly(coords: [number, number][]): string {
  const parts = coords.map(([lon, lat], i) => {
    const [x, y] = northAmericaPx(lon, lat)
    return \`\${i === 0 ? 'M' : 'L'} \${round1(x)} \${round1(y)}\`
  })
  return \`\${parts.join(' ')} Z\`
}

export function polys(rings: [number, number][][]): string {
  return rings.map(poly).join(' ')
}

export const NORTH_AMERICA_COUNTRY_BASEMAPS: Record<
  'usa' | 'canada' | 'mexico',
  DeepDiveVectorBasemap
> = {
  usa: {
    land: NORTH_AMERICA_LAND,
    graticule: NORTH_AMERICA_GRATICULE,
    w: 1600,
    h: 1000,
    credit: 'Natural Earth 1:50m 陸地（公有領域）',
    title: '美國本土歷史示意（今測海岸線）',
    view: ${viewOf(-128.0, 23.0, -64.0, 51.0)},
  },
  canada: {
    land: NORTH_AMERICA_LAND,
    graticule: NORTH_AMERICA_GRATICULE,
    w: 1600,
    h: 1000,
    credit: 'Natural Earth 1:50m 陸地（公有領域）',
    title: '加拿大歷史示意（今測海岸線）',
    view: ${viewOf(-144.0, 41.0, -52.0, 71.0)},
  },
  mexico: {
    land: NORTH_AMERICA_LAND,
    graticule: NORTH_AMERICA_GRATICULE,
    w: 1600,
    h: 1000,
    credit: 'Natural Earth 1:50m 陸地（公有領域）',
    title: '墨西哥歷史示意（今測海岸線）',
    view: ${viewOf(-119.5, 14.0, -85.0, 33.8)},
  },
}

${blocks.join('\n\n')}
`

fs.writeFileSync(OUT, outText, 'utf8')
console.log(`\n已生成 ${OUT}`)
