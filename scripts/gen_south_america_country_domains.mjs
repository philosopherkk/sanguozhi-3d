#!/usr/bin/env node
/**
 * gen_south_america_country_domains.mjs — 南美洲五國領域環（巴西／哥倫比亞／阿根廷／秘魯／委內瑞拉）生成器
 *
 * 數碼 id：巴西 076、哥倫比亞 170、阿根廷 032、秘魯 604、委內瑞拉 862。
 * 輸出：src/geo/southAmericaCountryDomains.ts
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
      const ringsOut = rings
        .map((arcIdxs) => {
          let r = ringOf(topo, arcIdxs)
          if (r.length > 50) r = simplifyRing(r, 0.01)
          r = uncrossRing(r).map(([lo, la]) => [+lo.toFixed(4), +la.toFixed(4)])
          if (r.length >= 3 && (r[0][0] !== r[r.length - 1][0] || r[0][1] !== r[r.length - 1][1])) {
            r.push([r[0][0], r[0][1]])
          }
          return r
        })
        .filter((r) => r.length >= 4)
      if (ringsOut.length) multi.push(ringsOut)
    }
  }
  if (!multi.length) throw new Error(`Natural Earth countries 找不到 id ${numericId} 的多邊形`)
  return multi
}

const SRC = process.argv[2] || 'scripts/.cache/countries-10m.json'
const OUT = path.resolve(import.meta.dirname, '../src/geo/southAmericaCountryDomains.ts')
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
    exportName: 'BRAZIL_DOMAINS',
    clipTo: '076',
    doc: '巴西：東北巴伊亞、東南咖啡都會核心、南方大草原、亞馬遜與中西部高原（1:10m 國界依序差集剪裁）',
    items: [
      {
        id: 'br_northeast',
        name: '東北甘蔗種植園與巴伊亞（薩爾瓦多・勒西菲・福塔雷薩）',
        env: rect(-46.0, -15.0, -34.0, 0.0),
      },
      {
        id: 'br_southeast',
        name: '東南咖啡與都會核心（里約熱內盧・聖保羅・米納斯吉拉斯）',
        env: rect(-52.5, -24.8, -38.5, -17.0),
      },
      {
        id: 'br_south',
        name: '南方草原與巴拉那（阿雷格里港・庫里奇巴）',
        env: rect(-58.0, -34.5, -47.0, -24.8),
      },
      {
        id: 'br_amazon_west',
        name: '亞馬遜雨林與中西部高原（巴西利亞・瑪瑙斯・貝倫）',
        env: null,
      },
    ],
  },
  {
    exportName: 'COLOMBIA_DOMAINS',
    clipTo: '170',
    bounds: rect(-79.5, -4.5, -66.5, 12.8),
    doc: '哥倫比亞：加勒比海沿岸、安第斯波哥大核心、太平洋與考卡山谷、東部草原與亞馬遜（1:10m 國界依序差集剪裁）',
    items: [
      {
        id: 'co_caribbean',
        name: '加勒比海沿岸與馬格達萊納下游（卡塔赫納・巴蘭幾亞）',
        env: rect(-77.5, 8.2, -71.0, 12.8),
      },
      {
        id: 'co_andes_north',
        name: '安第斯中北部與波哥大高原（波哥大・麥德林・布卡拉曼加）',
        env: rect(-76.8, 3.8, -72.0, 8.2),
      },
      {
        id: 'co_pacific_south',
        name: '太平洋沿岸與考卡山谷（卡利・波帕揚・帕斯托）',
        env: rect(-79.5, 0.0, -75.0, 5.2),
      },
      {
        id: 'co_llanos_amazon',
        name: '東部大草原與亞馬遜低地（比亞維森西奧・萊蒂西亞）',
        env: null,
      },
    ],
  },
  {
    exportName: 'ARGENTINA_DOMAINS',
    clipTo: '032',
    bounds: rect(-74.0, -55.5, -53.0, -21.5),
    doc: '阿根廷：彭巴草原拉普拉塔、北方安第斯與美索不達米亞、庫約中段、巴塔哥尼亞與火地島（1:10m 國界依序差集剪裁）',
    items: [
      {
        id: 'ar_pampas',
        name: '彭巴草原與拉普拉塔河口（布宜諾斯艾利斯・羅薩里奧・哥多華）',
        env: rect(-66.0, -39.5, -56.0, -30.5),
      },
      {
        id: 'ar_north',
        name: '北方安第斯山麓與美索不達米亞（圖庫曼・薩爾塔・科連特斯）',
        env: rect(-69.0, -30.5, -53.0, -21.5),
      },
      {
        id: 'ar_cuyo',
        name: '庫約與安第斯中段（門多薩・聖胡安）',
        env: rect(-71.0, -37.5, -66.0, -29.0),
      },
      {
        id: 'ar_patagonia',
        name: '巴塔哥尼亞與火地島（內烏肯・巴里洛切・烏斯懷亞）',
        env: null,
      },
    ],
  },
  {
    exportName: 'PERU_DOMAINS',
    clipTo: '604',
    bounds: rect(-81.8, -18.8, -68.2, 0.2),
    doc: '秘魯：太平洋沿岸利馬、南部安第斯印加腹地、中北部安第斯山區、東部亞馬遜低地（1:10m 國界依序差集剪裁）',
    items: [
      {
        id: 'pe_andes_south',
        name: '南部安第斯高原與印加腹地（庫斯科・阿雷基帕・普諾）',
        env: rect(-75.2, -18.8, -68.2, -12.6),
      },
      {
        id: 'pe_coast',
        name: '太平洋沿岸與利馬核心（利馬・特魯希略・皮烏拉）',
        env: [
          [-81.8, -3.4],
          [-79.7, -5.2],
          [-78.9, -8.0],
          [-77.6, -10.5],
          [-76.0, -13.5],
          [-75.2, -16.2],
          [-81.8, -16.2],
        ],
      },
      {
        id: 'pe_andes_central',
        name: '中北部安第斯山區（卡哈馬卡・萬卡約・阿亞庫喬）',
        env: rect(-79.5, -13.5, -75.0, -5.0),
      },
      {
        id: 'pe_amazon',
        name: '東部亞馬遜低地（伊基托斯・普卡爾帕）',
        env: null,
      },
    ],
  },
  {
    exportName: 'VENEZUELA_DOMAINS',
    clipTo: '862',
    bounds: rect(-73.8, 0.5, -59.5, 12.6),
    doc: '委內瑞拉：西部馬拉開波與安第斯、中央海岸加拉加斯、奧里諾科草原東部、圭亞那高原（1:10m 國界依序差集剪裁）',
    items: [
      {
        id: 've_west',
        name: '馬拉開波湖與安第斯西部（馬拉開波・梅里達・巴基西梅托）',
        env: rect(-73.8, 7.0, -68.5, 12.6),
      },
      {
        id: 've_central',
        name: '加拉加斯中央海岸與瓦倫西亞盆地（加拉加斯・瓦倫西亞）',
        env: rect(-68.5, 9.2, -65.2, 11.2),
      },
      {
        id: 've_llanos',
        name: '奧里諾科草原與東部海岸（庫馬納・馬圖林・巴里納斯）',
        env: rect(-71.0, 8.2, -61.5, 11.2),
      },
      {
        id: 've_guayana',
        name: '圭亞那高原與奧里諾科以南（玻利瓦爾城・圭亞那城）',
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

// ViewBoxes in southAmericaPx (-84..-32E -> 0..1600, -56..14N -> 1000..0)
const viewOf = (w, s, e, n) => {
  const x = +(((w - -84) / 52) * 1600).toFixed(1)
  const y = +(((14 - n) / 70) * 1000).toFixed(1)
  const bw = +(((e - w) / 52) * 1600).toFixed(1)
  const bh = +(((n - s) / 70) * 1000).toFixed(1)
  return `{ x: ${x}, y: ${y}, w: ${bw}, h: ${bh} }`
}

const outText = `/**
 * 南美洲五國（巴西／哥倫比亞／阿根廷／秘魯／委內瑞拉）之領域名海岸剪裁多邊形與矢量底圖
 *
 * 生成：node scripts/gen_south_america_country_domains.mjs scripts/.cache/countries-10m.json
 * 資料：Natural Earth 1:10m 陸地（world-atlas@2 countries-10m.json，公有領域）；
 *       五國以 countries-10m 之多邊形（數碼 id 076／170／032／604／862）逐項依序差集剪裁。
 * 投影：\`southAmericaPx(lon, lat)\`（等圓柱，西經 84° 至西經 32°、南緯 56° 至北緯 14°，畫布 1600×1000），
 *       與 \`southAmericaWarBase.ts\` 同一套座標；頂點一律以經緯度撰寫，不手填畫布像素。
 */

