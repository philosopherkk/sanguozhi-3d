#!/usr/bin/env node
/**
 * gen_asia_country_domains.mjs — 十一國領域環（韓／泰／越／緬／柬／星／蒙／馬／菲／印尼／印度）生成器
 *
 * 方法：每個領域的通說內陸多邊形（含分治線：韓 38 線 ko_central_n/s、越 17 度線 vn_central_n/s）
 *       與 Natural Earth 1:10m 陸地（world-atlas@2 countries-10m.json）求交集（polygon-clipping），
 *       使沿岸線貼合今測海岸線，並保留內陸分區與邊界斷言。
 *
 * 群組另有 clipTo 模式（緬 104、柬 116、星 702、蒙 496、菲 608、印尼 360、印度 356）：
 *       先載入該國自己的 MultiPolygon，逐項以剩餘國土依序做差
 *       （remaining = difference(remaining, env)），最後一項 env 為 null，
 *       承接該國所有未分配島嶼——零重疊、零漏島由構造保證，不必逐島手探。
 *       群組可選配 tol／noise（預設 TOL／NOISE_DEG）：新加坡一類彈丸小國用更細的
 *       剪裁容差，避免 simplifyRing 把小島吞掉。
 *
 * 輸出：src/geo/asiaCountryDomains.ts（以 poly(...)／polys(...) 寫回經緯度頂點，
 *       供 scripts/check_country_ring_landmarks.py 直接解析驗收）。
 * 用法：node scripts/gen_asia_country_domains.mjs [scripts/.cache/countries-10m.json]
 */
import fs from 'node:fs'
import path from 'node:path'
import polygonClipping from 'polygon-clipping'
import {
  loadCountryMultiPolygon,
  loadLandMultiPolygon,
  simplifyRing,
  area,
  bboxOf,
} from './geo_lib.mjs'

const SRC = process.argv[2] || 'scripts/.cache/countries-10m.json'
const OUT = path.resolve(import.meta.dirname, '../src/geo/asiaCountryDomains.ts')
const TOL = Number(process.env.TOL || 0.02)
const NOISE_DEG = Number(process.env.NOISE_DEG || 0.08)

