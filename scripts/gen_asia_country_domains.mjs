#!/usr/bin/env node
/**
 * gen_asia_country_domains.mjs — 四國領域環（韓／泰／越／馬）生成器
 *
 * 方法：每個領域的通說內陸多邊形（含分治線：韓 38 線 ko_central_n/s、越 17 度線 vn_central_n/s）
 *       與 Natural Earth 1:10m 陸地（world-atlas@2 countries-10m.json）求交集（polygon-clipping），
 *       使沿岸線貼合今測海岸線，並保留內陸分區與邊界斷言。
 *
 * 輸出：src/geo/asiaCountryDomains.ts（以 poly(...)／polys(...) 寫回經緯度頂點，
 *       供 scripts/check_country_ring_landmarks.py 直接解析驗收）。
 * 用法：node scripts/gen_asia_country_domains.mjs [scripts/.cache/countries-10m.json]
 */
import fs from 'node:fs'
import path from 'node:path'
import polygonClipping from 'polygon-clipping'
import { loadLandMultiPolygon, simplifyRing, area, bboxOf } from './geo_lib.mjs'

const SRC = process.argv[2] || 'scripts/.cache/countries-10m.json'
const OUT = path.resolve(import.meta.dirname, '../src/geo/asiaCountryDomains.ts')
const TOL = Number(process.env.TOL || 0.02)
const NOISE_DEG = Number(process.env.NOISE_DEG || 0.08)

function segInt(a, b, c, d) {
  const d1 = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
  const d2 = (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0])
  const d3 = (c[0] - d[0]) * (a[1] - c[1]) - (c[1] - d[1]) * (a[0] - c[0])
  const d4 = (c[0] - d[0]) * (b[1] - c[1]) - (c[1] - d[1]) * (b[0] - c[0])
  return (d1 > 0) !== (d2 > 0) && (d3 > 0) !== (d4 > 0)
}

function selfInters(ring) {
  const n = ring.length
  if (n < 5) return false
  for (let i = 0; i < n; i++) {
    const a = ring[i], b = ring[(i + 1) % n]
    for (let j = i + 2; j < i + n - 1; j++) {
      if (segInt(a, b, ring[j % n], ring[(j + 1) % n])) return true
    }
  }
  return false
}