import type { DeepDiveDomain, DeepDiveVectorBasemap } from '../japanEras/deepDiveTypes'
import { SOUTH_AMERICA_GRATICULE, SOUTH_AMERICA_LAND, southAmericaPx } from './southAmericaWarBase'

const round1 = (n: number): number => Math.round(n * 10) / 10

export function poly(coords: [number, number][]): string {
  const parts = coords.map(([lon, lat], i) => {
    const [x, y] = southAmericaPx(lon, lat)
    return \`\${i === 0 ? 'M' : 'L'} \${round1(x)} \${round1(y)}\`
  })
  return \`\${parts.join(' ')} Z\`
}

export function polys(rings: [number, number][][]): string {
  return rings.map(poly).join(' ')
}

export const SOUTH_AMERICA_COUNTRY_BASEMAPS: Record<
  'brazil' | 'colombia' | 'argentina' | 'peru' | 'venezuela',
  DeepDiveVectorBasemap
> = {
  brazil: {
    land: SOUTH_AMERICA_LAND,
    graticule: SOUTH_AMERICA_GRATICULE,
    w: 1600,
    h: 1000,
    credit: 'Natural Earth 1:50m 陸地（公有領域）',
    title: '巴西歷史示意（今測海岸線）',
    view: ${viewOf(-75.5, -35.0, -33.5, 6.5)},
  },
  colombia: {
    land: SOUTH_AMERICA_LAND,
    graticule: SOUTH_AMERICA_GRATICULE,
    w: 1600,
    h: 1000,
    credit: 'Natural Earth 1:50m 陸地（公有領域）',
    title: '哥倫比亞歷史示意（今測海岸線）',
    view: ${viewOf(-80.5, -5.0, -66.0, 13.5)},
  },
  argentina: {
    land: SOUTH_AMERICA_LAND,
    graticule: SOUTH_AMERICA_GRATICULE,
    w: 1600,
    h: 1000,
    credit: 'Natural Earth 1:50m 陸地（公有領域）',
    title: '阿根廷歷史示意（今測海岸線）',
    view: ${viewOf(-75.0, -56.0, -52.5, -20.5)},
  },
  peru: {
    land: SOUTH_AMERICA_LAND,
    graticule: SOUTH_AMERICA_GRATICULE,
    w: 1600,
    h: 1000,
    credit: 'Natural Earth 1:50m 陸地（公有領域）',
    title: '秘魯歷史示意（今測海岸線）',
    view: ${viewOf(-82.5, -19.5, -67.5, 0.8)},
  },
  venezuela: {
    land: SOUTH_AMERICA_LAND,
    graticule: SOUTH_AMERICA_GRATICULE,
    w: 1600,
    h: 1000,
    credit: 'Natural Earth 1:50m 陸地（公有領域）',
    title: '委內瑞拉歷史示意（今測海岸線）',
    view: ${viewOf(-74.5, 0.0, -59.0, 13.2)},
  },
}

${blocks.join('\n\n')}
`

fs.writeFileSync(OUT, outText, 'utf8')
console.log(`\n已生成 ${OUT}`)