/** 經緯度矩形包絡（西、南、東、北）→ 開環頂點序列 */
const rect = (w, s, e, n) => [[w, s], [e, s], [e, n], [w, n]]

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
    exportName: 'MYANMAR_DOMAINS',
    doc: '緬甸：若開海岸、丹那沙林南廊、撣邦高原、下緬甸三角洲與上緬甸（含克欽北境）五區',
    clipTo: '104',
    items: [
      {
        id: 'mm_rakhine',
        name: '緬甸西部（若開・妙烏）',
        env: rect(92.0, 17.2, 94.6, 21.5),
      },
      {
        id: 'mm_tenasserim',
        name: '緬甸東南沿海（丹那沙林・毛淡棉・土瓦）',
        env: rect(97.0, 9.8, 100.0, 16.6),
      },
      {
        id: 'mm_shan',
        name: '緬甸東部（撣邦・東枝・臘戌）',
        env: rect(96.8, 19.3, 101.4, 24.5),
      },
      {
        id: 'mm_lower',
        name: '緬甸南部（仰光・勃固）',
        env: rect(94.0, 15.5, 97.6, 19.3),
      },
      {
        id: 'mm_upper',
        name: '緬甸中北部（蒲甘・曼德勒・密支那）',
        env: null,
      },
    ],
  },
  {
    exportName: 'CAMBODIA_DOMAINS',
    doc: '柬埔寨：吳哥西北、湄公河上游東北、西南海岸與金邊中央平原四區',
    clipTo: '116',
    items: [
      {
        id: 'kh_angkor',
        name: '柬埔寨西北部（吳哥・馬德望）',
        env: rect(102.0, 12.2, 105.0, 14.9),
      },
      {
        id: 'kh_mekong_n',
        name: '柬埔寨東北部（上丁・桔井）',
        env: rect(105.0, 12.0, 107.8, 14.9),
      },
      {
        id: 'kh_coast',
        name: '柬埔寨西南海岸（西哈努克・貢布）',
        env: rect(102.0, 10.2, 104.5, 12.2),
      },
      {
        id: 'kh_central',
        name: '柬埔寨中南部（金邊・烏棟・茶膠）',
        env: null,
      },
    ],
  },
  {
    exportName: 'SINGAPORE_DOMAINS',
    doc: '新加坡：彈丸小國依東西分西部、東部與中南核心三塊（剪裁容差與去噪門檻另以 tol／noise 細化）',
    clipTo: '702',
    tol: 0.005,
    noise: 0.04,
    items: [
      {
        id: 'sg_west',
        name: '新加坡西部（裕廊・武吉巴督）',
        env: rect(103.6, 1.2, 103.78, 1.5),
      },
      {
        id: 'sg_east',
        name: '新加坡東部（淡濱尼・勿洛・樟宜）',
        env: rect(103.9, 1.2, 104.1, 1.5),
      },
      {
        id: 'sg_central',
        name: '新加坡中南部（淡馬錫・新加坡河口・碧山）',
        env: null,
      },
    ],
  },
  {
    exportName: 'MONGOLIA_DOMAINS',
    doc: '蒙古：西部阿爾泰、南部戈壁、東部草原與中部杭愛—鄂爾渾河谷四區',
    clipTo: '496',
    items: [
      {
        id: 'mn_west',
        name: '蒙古西部（科布多・烏蘭固木・烏里雅蘇台）',
        env: rect(87.5, 44.5, 98.5, 51.5),
      },
      {
        id: 'mn_gobi',
        name: '蒙古南部（南戈壁・達蘭扎德嘎德）',
        env: rect(96.0, 41.4, 112.5, 45.8),
      },
      {
        id: 'mn_east',
        name: '蒙古東部（喬巴山・溫都爾汗）',
        env: rect(109.5, 45.8, 120.2, 50.8),
      },
      {
        id: 'mn_central',
        name: '蒙古中部（哈拉和林・額爾登特・烏蘭巴托）',
        env: null,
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
  {
    exportName: 'PHILIPPINES_DOMAINS',
    doc: '菲律賓：呂宋、米沙鄢、棉蘭老與巴拉望四區',
    clipTo: '608',
    items: [
      {
        id: 'ph_palawan',
        name: '巴拉望',
        env: rect(116.5, 7.5, 119.8, 12.4),
      },
      {
        id: 'ph_luzon',
        name: '呂宋與北方群島',
        env: rect(119.5, 12.5, 125.0, 21.6),
      },
      {
        id: 'ph_mindanao',
        name: '棉蘭老與蘇祿群島',
        env: rect(119.0, 4.4, 127.0, 9.85),
      },
      {
        id: 'ph_visayas',
        name: '米沙鄢群島',
        env: null,
      },
    ],
  },
  {
    exportName: 'INDONESIA_DOMAINS',
    doc: '印尼：蘇門答臘、爪哇、加里曼丹、蘇拉威西、小巽他、馬魯古與巴布亞七區',
    clipTo: '360',
    items: [
      {
        id: 'id_sumatra',
        name: '蘇門答臘與邦加',
        env: [[94.5, 6.2], [108.5, 6.2], [108.5, -5.2], [105.6, -5.95], [94.5, -6.0]],
      },
      {
        id: 'id_java',
        name: '爪哇・馬都拉・峇里',
        env: rect(105.0, -9.0, 115.77, -5.5),
      },
      {
        id: 'id_kalimantan',
        name: '加里曼丹（婆羅洲印尼部）',
        env: rect(108.5, -4.5, 118.7, 4.6),
      },
      {
        id: 'id_sulawesi',
        name: '蘇拉威西',
        env: rect(118.6, -5.8, 125.5, 2.5),
      },
      {
        id: 'id_nusa_tenggara',
        name: '小巽他群島（龍目至西帝汶）',
        env: rect(115.75, -11.2, 125.3, -7.8),
      },
      {
        id: 'id_papua',
        name: '巴布亞（西新幾內亞）',
        env: rect(130.95, -9.2, 141.2, 0.5),
      },
      {
        id: 'id_maluku',
        name: '馬魯古群島',
        env: null,
      },
    ],
  },
  {
    exportName: 'INDIA_DOMAINS',
    doc: '印度：北印恆河平原、東印東北、西印與南印德干四區',
    clipTo: '356',
    items: [
      {
        id: 'in_north',
        name: '北印（恆河平原・旁遮普・德里）',
        env: rect(68.0, 24.0, 88.2, 36.0),
      },
      {
        id: 'in_east',
        name: '東印與東北（孟加拉・阿薩姆）',
        env: rect(88.2, 21.4, 97.6, 29.6),
      },
      {
        id: 'in_west',
        name: '西印（古吉拉特・馬哈拉施特拉）',
        env: rect(68.0, 15.6, 77.5, 24.0),
      },
      {
        id: 'in_south',
        name: '南印與德干（泰米爾・喀拉拉・安達曼）',
        env: null,
      },
    ],
  },
]

if (!fs.existsSync(SRC)) {
  console.error(`找不到 Natural Earth 1:10m 檔案：${SRC}\n請先下載 world-atlas@2/countries-10m.json 到 ${SRC}`)
  process.exit(1)
}

const land = loadLandMultiPolygon(SRC)

/** 剪裁結果 → 淨化 rings（去噪、簡化、解自交、按面積排序；legacy 與 clipTo 共用同一條清洗管線）。
 *  tol／noise 可逐群組覆預設（新加坡一類彈丸小國用更細的剪裁容差與去噪門檻） */
function extractRings(id, clipped, tol = TOL, noise = NOISE_DEG) {
  const rings = []
  for (const poly of clipped || []) {
    for (const raw of poly) {
      if (raw.length < 4) continue
      const open = raw.slice(0, -1)
      const [x0, x1, y0, y1] = bboxOf(open)
      if (x1 - x0 < noise && y1 - y0 < noise) continue
      const simple = simplifyRing(open, tol)
      const a0 = area(open)
      const areaOk = (pts) => a0 === 0 || Math.abs(area(pts) - a0) / Math.max(a0, 1e-6) < 0.03
      let use = simple.length >= 3 && areaOk(simple) ? simple : open
      if (selfInters(use)) {
        const clean = [tol / 2, tol / 4, tol / 8]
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

function clipDomain(id, env) {
  const closed = env.map(([lo, la]) => [lo, la])
  closed.push(closed[0])
  let clipped
  try {
    clipped = polygonClipping.intersection(land, [[closed]])
  } catch (e) {
    throw new Error(`${id} 剪裁失敗：${e.message}`)
  }
  return extractRings(id, clipped)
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
  const tol = g.tol ?? TOL
  const noise = g.noise ?? NOISE_DEG
  const lines = [`/** ${g.doc} */`, `export const ${g.exportName}: DeepDiveDomain[] = [`]
  let remaining = g.clipTo ? loadCountryMultiPolygon(SRC, g.clipTo) : null
  for (const item of g.items) {
    let rings
    if (remaining) {
      if (item.env === null) {
        // 承接該國所有未分配島嶼／領土的最後一區
        rings = extractRings(item.id, remaining, tol, noise)
        remaining = []
      } else {
        const closed = item.env.map(([lo, la]) => [lo, la])
        closed.push(closed[0])
        let clipped
        try {
          clipped = polygonClipping.intersection(remaining, [[closed]])
        } catch (e) {
          throw new Error(`${item.id} 剪裁失敗：${e.message}`)
        }
        remaining = polygonClipping.difference(remaining, [[closed]]) || []
        rings = extractRings(item.id, clipped, tol, noise)
      }
    } else {
      rings = clipDomain(item.id, item.env)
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

const outText = `/**
 * 朝鮮半島・中南半島・緬甸・柬埔寨・新加坡・蒙古・馬來群島・菲律賓・印尼・印度之領域名海岸剪裁多邊形與矢量底圖
 *
 * 生成：node scripts/gen_asia_country_domains.mjs scripts/.cache/countries-10m.json
 * 資料：Natural Earth 1:10m 陸地（world-atlas@2 countries-10m.json，公有領域）；
 *       緬、柬、星、蒙、菲、印尼、印度七國另以 countries-10m 之各國多邊形
 *       （數碼 id 104／116／702／496／608／360／356）
 *       逐項依序差集剪裁，鄰國陸地不入色，剩餘島嶼由該國最後一區承接。
 * 投影：\`asiaPx(lon, lat)\`（等圓柱，經 60–190°、緯 -14–62°，畫布 1710×1000），
 *       與 \`asiaWarBase.ts\` 同一套座標；頂點一律以經緯度撰寫，不手填畫布像素。
 * 注意：海岸線已剪裁至 1:10m 真實岸線，惟內陸分區與國界線仍為通說範圍示意，
 *       非現代行政區界或地籍界線，亦非譚其驤《中國歷史地圖集》圖幅矢量化；
 *       歷代政權界線之分歧見對應事件之起因／經過／結果與 \`territoryByYear\` 之註解。
 */

import type { DeepDiveDomain, DeepDiveVectorBasemap } from '../japanEras/deepDiveTypes'
// 幾何出處聲明統一放在 provenance 註冊表（與戰區範圍、CODH 環同處），本檔只轉出，
// 免得 App 為一行文字把整個十一國色塊檔拖進主 chunk。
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

/** 十一國矢量底圖（框住該國與周邊，陸地與經緯線同戰區底圖） */
export const COUNTRY_BASEMAPS: Record<
  | 'korea'
  | 'thailand'
  | 'vietnam'
  | 'malaysia'
  | 'philippines'
  | 'indonesia'
  | 'india'
  | 'myanmar'
  | 'cambodia'
  | 'singapore'
  | 'mongolia',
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
  philippines: {
    land: ASIA_LAND,
    graticule: ASIA_GRATICULE,
    w: 1710,
    h: 1000,
    credit: 'Natural Earth 1:50m 陸地（公有領域）',
    title: '菲律賓群島歷史示意（今測海岸線）',
    view: { x: 723.5, y: 519.7, w: 184.2, h: 256.6 },
  },
  indonesia: {
    land: ASIA_LAND,
    graticule: ASIA_GRATICULE,
    w: 1710,
    h: 1000,
    credit: 'Natural Earth 1:50m 陸地（公有領域）',
    title: '印尼群島歷史示意（今測海岸線）',
    view: { x: 440.7, y: 717.1, w: 651.1, h: 263.2 },
  },
  india: {
    land: ASIA_LAND,
    graticule: ASIA_GRATICULE,
    w: 1710,
    h: 1000,
    credit: 'Natural Earth 1:50m 陸地（公有領域）',
    title: '印度次大陸歷史示意（今測海岸線）',
    view: { x: 78.9, y: 322.4, w: 440.7, h: 427.6 },
  },
  myanmar: {
    land: ASIA_LAND,
    graticule: ASIA_GRATICULE,
    w: 1710,
    h: 1000,
    credit: 'Natural Earth 1:50m 陸地（公有領域）',
    title: '緬甸歷史示意（今測海岸線）',
    view: { x: 420.9, y: 439.5, w: 118.4, h: 247.3 },
  },
  cambodia: {
    land: ASIA_LAND,
    graticule: ASIA_GRATICULE,
    w: 1710,
    h: 1000,
    credit: 'Natural Earth 1:50m 陸地（公有領域）',
    title: '柬埔寨歷史示意（今測海岸線）',
    view: { x: 549.8, y: 617.1, w: 81.6, h: 68.4 },
  },
  singapore: {
    land: ASIA_LAND,
    graticule: ASIA_GRATICULE,
    w: 1710,
    h: 1000,
    credit: 'Natural Earth 1:50m 陸地（公有領域）',
    title: '新加坡歷史示意（今測海岸線）',
    // 框新加坡島＋柔佛海峽＋新加坡海峽：103.35–104.35°E、1.05–1.65°N，島佔視野之半
    view: { x: 570.2, y: 794.1, w: 13.2, h: 7.9 },
  },
  mongolia: {
    land: ASIA_LAND,
    graticule: ASIA_GRATICULE,
    w: 1710,
    h: 1000,
    credit: 'Natural Earth 1:50m 陸地（公有領域）',
    title: '蒙古歷史示意（今測海岸線）',
    // 框蒙古本國＋邊境草原：86.5–121.0°E、40.5–53.0°N
    view: { x: 348.6, y: 118.4, w: 453.8, h: 164.5 },
  },
}

${blocks.join('\n\n')}
`

fs.writeFileSync(OUT, outText, 'utf8')
console.log(`已生成 ${OUT}`)
