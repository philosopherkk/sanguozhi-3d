#!/usr/bin/env node
/**
 * gen_mena_country_domains.mjs — 西亞與北非四國領域環（埃及／伊朗／伊拉克／土耳其）生成器
 *
 * 方法：讀取 Natural Earth 1:10m 國界多邊形（world-atlas@2 countries-10m.json，公有領域；
 *       數碼 id：埃及 818、伊朗 364、伊拉克 368、土耳其 792），逐項以剩餘國土依序做差
 *       （remaining = difference(remaining, env)），最後一項 env 為 null 承接該國剩餘領土，
 *       由構造保證零重疊、零漏島、鄰國陸地不入色。
 *
 * 輸出：src/geo/menaCountryDomains.ts（以 poly(...)／polys(...) 寫回經緯度頂點，
 *       供 scripts/check_country_ring_landmarks.py 直接解析驗收）。
 * 用法：node scripts/gen_mena_country_domains.mjs [scripts/.cache/countries-10m.json]
 */
import fs from 'node:fs'
import path from 'node:path'
import polygonClipping from 'polygon-clipping'
import { ringOf, simplifyRing, area, bboxOf } from './geo_lib.mjs'

/** 讀取單一國家的原始經緯度 MultiPolygon（不經亞洲 60°E 接縫折回，適用東經 15–75°） */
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
const OUT = path.resolve(import.meta.dirname, '../src/geo/menaCountryDomains.ts')
const TOL = Number(process.env.TOL || 0.025)
const NOISE_DEG = Number(process.env.NOISE_DEG || 0.08)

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
    exportName: 'EGYPT_DOMAINS',
    clipTo: '818',
    doc: '埃及：西奈半島、下埃及三角洲、中上埃及尼羅河谷與西部沙漠（1:10m 國界依序差集剪裁）',
    items: [
      {
        id: 'eg_sinai',
        name: '西奈半島與蘇伊士東岸',
        env: [
          [32.35, 31.6],
          [35.4, 31.6],
          [35.4, 27.4],
          [32.45, 27.4],
          [32.3, 29.9],
        ],
      },
      {
        id: 'eg_lower',
        name: '下埃及（尼羅河三角洲・開羅・亞歷山大）',
        env: rect(28.5, 29.2, 32.6, 32.0),
      },
      {
        id: 'eg_upper',
        name: '中上埃及（尼羅河谷・底比斯・阿斯旺）',
        env: rect(29.8, 21.5, 37.5, 29.2),
      },
      {
        id: 'eg_west',
        name: '西部沙漠與綠洲',
        env: null,
      },
    ],
  },
  {
    exportName: 'IRAN_DOMAINS',
    clipTo: '364',
    doc: '伊朗：西北高原、西南與法爾斯、呼羅珊與東部高原、中部高原（1:10m 國界依序差集剪裁）',
    items: [
      {
        id: 'ir_northwest',
        name: '西北伊朗（大不里士・阿塞拜疆・扎格羅斯北段）',
        env: rect(43.5, 34.0, 50.0, 40.5),
      },
      {
        id: 'ir_fars',
        name: '西南與法爾斯（波斯波利斯・設拉子・胡齊斯坦）',
        env: rect(46.0, 24.5, 56.5, 32.5),
      },
      {
        id: 'ir_khorasan',
        name: '呼羅珊與東部高原（馬什哈德・錫斯坦）',
        env: rect(55.5, 24.5, 64.0, 40.5),
      },
      {
        id: 'ir_central',
        name: '中部高原與裏海南岸（德黑蘭・伊斯法罕）',
        env: null,
      },
    ],
  },
  {
    exportName: 'IRAQ_DOMAINS',
    clipTo: '368',
    doc: '伊拉克：上美索不達米亞、中部兩河流域、下美索不達米亞與西部邊區（1:10m 國界依序差集剪裁）',
    items: [
      {
        id: 'iq_north',
        name: '上美索不達米亞與北部山地（摩蘇爾・亞述故地）',
        env: rect(40.5, 34.8, 46.8, 37.8),
      },
      {
        id: 'iq_central',
        name: '中部兩河流域（巴格達・巴比倫・薩邁拉）',
        env: rect(42.6, 31.8, 47.0, 34.8),
      },
      {
        id: 'iq_south',
        name: '下美索不達米亞與波斯灣口（巴斯拉・烏爾・蘇美爾）',
        env: rect(43.2, 28.5, 49.0, 31.8),
      },
      {
        id: 'iq_west',
        name: '西部安巴爾與沙漠邊區',
        env: null,
      },
    ],
  },
  {
    exportName: 'TURKEY_DOMAINS',
    clipTo: '792',
    doc: '土耳其：博斯普魯斯與愛琴海西岸、黑海沿岸、中部安納托利亞、東部安納托利亞（1:10m 國界依序差集剪裁）',
    items: [
      {
        id: 'tr_west',
        name: '色雷斯・博斯普魯斯與愛琴海（伊斯坦堡・伊茲密爾）',
        env: rect(25.2, 35.5, 30.8, 42.5),
      },
      {
        id: 'tr_blacksea',
        name: '黑海沿岸與本都（薩姆松・特拉布宗）',
        env: rect(30.8, 40.4, 42.2, 42.6),
      },
      {
        id: 'tr_central',
        name: '中部安納托利亞高原（安卡拉・孔亞・赫梯故地）',
        env: rect(30.8, 35.5, 37.5, 40.4),
      },
      {
        id: 'tr_east',
        name: '東部安納托利亞與上幼發拉底（迪亞巴克爾・凡城）',
        env: null,
      },
    ],
  },
]

