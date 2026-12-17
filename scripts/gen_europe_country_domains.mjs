#!/usr/bin/env node
/**
 * gen_europe_country_domains.mjs — 歐洲各國領域環（Wave 4 德／英／法／義／西 ＋ Wave 5 俄／波／烏／羅／荷／比）生成器
 *
 * 方法：讀取 Natural Earth 1:10m 國界多邊形（world-atlas@2 countries-10m.json，公有領域；
 *       數碼 id：德國 276、英國 826、法國 250、義大利 380、西班牙 724、
 *       俄羅斯 643、波蘭 616、烏克蘭 804、羅馬尼亞 642、荷蘭 528、比利時 056），
 *       先行剪至歐洲本土邊界框（排除海外省／外島），再逐項以剩餘國土依序做差
 *       （remaining = difference(remaining, env)），最後一項 env 為 null 承接該國剩餘領土，
 *       由構造保證零重疊、零漏島、鄰國陸地不入色。
 *
 * 輸出：src/geo/europeCountryDomains.ts（以 poly(...)／polys(...) 寫回經緯度頂點，
 *       供 scripts/check_country_ring_landmarks.py 直接解析驗收）。
 * 用法：node scripts/gen_europe_country_domains.mjs [scripts/.cache/countries-10m.json]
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
const OUT = path.resolve(import.meta.dirname, '../src/geo/europeCountryDomains.ts')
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
    exportName: 'GERMANY_DOMAINS',
    clipTo: '276',
    bounds: rect(5.5, 47.0, 15.5, 55.5),
    doc: '德國：北德普魯士（哈茨山與中德運河以北）、萊茵蘭與西部（萊茵—魯爾—黑森）、巴伐利亞與南德（美因河與法蘭克林山以南）、中德薩克森與圖林根（1:10m 國界依序差集剪裁）',
    items: [
      {
        id: 'de_prussia',
        name: '北德與普魯士（柏林・布蘭登堡・漢堡）',
        // 南界循條頓堡林山—哈茨山北緣—易北河中游—勞西茨走廊（柏林・漢堡在北，科隆・萊比錫在南）
        env: [
          [5.5, 52.15], [7.4, 52.25], [9.2, 51.95], [10.6, 51.85],
          [11.9, 51.9], [13.2, 51.75], [14.8, 51.65], [15.5, 51.8],
          [15.5, 55.5], [5.5, 55.5],
        ],
      },
      {
        id: 'de_rhine',
        name: '萊茵蘭與西部工業帶（科隆・魯爾・法蘭克福）',
        // 東界循威悉河谷—倫山—斯佩薩特山、南沿內卡河北緣與普法爾茨
        env: [
          [5.5, 49.0], [7.8, 49.0], [8.6, 49.45], [9.35, 49.85],
          [9.85, 50.55], [9.95, 51.35], [9.2, 51.95], [7.4, 52.25],
          [5.5, 52.15],
        ],
      },
      {
        id: 'de_bavaria',
        name: '巴伐利亞與南德（慕尼黑・紐倫堡・士瓦本）',
        // 北界循美因河谷—法蘭克林森林—菲希特爾山（慕尼黑・紐倫堡在南，威瑪・萊比錫在北）
        env: [
          [7.2, 47.0], [14.2, 47.0], [14.2, 50.1], [12.3, 50.25],
          [11.2, 50.32], [10.1, 50.15], [9.35, 49.85], [8.6, 49.45],
          [7.8, 49.0], [7.2, 48.8],
        ],
      },
      {
        id: 'de_central',
        name: '中德薩克森與圖林根（萊比錫・德勒斯登・威瑪）',
        env: null,
      },
    ],
  },
  {
    exportName: 'UK_DOMAINS',
    clipTo: '826',
    bounds: rect(-9.0, 49.5, 2.5, 61.0),
    doc: '英國：北愛爾蘭、蘇格蘭（索爾威灣—切維厄特丘陵—特威德河古界）、英格蘭南部與倫敦（塞文河—科茨沃爾德—沃什灣）、英格蘭中北部與威爾斯（1:10m 國界依序差集剪裁）',
    items: [
      {
        id: 'uk_ireland_n',
        name: '北愛爾蘭與阿爾斯特（貝爾法斯特）',
        env: rect(-9.0, 53.8, -5.3, 55.5),
      },
      {
        id: 'uk_scotland',
        name: '蘇格蘭（愛丁堡・格拉斯哥・高地）',
        // 真實斜向英蘇古界：索爾威灣 → 切維厄特山脊 → 特威德河口貝里克
        env: [
          [-9.0, 54.6], [-4.8, 54.65], [-3.4, 54.98], [-2.75, 55.22],
          [-2.25, 55.48], [-1.95, 55.78], [1.0, 56.1], [1.0, 61.0],
          [-9.0, 61.0],
        ],
      },
      {
        id: 'uk_south',
        name: '英格蘭南部與倫敦盆地（倫敦・溫徹斯特・布里斯托）',
        // 北界循布里斯托海峽—科茨沃爾德丘陵—奇爾特恩丘陵—東盎格利亞北緣（伯明罕在北，倫敦・溫徹斯特在南）
        env: [
          [-6.5, 49.5], [2.5, 49.5], [2.5, 52.85], [0.6, 52.75],
          [-0.5, 52.25], [-1.45, 52.05], [-2.35, 51.85], [-3.3, 51.45],
          [-6.5, 51.4],
        ],
      },
      {
        id: 'uk_midlands_north',
        name: '英格蘭中北部與威爾斯（約克・曼徹斯特・伯明罕・卡地夫）',
        env: null,
      },
    ],
  },
  {
    exportName: 'FRANCE_DOMAINS',
    clipTo: '250',
    bounds: rect(-5.5, 41.0, 10.0, 51.5),
    doc: '法國本土：法蘭西島與北部（巴黎盆地與香檳）、西部大西洋沿岸（諾曼第・布列塔尼・阿基坦）、東部勃艮第與洛林阿爾薩斯（羅訥—索恩廊道）、南部地中海與奧克西塔尼亞（1:10m 國界依序差集剪裁）',
    items: [
      {
        id: 'fr_ile',
        name: '巴黎盆地與法蘭西島（巴黎・奧爾良・漢斯）',
        // 西沿塞納河口—厄爾河—佩爾什丘陵，南沿羅亞爾河中游，東循阿爾貢高地與香檳丘陵
        env: [
          [0.15, 49.55], [0.65, 48.6], [1.05, 47.65], [2.35, 47.35],
          [3.65, 47.55], [4.45, 48.25], [4.95, 49.35], [4.75, 51.5],
          [0.15, 51.5],
        ],
      },
      {
        id: 'fr_west',
        name: '西部大西洋沿岸（諾曼第・布列塔尼・波爾多）',
        // 東界循佩爾什丘陵—安茹—普瓦圖—中央高原西麓至加龍河口
        env: [
          [-5.5, 42.6], [-0.4, 42.8], [0.15, 44.3], [0.55, 45.8],
          [1.05, 47.65], [0.65, 48.6], [0.15, 49.55], [0.15, 50.5],
          [-5.5, 50.5],
        ],
      },
      {
        id: 'fr_east',
        name: '東部勃艮第・洛林與里昂（史特拉斯堡・第戎・里昂）',
        // 西循香檳—莫爾旺山—中央高原東緣，南至里昂—多菲內谷地（亞維農在南）
        env: [
          [3.65, 47.55], [3.75, 46.25], [4.15, 45.25], [5.45, 44.95],
          [7.2, 44.8], [8.6, 45.2], [8.6, 49.8], [4.95, 49.35],
          [4.45, 48.25],
        ],
      },
      {
        id: 'fr_south',
        name: '南法普羅旺斯・朗格多克與科西嘉（馬賽・土魯斯）',
        env: null,
      },
    ],
  },
  {
    exportName: 'ITALY_DOMAINS',
    clipTo: '380',
    bounds: rect(6.5, 36.2, 19.0, 47.5),
    doc: '義大利：北義大利波河平原（北亞平寧山脊與波河三角洲以北）、托斯卡納與艾米利亞、羅馬拉齊奧與中部（教宗國舊域至加里利亞諾河界）、南義大利與西西里薩丁尼亞（1:10m 國界依序差集剪裁）',
    items: [
      {
        id: 'it_north',
        name: '北義大利與波河平原（米蘭・威尼斯・都靈・熱那亞）',
        env: [
          [6.5, 43.7], [8.5, 44.15], [9.75, 44.35], [10.45, 44.75],
          [11.45, 44.82], [12.6, 44.72], [14.2, 44.8], [14.2, 47.5],
          [6.5, 47.5],
        ],
      },
      {
        id: 'it_tuscany',
        name: '托斯卡納與艾米利亞（佛羅倫斯・波隆那・比薩）',
        // 北接波河平原、南沿阿米亞塔山—基亞納谷地—馬爾凱北緣（佩魯賈在南）
        env: [
          [9.5, 43.3], [10.8, 43.18], [11.65, 43.25], [12.15, 43.55],
          [12.75, 43.95], [13.0, 44.72], [11.45, 44.82], [10.45, 44.75],
          [9.75, 44.35],
        ],
      },
      {
        id: 'it_rome',
        name: '羅馬・拉齊奧與義大利中部（羅馬・佩魯賈）',
        // 南界循加里利亞諾河—利里河—阿布魯佐南脊（教宗國與那不勒斯王國傳統分界）
        env: [
          [11.0, 41.4], [13.15, 41.15], [13.95, 41.45], [14.75, 41.95],
          [14.8, 43.95], [12.75, 43.95], [12.15, 43.55], [11.65, 43.25],
          [10.8, 43.18],
        ],
      },
      {
        id: 'it_south',
        name: '南義大利・那不勒斯與西西里・薩丁尼亞',
        env: null,
      },
    ],
  },
  {
    exportName: 'SPAIN_DOMAINS',
    clipTo: '724',
    bounds: rect(-9.8, 35.8, 4.6, 44.1),
    doc: '西班牙本土：安達盧西亞南方（莫雷納山脈以南）、亞拉岡與加泰隆尼亞（伊比利山脈以東）、卡斯提亞高原（坎塔布連山與莫雷納山之間）、北部加利西亞與巴斯克（1:10m 國界依序差集剪裁）',
    items: [
      {
        id: 'es_andalusia',
        name: '安達盧西亞與南方重鎮（塞維亞・哥多華・格拉納達）',
        // 北界沿莫雷納山脈（Sierra Morena）自然山脊
        env: [
          [-8.0, 35.8], [-1.4, 35.8], [-1.4, 38.0], [-2.5, 38.45],
          [-4.2, 38.55], [-5.8, 38.4], [-7.4, 38.05], [-8.0, 37.6],
        ],
      },
      {
        id: 'es_aragon',
        name: '亞拉岡・加泰隆尼亞與地中海東岸（巴塞隆納・瓦倫西亞・薩拉戈薩）',
        // 西界沿伊比利山脈（Sistema Ibérico）自然分水
        env: [
          [-1.4, 37.8], [-1.75, 39.2], [-1.95, 40.7], [-1.7, 42.0],
          [-1.25, 43.0], [4.6, 43.0], [4.6, 37.8],
        ],
      },
      {
        id: 'es_castile',
        name: '卡斯提亞與中部高原（馬德里・托雷多・布爾戈斯）',
        // 北界沿坎塔布連山脈南麓，東界沿伊比利山脈，南界沿莫雷納山脈
        env: [
          [-7.4, 38.05], [-5.8, 38.4], [-4.2, 38.55], [-2.5, 38.45],
          [-1.4, 38.0], [-1.75, 39.2], [-1.95, 40.7], [-1.7, 42.0],
          [-2.6, 42.65], [-4.4, 42.85], [-6.2, 42.7], [-7.2, 42.1],
        ],
      },
      {
        id: 'es_north',
        name: '北部大西洋沿岸與巴斯克（畢爾包・聖地亞哥・奧維耶多）',
        env: null,
      },
    ],
  },
  {
    exportName: 'RUSSIA_DOMAINS',
    clipTo: '643',
    bounds: rect(19.5, 41.0, 62.0, 69.5),
    doc: '俄羅斯（歐俄至烏拉爾）：西北波羅的海門戶（瓦爾代丘陵以北）、莫斯科中央（奧卡河與上伏爾加）、南部草原與高加索（頓河與伏爾加下游）、伏爾加中游與烏拉爾（1:10m 國界依序差集剪裁）',
    items: [
      {
        id: 'ru_northwest',
        name: '西北俄羅斯與波羅的海門戶（聖彼得堡・諾夫哥羅德・卡累利阿）',
        // 南界循瓦爾代丘陵—白湖—北德維納分水（諾夫哥羅德・沃洛格達在北，莫斯科在南）
        env: [
          [26.5, 57.2], [30.5, 57.1], [34.2, 57.5], [38.5, 58.1],
          [42.8, 58.6], [46.0, 59.8], [45.0, 69.5], [26.5, 69.5],
        ],
      },
      {
        id: 'ru_moscow',
        name: '莫斯科中央與伏爾加上游（莫斯科・弗拉基米爾・下諾夫哥羅德）',
        // 東界止於蘇拉河—伏爾加中游以西（喀山在東側），南界循中俄羅斯高地—奧卡—頓河上游分水
        env: [
          [31.0, 52.4], [35.2, 51.8], [39.6, 51.9], [43.5, 52.6],
          [45.8, 54.4], [46.2, 56.6], [45.2, 58.6], [42.8, 58.6],
          [38.5, 58.1], [34.2, 57.5], [30.5, 57.1],
        ],
      },
      {
        id: 'ru_south',
        name: '南部草原・頓河與高加索北麓（羅斯托夫・伏爾加格勒・阿斯特拉罕）',
        env: [
          [35.2, 41.0], [49.8, 41.0], [49.5, 50.8], [46.8, 52.1],
          [43.5, 52.6], [39.6, 51.9], [35.2, 51.8],
        ],
      },
      {
        id: 'ru_volga_ural',
        name: '伏爾加中游與烏拉爾邊疆（喀山・薩馬拉・彼爾姆）',
        env: null,
      },
    ],
  },
  {
    exportName: 'POLAND_DOMAINS',
    clipTo: '616',
    bounds: rect(14.0, 48.8, 24.5, 55.0),
    doc: '波蘭：波美拉尼亞沿岸、大波蘭與西里西亞、馬佐夫舍與華沙、小波蘭與克拉科夫（1:10m 國界依序差集剪裁）',
    items: [
      {
        id: 'pl_pomorze',
        name: '波美拉尼亞與波羅的海沿岸（格但斯克・什切青）',
        env: rect(14.0, 53.2, 24.5, 55.0),
      },
      {
        id: 'pl_greater',
        name: '大波蘭與西里西亞（波茲南・弗羅茨瓦夫）',
        env: rect(14.0, 49.8, 19.0, 53.2),
      },
      {
        id: 'pl_mazovia',
        name: '馬佐夫舍與華沙平原（華沙・盧布林）',
        env: rect(19.0, 51.0, 24.5, 53.2),
      },
      {
        id: 'pl_lesser',
        name: '小波蘭與克拉科夫高地（克拉科夫）',
        env: null,
      },
    ],
  },
  {
    exportName: 'UKRAINE_DOMAINS',
    clipTo: '804',
    bounds: rect(22.0, 44.2, 40.5, 52.5),
    doc: '烏克蘭：西烏克蘭加利西亞、第聶伯中游與基輔、東烏克蘭頓巴斯、黑海沿岸與克里米亞（1:10m 國界依序差集剪裁）',
    items: [
      {
        id: 'ua_west',
        name: '西烏克蘭與加利西亞（利沃夫・喀爾巴阡山麓）',
        env: rect(22.0, 47.5, 27.5, 52.5),
      },
      {
        id: 'ua_kyiv',
        name: '第聶伯中游與基輔核心（基輔・切爾尼戈夫）',
        env: rect(27.5, 48.8, 34.5, 52.5),
      },
      {
        id: 'ua_east',
        name: '東烏克蘭與頓巴斯草原（哈爾科夫・第聶伯羅・頓內次克）',
        env: rect(34.5, 46.8, 40.5, 52.5),
      },
      {
        id: 'ua_south',
        name: '黑海沿岸・奧德薩與克里米亞（奧德薩・辛菲羅波爾）',
        env: null,
      },
    ],
  },
  {
    exportName: 'ROMANIA_DOMAINS',
    clipTo: '642',
    bounds: rect(20.0, 43.5, 30.0, 48.5),
    doc: '羅馬尼亞：特蘭西瓦尼亞高原、摩爾達維亞東北、瓦拉幾亞多瑙河平原、巴納特西緣（1:10m 國界依序差集剪裁）',
    items: [
      {
        id: 'ro_transylvania',
        name: '特蘭西瓦尼亞高原（克盧日・錫比烏・布拉索夫）',
        env: rect(22.3, 45.4, 26.2, 48.0),
      },
      {
        id: 'ro_moldavia',
        name: '摩爾達維亞與東北丘陵（雅西・蘇恰瓦）',
        env: rect(26.2, 45.4, 30.0, 48.5),
      },
      {
        id: 'ro_wallachia',
        name: '瓦拉幾亞平原與多瑙河口（布加勒斯特・克拉約瓦）',
        env: rect(22.3, 43.5, 30.0, 45.4),
      },
      {
        id: 'ro_banat',
        name: '巴納特與克里沙納西緣（蒂米什瓦拉・奧拉迪亞）',
        env: null,
      },
    ],
  },
  {
    exportName: 'NETHERLANDS_DOMAINS',
    clipTo: '528',
    bounds: rect(3.2, 50.7, 7.3, 53.7),
    doc: '荷蘭本土：荷蘭省蘭斯塔德、北部弗里斯蘭、東部海爾德蘭、南部布拉邦與林堡（1:10m 國界依序差集剪裁）',
    items: [
      {
        id: 'nl_holland',
        name: '荷蘭省核心與蘭斯塔德（阿姆斯特丹・海牙・鹿特丹・烏特勒支）',
        env: rect(3.2, 51.85, 5.4, 53.2),
      },
      {
        id: 'nl_north',
        name: '弗里斯蘭與北部低地（格羅寧根・呂伐登）',
        env: rect(4.8, 52.6, 7.3, 53.7),
      },
      {
        id: 'nl_east',
        name: '海爾德蘭與東部諸省（阿納姆・恩斯赫德）',
        env: rect(5.4, 51.82, 7.3, 52.6),
      },
      {
        id: 'nl_south',
        name: '澤蘭・北布拉邦與林堡（恩荷芬・馬斯垂克）',
        env: null,
      },
    ],
  },
  {
    exportName: 'BELGIUM_DOMAINS',
    clipTo: '056',
    bounds: rect(2.4, 49.4, 6.5, 51.6),
    doc: '比利時：西東法蘭德斯、布魯塞爾與布拉邦、埃諾與那慕爾、列日與阿登高地（1:10m 國界依序差集剪裁）',
    items: [
      {
        id: 'be_flanders_west',
        name: '西法蘭德斯與東法蘭德斯（布魯日・根特）',
        env: rect(2.4, 50.72, 4.15, 51.5),
      },
      {
        id: 'be_brabant',
        name: '布魯塞爾・安特衛普與布拉邦（布魯塞爾・安特衛普・魯汶）',
        env: rect(4.15, 50.65, 5.4, 51.6),
      },
      {
        id: 'be_hainaut',
        name: '埃諾・那慕爾與桑布爾河谷（蒙斯・沙勒羅瓦・那慕爾）',
        env: rect(2.8, 49.9, 5.15, 50.72),
      },
      {
        id: 'be_liege_ardennes',
        name: '列日・林堡與阿登高地（列日・巴斯托涅）',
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

// ViewBoxes in europePx (-12..65E -> 0..1600, 34..70N -> 1000..0)
const viewOf = (w, s, e, n) => {
  const x = +(((w - -12) / 77) * 1600).toFixed(1)
  const y = +(((70 - n) / 36) * 1000).toFixed(1)
  const bw = +(((e - w) / 77) * 1600).toFixed(1)
  const bh = +(((n - s) / 36) * 1000).toFixed(1)
  return `{ x: ${x}, y: ${y}, w: ${bw}, h: ${bh} }`
}

const outText = `/**
 * 歐洲諸國（德／英／法／義／西）之領域名海岸剪裁多邊形與矢量底圖
 *
 * 生成：node scripts/gen_europe_country_domains.mjs scripts/.cache/countries-10m.json
 * 資料：Natural Earth 1:10m 陸地（world-atlas@2 countries-10m.json，公有領域）；
 *       各國以 countries-10m 之多邊形（數碼 id 276／826／250／380／724）
 *       先行剪裁至歐洲本土並逐項依序差集，鄰國陸地不入色，剩餘領土由該國最後一區承接。
 * 投影：\`europePx(lon, lat)\`（等圓柱，西經 12° 至東經 65°、北緯 34–70°，畫布 1600×1000），
 *       與 \`europeWarBase.ts\` 同一套座標；頂點一律以經緯度撰寫，不手填畫布像素。
 * 注意：海岸線已剪裁至 1:10m 真實岸線，惟內陸分區與國界線仍為通說範圍示意，
 *       非現代行政區界或地籍界線；歷代政權界線之分歧見對應事件與 \`territoryByYear\` 之註解。
 */