function firstCrossing(ring) {
  const n = ring.length
  for (let i = 0; i < n; i++) {
    const a = ring[i], b = ring[(i + 1) % n]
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

/** 各領域之通說經緯度包絡（與 1:10m 陸地求交集後自動貼合海岸線）。 */
const GROUPS = [
  {
    exportName: 'KOREA_DOMAINS',
    doc: '朝鮮半島：遼東與北疆至慶尚道之區域示意（含 38 線／停戰線南北分塊）',
    items: [
      {
        id: 'ko_liaodong',
        name: '遼東與北疆',
        env: [[121.5, 42.2], [126.5, 42.8], [129.0, 41.8], [126.0, 40.0], [123.8, 40.3], [121.8, 40.8]],
      },
      {
        id: 'ko_north',
        name: '北部（平壤・大同江）',
        env: [[124.2, 40.2], [128.5, 41.2], [129.8, 42.3], [128.8, 38.8], [125.0, 38.2]],
      },
      {
        id: 'ko_central',
        name: '中部（漢江流域）',
        env: [[126.0, 38.3], [128.9, 38.6], [129.2, 36.8], [126.5, 36.6]],
      },
      {
        id: 'ko_central_n',
        name: '中部北側（開城・鐵原，停戰線以北）',
        env: [[126.0, 38.3], [128.9, 38.6], [128.9, 38.4], [127.0, 37.85], [126.2, 37.82]],
      },
      {
        id: 'ko_central_s',
        name: '中部南側（漢城・漢江）',
        env: [[126.2, 37.82], [127.0, 37.85], [128.9, 38.4], [129.2, 36.8], [126.5, 36.6]],
      },
      {
        id: 'ko_southwest',
        name: '西南（錦江・全羅）',
        env: [[126.0, 36.6], [127.8, 36.5], [127.8, 33.1], [125.9, 33.1]],
      },
      {
        id: 'ko_southeast',
        name: '東南（洛東江・慶尚）',
        env: [[127.8, 36.8], [129.6, 36.9], [129.6, 34.7], [127.8, 34.7]],
      },
    ],
  },
  {
    exportName: 'THAILAND_DOMAINS',
    doc: '泰國：泰北、昭披耶平原、東北高原與南方地峽',
    items: [
      {
        id: 'th_north',
        name: '泰北（蘭納・清邁）',
        env: [[97.6, 20.4], [100.8, 20.3], [101.2, 17.8], [98.0, 17.8]],
      },
      {
        id: 'th_central',
        name: '昭披耶平原（素可泰・大城・曼谷）',
        env: [[98.6, 17.8], [101.5, 17.6], [101.8, 13.4], [102.5, 13.0], [102.5, 12.2], [99.3, 12.2]],
      },
      {
        id: 'th_isan',
        name: '東北高原（呵叻）',
        env: [[101.3, 17.8], [101.67, 17.97], [102.45, 18.35], [103.0, 18.2], [104.2, 17.4], [105.4, 17.2], [105.2, 14.3], [101.6, 14.5]],
      },
      {
        id: 'th_south',
        name: '泰南地峽',
        env: [[98.2, 12.8], [100.3, 12.5], [101.8, 6.2], [99.0, 6.8]],
      },
    ],
  },
  {
    exportName: 'VIETNAM_DOMAINS',
    doc: '越南：北部、中部海岸（含 17 度線南北分塊）與湄公河三角洲',
    items: [
      {
        id: 'vn_north',
        name: '北部（紅河三角洲・昇龍・山州）',
        env: [[102.8, 22.6], [106.55, 22.95], [107.6, 21.8], [106.8, 19.8], [104.2, 20.0], [102.6, 21.2]],
      },
      {
        id: 'vn_central',
        name: '中部海岸（順化・占婆）',
        env: [[105.2, 19.8], [107.2, 19.6], [109.5, 13.5], [109.5, 12.15], [108.2, 11.9], [107.6, 12.6], [105.5, 17.2]],
      },
      {
        id: 'vn_central_n',
        name: '北中圻（清化—廣平，17 度線以北）',
        env: [[105.2, 19.8], [107.2, 19.6], [107.6, 17.15], [105.5, 17.15]],
      },
      {
        id: 'vn_central_s',
        name: '南中圻（順化—芽莊，17 度線以南）',
        env: [[105.5, 17.15], [107.6, 17.15], [109.5, 13.5], [109.5, 12.15], [108.2, 11.9], [107.6, 12.6]],
      },
      {
        id: 'vn_south',
        name: '湄公河三角洲（嘉定・西貢）',
        env: [[105.35, 12.3], [108.4, 12.45], [106.9, 8.4], [104.7, 8.6], [104.7, 9.5]],
      },
    ],
  },
  {
    exportName: 'MALAYSIA_DOMAINS',
    doc: '馬來西亞：馬來半島、淡馬錫與婆羅洲兩州',
    items: [
      {
        id: 'my_peninsula',
        name: '馬來半島（馬六甲・吉隆坡・柔佛）',
        env: [[99.6, 6.5], [102.5, 6.3], [104.3, 1.4], [102.0, 1.8], [100.1, 4.2]],
      },
      {
        id: 'my_singapore',
        name: '淡馬錫／新加坡',
        env: [[103.5, 1.441], [104.1, 1.441], [104.1, 1.15], [103.5, 1.15]],
      },
      {
        id: 'my_sarawak',
        name: '砂拉越（婆羅洲西岸）',
        env: [[109.5, 2.1], [115.2, 4.9], [115.4, 3.2], [111.0, 0.9]],
      },
      {
        id: 'my_sabah',
        name: '沙巴（北婆羅洲）',
        env: [[115.2, 5.6], [117.5, 7.1], [119.2, 5.0], [117.8, 4.2], [115.4, 4.3]],
      },
    ],
  },
]

if (!fs.existsSync(SRC)) {
  console.error(`找不到 Natural Earth 1:10m 檔案：${SRC}\n請先下載 world-atlas@2/countries-10m.json 到 ${SRC}`)
  process.exit(1)
}

const land = loadLandMultiPolygon(SRC)

function clipDomain(id, env) {
  const closed = env.map(([lo, la]) => [lo, la])
  closed.push(closed[0])
  let clipped
  try {
    clipped = polygonClipping.intersection(land, [[closed]])
  } catch (e) {
    throw new Error(`${id} 剪裁失敗：${e.message}`)
  }
  const rings = []
  for (const poly of clipped || []) {
    for (const raw of poly) {
      if (raw.length < 4) continue
      const open = raw.slice(0, -1)
      const [x0, x1, y0, y1] = bboxOf(open)
      if (x1 - x0 < NOISE_DEG && y1 - y0 < NOISE_DEG) continue
      const simple = simplifyRing(open, TOL)
      const a0 = area(open)
      const areaOk = (pts) => a0 === 0 || Math.abs(area(pts) - a0) / Math.max(a0, 1e-6) < 0.03
      let use = simple.length >= 3 && areaOk(simple) ? simple : open
      if (selfInters(use)) {
        const clean = [TOL / 2, TOL / 4, TOL / 8]
          .map((t) => simplifyRing(open, t))
          .find((s) => s.length >= 3 && areaOk(s) && !selfInters(s))
        use = clean || (!selfInters(open) ? open : uncrossRing(open))
      }
      if (use.length >= 3) rings.push({ pts: use.map(([lo, la]) => [+lo.toFixed(3), +la.toFixed(3)]), area: area(use) })
    }
  }
  if (!rings.length) throw new Error(`${id} 交集結果為空`)
  rings.sort((a, b) => b.area - a.area)
  return rings.map((r) => r.pts)
}

function fmtRing(pts, indent) {
  const chunks = []
  for (let i = 0; i < pts.length; i += 5) {
    chunks.push(pts.slice(i, i + 5).map(([lo, la]) => `[${lo}, ${la}]`).join(', '))
  }
  return `[\n${indent}  ${chunks.join(`,\n${indent}  `)},\n${indent}]`
}

const blocks = []
for (const g of GROUPS) {
  const lines = [`/** ${g.doc} */`, `export const ${g.exportName}: DeepDiveDomain[] = [`]
  for (const item of g.items) {
    const rings = clipDomain(item.id, item.env)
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

const outText = `/**
 * 朝鮮半島・中南半島・馬來群島之領域名海岸剪裁多邊形與矢量底圖
 *
 * 生成：node scripts/gen_asia_country_domains.mjs scripts/.cache/countries-10m.json
 * 資料：Natural Earth 1:10m 陸地（world-atlas@2 countries-10m.json，公有領域）
 * 投影：\`asiaPx(lon, lat)\`（等圓柱，經 60–190°、緯 -14–62°，畫布 1710×1000），
 *       與 \`asiaWarBase.ts\` 同一套座標；頂點一律以經緯度撰寫，不手填畫布像素。
 * 注意：海岸線已剪裁至 1:10m 真實岸線，惟內陸分區與國界線仍為通說範圍示意，
 *       非現代行政區界或地籍界線，亦非譚其驤《中國歷史地圖集》圖幅矢量化；
 *       歷代政權界線之分歧見對應事件之起因／經過／結果與 \`territoryByYear\` 之註解。
 */

import type { DeepDiveDomain, DeepDiveVectorBasemap } from '../japanEras/deepDiveTypes'
// 幾何出處聲明統一放在 provenance 註冊表（與戰區範圍、CODH 環同處），本檔只轉出，
// 免得 App 為一行文字把整個四國色塊檔拖進主 chunk。
export { ASIA_COUNTRY_GEOMETRY_PROVENANCE } from '../data/territory/provenance'
import { ASIA_GRATICULE, ASIA_LAND, asiaPx } from './asiaWarBase'

const round1 = (n: number): number => Math.round(n * 10) / 10

/** 經緯度頂點序列 → SVG path（\`M x y L … Z\`，保留一位小數） */
export function poly(coords: [number, number][]): string {
  const parts = coords.map(([lon, lat], i) => {
    const [x, y] = asiaPx(lon, lat)
    return \`\${i === 0 ? 'M' : 'L'} \${round1(x)} \${round1(y)}\`
  })
  return \`\${parts.join(' ')} Z\`
}

/** 多島嶼或多段陸環合寫為單一 SVG path（保留主環居首，供地標檢查與海岸線繪製共用） */
export function polys(rings: [number, number][][]): string {
  return rings.map(poly).join(' ')
}

/** 四國矢量底圖（框住該國與周邊，陸地與經緯線同戰區底圖） */
export const COUNTRY_BASEMAPS: Record<
  'korea' | 'thailand' | 'vietnam' | 'malaysia',
  DeepDiveVectorBasemap
> = {
  korea: {
    land: ASIA_LAND,
    graticule: ASIA_GRATICULE,
    w: 1710,
    h: 1000,
    credit: 'Natural Earth 1:50m 陸地（公有領域）',
    title: '朝鮮半島歷史示意（今測海岸線）',
    view: { x: 782.7, y: 236.8, w: 197.3, h: 157.9 },
  },
  thailand: {
    land: ASIA_LAND,
    graticule: ASIA_GRATICULE,
    w: 1710,
    h: 1000,
    credit: 'Natural Earth 1:50m 陸地（公有領域）',
    title: '泰國與中南半島示意（今測海岸線）',
    view: { x: 420.0, y: 520.0, w: 255.0, h: 235.0 },
  },
  vietnam: {
    land: ASIA_LAND,
    graticule: ASIA_GRATICULE,
    w: 1710,
    h: 1000,
    credit: 'Natural Earth 1:50m 陸地（公有領域）',
    title: '越南歷史示意（今測海岸線）',
    view: { x: 490.0, y: 488.0, w: 245.0, h: 235.0 },
  },
  malaysia: {
    land: ASIA_LAND,
    graticule: ASIA_GRATICULE,
    w: 1710,
    h: 1000,
    credit: 'Natural Earth 1:50m 陸地（公有領域）',
    title: '馬來半島與婆羅洲示意（今測海岸線）',
    view: { x: 486.7, y: 664.5, w: 315.7, h: 184.2 },
  },
}

${blocks.join('\n\n')}
`

fs.writeFileSync(OUT, outText, 'utf8')
console.log(`已生成 ${OUT}`)