const blocks = []
for (const g of GROUPS) {
  console.log(`\n${g.exportName} (clipTo=${g.clipTo}):`)
  let remaining = loadRawCountryMultiPolygon(SRC, g.clipTo)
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
    console.log(`  ${item.id.padEnd(16)} rings=${rings.length} pts=${totalPts}`)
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

// ViewBoxes in menaPx (15–75E -> 0..1600, 10–48N -> 1000..0)
const viewOf = (w, s, e, n) => {
  const x = +(((w - 15) / 60) * 1600).toFixed(1)
  const y = +(((48 - n) / 38) * 1000).toFixed(1)
  const bw = +(((e - w) / 60) * 1600).toFixed(1)
  const bh = +(((n - s) / 38) * 1000).toFixed(1)
  return `{ x: ${x}, y: ${y}, w: ${bw}, h: ${bh} }`
}

const outText = `/**
 * 埃及・伊朗・伊拉克・土耳其之領域名海岸剪裁多邊形與矢量底圖
 *
 * 生成：node scripts/gen_mena_country_domains.mjs scripts/.cache/countries-10m.json
 * 資料：Natural Earth 1:10m 陸地（world-atlas@2 countries-10m.json，公有領域）；
 *       四國以 countries-10m 之各國多邊形（數碼 id 818／364／368／792）
 *       逐項依序差集剪裁，鄰國陸地不入色，剩餘領土由該國最後一區承接。
 * 投影：\`menaPx(lon, lat)\`（等圓柱，東經 15–75°、北緯 10–48°，畫布 1600×1000），
 *       與 \`menaWarBase.ts\` 同一套座標；頂點一律以經緯度撰寫，不手填畫布像素。
 * 注意：海岸線已剪裁至 1:10m 真實岸線，惟內陸分區與國界線仍為通說範圍示意，
 *       非現代行政區界或地籍界線；歷代政權界線之分歧見對應事件與 \`territoryByYear\` 之註解。
 */

import type { DeepDiveDomain, DeepDiveVectorBasemap } from '../japanEras/deepDiveTypes'
import { MENA_GRATICULE, MENA_LAND, menaPx } from './menaWarBase'

const round1 = (n: number): number => Math.round(n * 10) / 10

/** 經緯度頂點序列 → SVG path（\`M x y L … Z\`，保留一位小數） */
export function poly(coords: [number, number][]): string {
  const parts = coords.map(([lon, lat], i) => {
    const [x, y] = menaPx(lon, lat)
    return \`\${i === 0 ? 'M' : 'L'} \${round1(x)} \${round1(y)}\`
  })
  return \`\${parts.join(' ')} Z\`
}

/** 多島嶼或多段陸環合寫為單一 SVG path（保留主環居首，供地標檢查與海岸線繪製共用） */
export function polys(rings: [number, number][][]): string {
  return rings.map(poly).join(' ')
}

/** 西亞與北非四國矢量底圖（框住該國與周邊，陸地與經緯線同 MENA 底圖） */
export const MENA_COUNTRY_BASEMAPS: Record<
  'egypt' | 'iran' | 'iraq' | 'turkey',
  DeepDiveVectorBasemap
> = {
  egypt: {
    land: MENA_LAND,
    graticule: MENA_GRATICULE,
    w: 1600,
    h: 1000,
    credit: 'Natural Earth 1:50m 陸地（公有領域）',
    title: '埃及歷史示意（今測海岸線）',
    view: ${viewOf(23.5, 21.0, 38.5, 32.8)},
  },
  iran: {
    land: MENA_LAND,
    graticule: MENA_GRATICULE,
    w: 1600,
    h: 1000,
    credit: 'Natural Earth 1:50m 陸地（公有領域）',
    title: '伊朗高原歷史示意（今測海岸線）',
    view: ${viewOf(43.0, 24.0, 64.5, 40.8)},
  },
  iraq: {
    land: MENA_LAND,
    graticule: MENA_GRATICULE,
    w: 1600,
    h: 1000,
    credit: 'Natural Earth 1:50m 陸地（公有領域）',
    title: '兩河流域歷史示意（今測海岸線）',
    view: ${viewOf(37.8, 28.2, 49.8, 38.3)},
  },
  turkey: {
    land: MENA_LAND,
    graticule: MENA_GRATICULE,
    w: 1600,
    h: 1000,
    credit: 'Natural Earth 1:50m 陸地（公有領域）',
    title: '安納托利亞歷史示意（今測海岸線）',
    view: ${viewOf(24.8, 35.0, 45.8, 43.0)},
  },
}

${blocks.join('\n\n')}
`

fs.writeFileSync(OUT, outText, 'utf8')
console.log(`\n已生成 ${OUT}`)