import type { DeepDiveDomain, DeepDiveVectorBasemap } from '../japanEras/deepDiveTypes'
import { EUROPE_GRATICULE, EUROPE_LAND, europePx } from './europeWarBase'

const round1 = (n: number): number => Math.round(n * 10) / 10

/** 經緯度頂點序列 → SVG path（\`M x y L … Z\`，保留一位小數） */
export function poly(coords: [number, number][]): string {
  const parts = coords.map(([lon, lat], i) => {
    const [x, y] = europePx(lon, lat)
    return \`\${i === 0 ? 'M' : 'L'} \${round1(x)} \${round1(y)}\`
  })
  return \`\${parts.join(' ')} Z\`
}

/** 多島嶼或多段陸環合寫為單一 SVG path（保留主環居首，供地標檢查與海岸線繪製共用） */
export function polys(rings: [number, number][][]): string {
  return rings.map(poly).join(' ')
}

/** 歐洲諸國矢量底圖（框住該國與周邊，陸地與經緯線同歐洲底圖） */
export const EUROPE_COUNTRY_BASEMAPS: Record<
  | 'germany'
  | 'uk'
  | 'france'
  | 'italy'
  | 'spain'
  | 'russia'
  | 'poland'
  | 'ukraine'
  | 'romania'
  | 'netherlands'
  | 'belgium',
  DeepDiveVectorBasemap
> = {
  germany: {
    land: EUROPE_LAND,
    graticule: EUROPE_GRATICULE,
    w: 1600,
    h: 1000,
    credit: 'Natural Earth 1:50m 陸地（公有領域）',
    title: '德意志地區歷史示意（今測海岸線）',
    view: ${viewOf(4.2, 46.5, 16.5, 56.0)},
  },
  uk: {
    land: EUROPE_LAND,
    graticule: EUROPE_GRATICULE,
    w: 1600,
    h: 1000,
    credit: 'Natural Earth 1:50m 陸地（公有領域）',
    title: '不列顛群島歷史示意（今測海岸線）',
    view: ${viewOf(-10.5, 49.0, 3.2, 61.2)},
  },
  france: {
    land: EUROPE_LAND,
    graticule: EUROPE_GRATICULE,
    w: 1600,
    h: 1000,
    credit: 'Natural Earth 1:50m 陸地（公有領域）',
    title: '法蘭西歷史示意（今測海岸線）',
    view: ${viewOf(-6.2, 41.0, 10.6, 51.8)},
  },
  italy: {
    land: EUROPE_LAND,
    graticule: EUROPE_GRATICULE,
    w: 1600,
    h: 1000,
    credit: 'Natural Earth 1:50m 陸地（公有領域）',
    title: '義大利半島歷史示意（今測海岸線）',
    view: ${viewOf(5.8, 36.0, 19.6, 47.8)},
  },
  spain: {
    land: EUROPE_LAND,
    graticule: EUROPE_GRATICULE,
    w: 1600,
    h: 1000,
    credit: 'Natural Earth 1:50m 陸地（公有領域）',
    title: '伊比利亞半島歷史示意（今測海岸線）',
    view: ${viewOf(-10.5, 35.4, 5.2, 44.4)},
  },
  russia: {
    land: EUROPE_LAND,
    graticule: EUROPE_GRATICULE,
    w: 1600,
    h: 1000,
    credit: 'Natural Earth 1:50m 陸地（公有領域）',
    title: '歐俄至烏拉爾歷史示意（今測海岸線）',
    view: ${viewOf(18.5, 40.5, 64.0, 69.5)},
  },
  poland: {
    land: EUROPE_LAND,
    graticule: EUROPE_GRATICULE,
    w: 1600,
    h: 1000,
    credit: 'Natural Earth 1:50m 陸地（公有領域）',
    title: '波蘭平原歷史示意（今測海岸線）',
    view: ${viewOf(13.0, 48.2, 25.5, 55.6)},
  },
  ukraine: {
    land: EUROPE_LAND,
    graticule: EUROPE_GRATICULE,
    w: 1600,
    h: 1000,
    credit: 'Natural Earth 1:50m 陸地（公有領域）',
    title: '第聶伯河與黑海北岸歷史示意（今測海岸線）',
    view: ${viewOf(21.0, 43.8, 41.5, 53.0)},
  },
  romania: {
    land: EUROPE_LAND,
    graticule: EUROPE_GRATICULE,
    w: 1600,
    h: 1000,
    credit: 'Natural Earth 1:50m 陸地（公有領域）',
    title: '喀爾巴阡與多瑙河下游歷史示意（今測海岸線）',
    view: ${viewOf(19.5, 43.0, 30.8, 49.0)},
  },
  netherlands: {
    land: EUROPE_LAND,
    graticule: EUROPE_GRATICULE,
    w: 1600,
    h: 1000,
    credit: 'Natural Earth 1:50m 陸地（公有領域）',
    title: '低地荷蘭歷史示意（今測海岸線）',
    view: ${viewOf(2.4, 50.2, 8.2, 54.1)},
  },
  belgium: {
    land: EUROPE_LAND,
    graticule: EUROPE_GRATICULE,
    w: 1600,
    h: 1000,
    credit: 'Natural Earth 1:50m 陸地（公有領域）',
    title: '法蘭德斯與瓦隆歷史示意（今測海岸線）',
    view: ${viewOf(1.8, 49.0, 7.2, 52.0)},
  },
}

${blocks.join('\n\n')}
`

fs.writeFileSync(OUT, outText, 'utf8')
console.log(`\n已生成 ${OUT}`)
