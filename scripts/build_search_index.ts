/**
 * 全站搜尋索引產物器（npm run build:search）。
 *
 * 把所有時代的事件、人物、成語攞埋一齊，寫出 public/search-index.json，
 * 俾前端 ⌘K 全站搜尋用（src/lib/globalSearch.ts）。
 * 產物屬可重現建置輸出，已列入 .gitignore（檔內 s2t 表嘅鍵就係簡體字本身，
 * 入庫會被 agent-selfcheck 判硬傷）；npm run build 會先行跑本腳本。
 *
 * 資料來源分兩類：
 * - JSON 檔（src/data、src/sengoku/data、src/chengyu/data）直接讀；
 * - TypeScript 檔（各時代的 packs 同數據檔）用 rolldown 打包一個入門檔
 *   再 import——repo 的數據檔 import 全部唔帶副檔名，Node 的型別剝離
 *   解唔到呢啲路徑，所以借用倉庫已有的打包器。
 *
 * 輸出格式（v1）：
 *   { v, counts: { total, ev, pe, cy, byTopic }, s2t, items: SearchItem[] }
 *   item: { k: 'ev'|'pe'|'cy', t, e, y, n, id?, s?, f?, c?,
 *           kf?, p?, pn?, span?, aka?, src? }
 *   id 只有事件有（深層連結用；戰國溢出事件唔掛，見第 5 節）；
 *   人物與成語沒有。kf（關鍵人物姓名）只有事件有；p／pn／span／aka／src
 *   只有人物有——俾人物檔案抽屜（src/lib/personDossier.ts）用。
 * 繁簡映射 s2t 由 scripts/audit-chars.ts 的 HARD 表解析，保持單一來源；
 * 本檔原始碼不含任何簡體字或日文新字（映射內容喺運行時先至入內）。
 *
 * 收錄口徑（索引嘅嘢以網站渲染得到為原則，戰國溢出事件見下條例外）：
 * - 事件／人物掛喺「渲染佢嘅模組」所屬槽位：三國 JSON 行 sanguo、戰國 JSON 行
 *   sengoku（1573 起除外，見下）、平安／幕末行佢自己嘅槽、各 pack 行 pack id
 *   對應嘅槽。 Imperial 人物跟 ImperialPeople 嘅規則：DEPTH_PEOPLE 有該時代
 *   就成組取代 pack people。
 * - 戰國 JSON 有 18 條 1573–1615 嘅事件（SengokuYearContext 夾 1467–1572，
 *   呢啲喺戰國槽渲染唔到，安土／江戶模組亦唔讀呢份 JSON）：1573 起照掛
 *   安土桃山／江戶（max-from 規則）——搜尋應該搵到佢哋，而落地嘅時代
 *   年份係啱嘅；同 azuchi／edo pack 撞名嘅（本能寺之變、山崎之戰、
 *   小田原征伐、關原之戰 4 條）由 pack 版優先（dedup key k|t|e|n，
 *   pack 先落），淨落 14 條。
 * - 成語：zh 行中國軌、jp 行日本軌、shared 行中國軌（五條 shared 嘅年份全部
 *   落喺中國槽窗口；日本軌只覆蓋到 589／604 兩條，取主軌道免得 doubles）。
 *   井中之蛙（jp，前300）喺任何日本槽窗口之外，退返第一個槽（古墳）。
 */
import { build } from 'rolldown'
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const REPO = resolve(import.meta.dirname, '..')
const SRC = join(REPO, 'src')
const OUT = join(REPO, 'public', 'search-index.json')
const HARD_FILE = join(REPO, 'scripts', 'audit-chars.ts')

/** 索引上限：事件／人物／成語的內文與附註裁剪長度（字元）。 */
const SNIPPET_MAX = 55
const META_MAX = 60
const SIZE_LIMIT = 2560 * 1024

// ---------------------------------------------------------------------------
// 時代槽位（照抄 src/state/TopicContext.tsx 的 COUNTRY_ERA_SLOTS 年界；
// 搜尋結果的 e 必須是槽位 id，前端用佢搵 eraSlotsForTopic）。
// 戰國槽用 SengokuYearContext 的真實窗口 1467–1572（1573 起屬安土桃山）。
// ---------------------------------------------------------------------------

interface Slot {
  id: string
  from: number
  to: number
}

const CHINA_SLOTS: Slot[] = [
  { id: 'xia', from: -2070, to: -1601 },
  { id: 'shang', from: -1600, to: -1047 },
  { id: 'xizhou', from: -1046, to: -771 },
  { id: 'chunqiu', from: -770, to: -476 },
  { id: 'zhanguo', from: -475, to: -221 },
  { id: 'qin', from: -221, to: -207 },
  { id: 'han', from: -206, to: 183 },
  { id: 'sanguo', from: 184, to: 280 },
  { id: 'jin', from: 280, to: 316 },
  { id: 'nanbei', from: 304, to: 589 },
  { id: 'sui', from: 581, to: 618 },
  { id: 'tang', from: 618, to: 907 },
  { id: 'wudai', from: 907, to: 960 },
  { id: 'liaosong', from: 960, to: 1279 },
  { id: 'yuanmingqing', from: 1271, to: 1911 },
  { id: 'minguo', from: 1912, to: 1949 },
  { id: 'civilwar', from: 1945, to: 1949 },
  { id: 'prc', from: 1949, to: 2026 },
]

const JAPAN_SLOTS: Slot[] = [
  { id: 'kofun', from: 250, to: 537 },
  { id: 'asuka', from: 538, to: 710 },
  { id: 'nara', from: 710, to: 794 },
  { id: 'heian', from: 794, to: 1185 },
  { id: 'kamakura', from: 1185, to: 1333 },
  { id: 'muromachi', from: 1336, to: 1467 },
  { id: 'sengoku', from: 1467, to: 1572 },
  { id: 'azuchi', from: 1573, to: 1603 },
  { id: 'edo', from: 1603, to: 1868 },
  { id: 'bakumatsu', from: 1853, to: 1868 },
  { id: 'modern', from: 1868, to: 2026 },
]

const KOREA_SLOTS: Slot[] = [
  { id: 'koancient', from: -108, to: 668 },
  { id: 'kogoryeo', from: 668, to: 1392 },
  { id: 'kojoseon', from: 1392, to: 1897 },
  { id: 'komodern', from: 1882, to: 2026 },
]

const THAILAND_SLOTS: Slot[] = [
  { id: 'thsukhothai', from: 1238, to: 1351 },
  { id: 'thayutthaya', from: 1438, to: 1767 },
  { id: 'thchakri', from: 1782, to: 1909 },
  { id: 'thmodern', from: 1932, to: 1997 },
]

const VIETNAM_SLOTS: Slot[] = [
  { id: 'vnnorth', from: -111, to: 1009 },
  { id: 'vndynasty', from: 1010, to: 1802 },
  { id: 'vnnguyen', from: 1802, to: 1945 },
  { id: 'vnmodern', from: 1945, to: 1990 },
]

const MALAYSIA_SLOTS: Slot[] = [
  { id: 'mymalacca', from: 1400, to: 1511 },
  { id: 'mycolonial', from: 1511, to: 1941 },
  { id: 'mymerdeka', from: 1941, to: 1965 },
  { id: 'mymodern', from: 1965, to: 2026 },
]

const PHILIPPINES_SLOTS: Slot[] = [
  { id: 'phspanish', from: 1565, to: 1898 },
  { id: 'phrevolution', from: 1896, to: 1946 },
  { id: 'phwar', from: 1941, to: 1946 },
  { id: 'phmodern', from: 1946, to: 2026 },
]

const INDONESIA_SLOTS: Slot[] = [
  { id: 'idkingdoms', from: 650, to: 1500 },
  { id: 'iddutch', from: 1602, to: 1942 },
  { id: 'idindependence', from: 1942, to: 1950 },
  { id: 'idmodern', from: 1950, to: 2026 },
]

const INDIA_SLOTS: Slot[] = [
  { id: 'inancient', from: -321, to: 550 },
  { id: 'inmughal', from: 1206, to: 1757 },
  { id: 'inbritish', from: 1757, to: 1947 },
  { id: 'inmodern', from: 1947, to: 2026 },
]

const MYANMAR_SLOTS: Slot[] = [
  { id: 'mmpagan', from: 1044, to: 1287 },
  { id: 'mmtoungoo', from: 1531, to: 1753 },
  { id: 'mmkonbaung', from: 1752, to: 1885 },
  { id: 'mmmodern', from: 1942, to: 2021 },
]

const CAMBODIA_SLOTS: Slot[] = [
  { id: 'khfunan', from: 100, to: 802 },
  { id: 'khangkor', from: 1113, to: 1431 },
  { id: 'khpostangkor', from: 1431, to: 1863 },
  { id: 'khmodern', from: 1953, to: 2000 },
]

const SINGAPORE_SLOTS: Slot[] = [
  { id: 'sgtemasek', from: 1299, to: 1818 },
  { id: 'sgstraits', from: 1819, to: 1941 },
  { id: 'sgwwii', from: 1942, to: 1964 },
  { id: 'sgrepublic', from: 1965, to: 2000 },
]

const MONGOLIA_SLOTS: Slot[] = [
  { id: 'mnsteppe', from: -209, to: 1205 },
  { id: 'mnempire', from: 1206, to: 1368 },
  { id: 'mnnorthern', from: 1368, to: 1910 },
  { id: 'mnmodern', from: 1911, to: 1992 },
]

const EGYPT_SLOTS: Slot[] = [
  { id: 'egpharaonic', from: -3100, to: -1070 },
  { id: 'egptolemaic', from: -332, to: 641 },
  { id: 'egislamic', from: 641, to: 1798 },
  { id: 'egmodern', from: 1798, to: 2011 },
]

const IRAN_SLOTS: Slot[] = [
  { id: 'irpersia', from: -550, to: 651 },
  { id: 'irislamic', from: 651, to: 1501 },
  { id: 'irsafavid', from: 1501, to: 1925 },
  { id: 'irmodern', from: 1925, to: 2000 },
]

const IRAQ_SLOTS: Slot[] = [
  { id: 'iqmesopotamia', from: -3000, to: -539 },
  { id: 'iqabbasid', from: 637, to: 1258 },
  { id: 'iqottoman', from: 1258, to: 1918 },
  { id: 'iqmodern', from: 1920, to: 2003 },
]

const TURKEY_SLOTS: Slot[] = [
  { id: 'trancient', from: -1600, to: 1071 },
  { id: 'trseljuk', from: 1071, to: 1453 },
  { id: 'trottoman', from: 1453, to: 1918 },
  { id: 'trrepublic', from: 1919, to: 2000 },
]

const GERMANY_SLOTS: Slot[] = [
  { id: 'dehre', from: 962, to: 1648 },
  { id: 'deprussia', from: 1648, to: 1918 },
  { id: 'deweimar', from: 1918, to: 1945 },
  { id: 'demodern', from: 1945, to: 2005 },
]

const UK_SLOTS: Slot[] = [
  { id: 'ukmedieval', from: 1066, to: 1485 },
  { id: 'uktudor', from: 1485, to: 1707 },
  { id: 'ukempire', from: 1707, to: 1914 },
  { id: 'ukmodern', from: 1914, to: 2005 },
]

const FRANCE_SLOTS: Slot[] = [
  { id: 'frmedieval', from: 843, to: 1589 },
  { id: 'frbourbon', from: 1589, to: 1789 },
  { id: 'frrevolution', from: 1789, to: 1871 },
  { id: 'frmodern', from: 1871, to: 2005 },
]

const ITALY_SLOTS: Slot[] = [
  { id: 'itrome', from: -509, to: 476 },
  { id: 'itrenaissance', from: 1300, to: 1600 },
  { id: 'itrisorgimento', from: 1815, to: 1922 },
  { id: 'itmodern', from: 1922, to: 2005 },
]

const SPAIN_SLOTS: Slot[] = [
  { id: 'esreconquista', from: 711, to: 1492 },
  { id: 'esempire', from: 1492, to: 1700 },
  { id: 'esbourbon', from: 1700, to: 1931 },
  { id: 'esmodern', from: 1931, to: 2005 },
]

const RUSSIA_SLOTS: Slot[] = [
  { id: 'rurus', from: 862, to: 1613 },
  { id: 'ruempire', from: 1613, to: 1917 },
  { id: 'rusoviet', from: 1917, to: 1991 },
  { id: 'rumodern', from: 1991, to: 2008 },
]

const POLAND_SLOTS: Slot[] = [
  { id: 'plpiast', from: 966, to: 1569 },
  { id: 'plcommonwealth', from: 1569, to: 1795 },
  { id: 'plinterwar', from: 1918, to: 1945 },
  { id: 'plmodern', from: 1945, to: 2004 },
]

const UKRAINE_SLOTS: Slot[] = [
  { id: 'uakyivan', from: 882, to: 1349 },
  { id: 'uacossack', from: 1648, to: 1775 },
  { id: 'uasoviet', from: 1917, to: 1991 },
  { id: 'uamodern', from: 1991, to: 2014 },
]

const ROMANIA_SLOTS: Slot[] = [
  { id: 'rodacia', from: 101, to: 1330 },
  { id: 'roprincipalities', from: 1330, to: 1859 },
  { id: 'rokingdom', from: 1859, to: 1947 },
  { id: 'romodern', from: 1947, to: 2007 },
]

const NETHERLANDS_SLOTS: Slot[] = [
  { id: 'nlrevolt', from: 1568, to: 1648 },
  { id: 'nlgolden', from: 1602, to: 1795 },
  { id: 'nlkingdom', from: 1815, to: 1945 },
  { id: 'nlmodern', from: 1945, to: 2005 },
]

const BELGIUM_SLOTS: Slot[] = [
  { id: 'beflanders', from: 1302, to: 1789 },
  { id: 'berevolution', from: 1789, to: 1885 },
  { id: 'beworldwars', from: 1914, to: 1957 },
  { id: 'bemodern', from: 1958, to: 2005 },
]
const USA_SLOTS: Slot[] = [
  { id: 'uscolonial', from: 1607, to: 1789 },
  { id: 'uscivilwar', from: 1789, to: 1877 },
  { id: 'usworldwars', from: 1877, to: 1945 },
  { id: 'usmodern', from: 1945, to: 2008 },
]
const CANADA_SLOTS: Slot[] = [
  { id: 'cacolonial', from: 1608, to: 1867 },
  { id: 'caconfed', from: 1867, to: 1914 },
  { id: 'caworldwars', from: 1914, to: 1945 },
  { id: 'camodern', from: 1945, to: 2005 },
]
const MEXICO_SLOTS: Slot[] = [
  { id: 'mxmesoamerica', from: 250, to: 1521 },
  { id: 'mxnewspain', from: 1521, to: 1821 },
  { id: 'mxrevolution', from: 1821, to: 1920 },
  { id: 'mxmodern', from: 1920, to: 2006 },
]
const BRAZIL_SLOTS: Slot[] = [
  { id: 'brcolonial', from: 1500, to: 1822 },
  { id: 'brempire', from: 1822, to: 1889 },
  { id: 'brrepublic', from: 1889, to: 1964 },
  { id: 'brmodern', from: 1964, to: 2005 },
]
const COLOMBIA_SLOTS: Slot[] = [
  { id: 'cocolonial', from: 1538, to: 1810 },
  { id: 'cograncolombia', from: 1810, to: 1831 },
  { id: 'corepublic', from: 1831, to: 1958 },
  { id: 'comodern', from: 1958, to: 2005 },
]
const ARGENTINA_SLOTS: Slot[] = [
  { id: 'arindependence', from: 1776, to: 1853 },
  { id: 'arbuilding', from: 1853, to: 1930 },
  { id: 'arperon', from: 1930, to: 1983 },
  { id: 'armodern', from: 1983, to: 2005 },
]
const PERU_SLOTS: Slot[] = [
  { id: 'peinca', from: 1200, to: 1533 },
  { id: 'peviceroyalty', from: 1533, to: 1824 },
  { id: 'perepublic', from: 1824, to: 1968 },
  { id: 'pemodern', from: 1968, to: 2005 },
]
const VENEZUELA_SLOTS: Slot[] = [
  { id: 'vecolonial', from: 1527, to: 1810 },
  { id: 'vebolivar', from: 1810, to: 1830 },
  { id: 'veoil', from: 1830, to: 1958 },
  { id: 'vemodern', from: 1958, to: 2005 },
]

const ALL_SLOTS = new Map<string, Slot>()
for (const slot of [
  ...CHINA_SLOTS,
  ...JAPAN_SLOTS,
  ...KOREA_SLOTS,
  ...THAILAND_SLOTS,
  ...VIETNAM_SLOTS,
  ...MALAYSIA_SLOTS,
  ...PHILIPPINES_SLOTS,
  ...INDONESIA_SLOTS,
  ...INDIA_SLOTS,
  ...MYANMAR_SLOTS,
  ...CAMBODIA_SLOTS,
  ...SINGAPORE_SLOTS,
  ...MONGOLIA_SLOTS,
  ...EGYPT_SLOTS,
  ...IRAN_SLOTS,
  ...IRAQ_SLOTS,
  ...TURKEY_SLOTS,
  ...GERMANY_SLOTS,
  ...UK_SLOTS,
  ...FRANCE_SLOTS,
  ...ITALY_SLOTS,
  ...SPAIN_SLOTS,
  ...RUSSIA_SLOTS,
  ...POLAND_SLOTS,
  ...UKRAINE_SLOTS,
  ...ROMANIA_SLOTS,
  ...NETHERLANDS_SLOTS,
  ...BELGIUM_SLOTS,
  ...USA_SLOTS,
  ...CANADA_SLOTS,
  ...MEXICO_SLOTS,
  ...BRAZIL_SLOTS,
  ...COLOMBIA_SLOTS,
  ...ARGENTINA_SLOTS,
  ...PERU_SLOTS,
  ...VENEZUELA_SLOTS,
]) {
  ALL_SLOTS.set(slot.id, slot)
}

/** 國家主題 → 槽位 id 集合（同 TopicContext 的 COUNTRY_ERA_SLOTS 一致）。 */
const COUNTRY_SLOT_IDS: Record<string, string[]> = {
  china: CHINA_SLOTS.map((s) => s.id),
  japan: JAPAN_SLOTS.map((s) => s.id),
  korea: KOREA_SLOTS.map((s) => s.id),
  thailand: THAILAND_SLOTS.map((s) => s.id),
  vietnam: VIETNAM_SLOTS.map((s) => s.id),
  malaysia: MALAYSIA_SLOTS.map((s) => s.id),
  philippines: PHILIPPINES_SLOTS.map((s) => s.id),
  indonesia: INDONESIA_SLOTS.map((s) => s.id),
  india: INDIA_SLOTS.map((s) => s.id),
  myanmar: MYANMAR_SLOTS.map((s) => s.id),
  cambodia: CAMBODIA_SLOTS.map((s) => s.id),
  singapore: SINGAPORE_SLOTS.map((s) => s.id),
  mongolia: MONGOLIA_SLOTS.map((s) => s.id),
  egypt: EGYPT_SLOTS.map((s) => s.id),
  iran: IRAN_SLOTS.map((s) => s.id),
  iraq: IRAQ_SLOTS.map((s) => s.id),
  turkey: TURKEY_SLOTS.map((s) => s.id),
  germany: GERMANY_SLOTS.map((s) => s.id),
  uk: UK_SLOTS.map((s) => s.id),
  france: FRANCE_SLOTS.map((s) => s.id),
  italy: ITALY_SLOTS.map((s) => s.id),
  spain: SPAIN_SLOTS.map((s) => s.id),
  russia: RUSSIA_SLOTS.map((s) => s.id),
  poland: POLAND_SLOTS.map((s) => s.id),
  ukraine: UKRAINE_SLOTS.map((s) => s.id),
  romania: ROMANIA_SLOTS.map((s) => s.id),
  netherlands: NETHERLANDS_SLOTS.map((s) => s.id),
  belgium: BELGIUM_SLOTS.map((s) => s.id),
  usa: USA_SLOTS.map((s) => s.id),
  canada: CANADA_SLOTS.map((s) => s.id),
  mexico: MEXICO_SLOTS.map((s) => s.id),
  brazil: BRAZIL_SLOTS.map((s) => s.id),
  colombia: COLOMBIA_SLOTS.map((s) => s.id),
  argentina: ARGENTINA_SLOTS.map((s) => s.id),
  peru: PERU_SLOTS.map((s) => s.id),
  venezuela: VENEZUELA_SLOTS.map((s) => s.id),
}

/**
 * 年份 → 時代槽位。規則同 App.tsx 的 TopicRoot 切換一致：所有包含呢年的
 * 槽位入面，取開始年最大嗰個（例如 280 年屬晉、581 年屬隋、1945 年屬
 * 國共內戰）。冇任何槽位包含就退返該國最邊一個槽（開頭前退首槽、
 * 結尾後退尾槽）。
 */
function slotForYear(topic: string, year: number): Slot {
  const ids = COUNTRY_SLOT_IDS[topic]
  if (!ids) throw new Error(`unknown topic: ${topic}`)
  let best: Slot | null = null
  for (const id of ids) {
    const slot = ALL_SLOTS.get(id) as Slot
    if (year >= slot.from && year <= slot.to) {
      if (!best || slot.from > best.from) best = slot
    }
  }
  if (best) return best
  const first = ALL_SLOTS.get(ids[0]) as Slot
  const last = ALL_SLOTS.get(ids[ids.length - 1]) as Slot
  return year < first.from ? first : last
}

/** 把年份夾進槽位窗口（人物落地年用，資料超界時收返入窗口）。 */
function clampToSlot(slot: Slot, year: number): number {
  return Math.min(Math.max(year, slot.from), slot.to)
}

// ---------------------------------------------------------------------------
// 繁簡映射：解析 audit-chars.ts 的 HARD 表（鍵為簡體或日文新字、值為正體字）。
// 唔改 audit-chars.ts，只讀佢做單一來源。 HARD 表把簡體字同日文新字
// 都對映返正體，所以前端 normalizeQuery 攞佢做字形歸一。
// ---------------------------------------------------------------------------

function loadHardMap(): Record<string, string> {
  const text = readFileSync(HARD_FILE, 'utf8')
  const start = text.indexOf('const HARD')
  if (start < 0) throw new Error('audit-chars.ts: 搵唔到 HARD 表')
  const body = text.slice(start)
  // 表喺第一個頂層 } 收結（其後係 HARD_WORDS 等其他常量）
  const end = body.indexOf('\n}')
  if (end < 0) throw new Error('audit-chars.ts: HARD 表冇收結')
  const src = body.slice(0, end)
  const map: Record<string, string> = {}
  // 逐個配對抽：'key' 或裸 CJK 字元 key，後接 : 'value'；只收單字對
  const pair = /(?:'([^']+)'|([㐀-鿿]))\s*:\s*'([^']+)'/g
  let m: RegExpExecArray | null
  while ((m = pair.exec(src))) {
    const key = m[1] ?? m[2]
    const value = m[3]
    if (key && value && key.length === 1 && value.length === 1) {
      map[key] = value
    }
  }
  if (Object.keys(map).length < 100) {
    throw new Error('HARD 表解析過少，regex 可能失效')
  }
  return map
}

// ---------------------------------------------------------------------------
// 條目型別（同各數據檔的 interface 對得埋；呢度結構 typing 用最闊嘅欄位）
// ---------------------------------------------------------------------------

interface EvLike {
  id: string
  year: number
  title: string
  desc?: string
  location?: string
  critical?: boolean
  /** 部分數據檔直接把關鍵人物掛在事件上；冇就查詳情層（見各節） */
  keyFigures?: { name: string; role: string }[]
}

interface PeLike {
  id?: string
  name: string
  birth?: number
  death?: number
  activeFrom?: number
  activeTo?: number
  faction?: string
  role?: string
  summary?: string
  /** 三國／戰國 JSON 人物先有：勢力任期 */
  faction_by_year?: { faction?: string; from: number; to: number | null }[]
  /** 三國 JSON 人物：字 */
  字?: string
  /** 周、秦漢人物：表字 */
  courtesy?: string
  /** 戰國、日本時代深潛人物：別名或讀音 */
  aka?: string
  portrait?: string
  portrait_note?: string
  source?: string
}

interface CyLike {
  id: string
  lemma: string
  meaningZhHant?: string
  eraLink?: { year?: number }
  source?: { cite?: string }
  locale?: string
}

interface SearchItem {
  k: 'ev' | 'pe' | 'cy'
  t: string
  e: string
  y: number
  n: string
  /** 事件 id（只事件有；深層連結用）。戰國溢出事件唔掛 id。 */
  id?: string
  s?: string
  f?: string
  c?: number
  /** 事件：關鍵人物姓名（人物檔案用；詳情層冇關鍵人物就唔掛） */
  kf?: string[]
  /** 人物：想像圖路徑（根絕對路徑） */
  p?: string
  /** 人物：想像圖考據依據 */
  pn?: string
  /** 人物：生卒（如「181–234」；一端不詳用「？」） */
  span?: string
  /** 人物：別名、字或日文讀音 */
  aka?: string
  /** 人物：史料依據 */
  src?: string
}

function clip(text: string | undefined, max: number): string | undefined {
  if (!text) return undefined
  const trimmed = text.replace(/\s+/g, ' ').trim()
  if (!trimmed) return undefined
  return trimmed.length > max
    ? `${trimmed.slice(0, max - 1)}…`
    : trimmed
}

/** f 欄：事件用地點、人物用「勢力・身分」、成語用出處。 */
function metaOf(item: SearchItem, raw: unknown): string | undefined {
  if (item.k === 'pe') {
    const pe = raw as PeLike
    const faction =
      pe.faction ?? pe.faction_by_year?.[0]?.faction ?? undefined
    const parts = [faction, pe.role].filter(
      (p): p is string => typeof p === 'string' && p.length > 0,
    )
    return clip(parts.join('・'), META_MAX)
  }
  if (item.k === 'cy') {
    const cy = raw as CyLike
    return clip(cy.source?.cite, META_MAX)
  }
  const ev = raw as EvLike
  return clip(ev.location, META_MAX)
}

/** kf 欄：由關鍵人物列表抽姓名，去空白、去重；冇有效姓名回 undefined。 */
function kfNames(
  kf: { name: string; role: string }[] | undefined,
): string[] | undefined {
  if (!kf) return undefined
  const names: string[] = []
  for (const figure of kf) {
    const name = figure.name.replace(/\s+/g, '').trim()
    if (name && !names.includes(name)) names.push(name)
  }
  return names.length ? names : undefined
}

/** span 欄：生卒年；兩端都不詳就唔掛（例如周、秦漢人物只有活動年）。 */
function spanOf(person: PeLike): string | undefined {
  if (person.birth == null && person.death == null) return undefined
  return `${person.birth ?? '？'}–${person.death ?? '？'}`
}

/**
 * 人物落地年（只用嚟導航，唔係傳記年份）：出生年優先；冇 birth 就用
 * activeFrom/activeTo 中點；再冇就用勢力任期最寬嗰段嘅中點；最後退槽位起點。
 */
function personYear(person: PeLike, slot: Slot): number {
  if (typeof person.birth === 'number') return person.birth
  if (
    typeof person.activeFrom === 'number' &&
    typeof person.activeTo === 'number' &&
    person.activeTo >= person.activeFrom
  ) {
    return Math.round((person.activeFrom + person.activeTo) / 2)
  }
  const tenures = person.faction_by_year ?? []
  if (tenures.length) {
    let widest: { from: number; to: number } | null = null
    for (const t of tenures) {
      const to = typeof t.to === 'number' ? t.to : slot.to
      if (to < t.from) continue
      if (!widest || to - t.from > widest.to - widest.from) {
        widest = { from: t.from, to }
      }
    }
    if (widest) return Math.round((widest.from + widest.to) / 2)
  }
  return slot.from
}

// ---------------------------------------------------------------------------
// 打包 TS 數據檔：寫一個入門檔（import 全部用檔案 URL），用 rolldown 打包
// 再做 import。JSON 檔不入內——直接讀，省打包時間。
// ---------------------------------------------------------------------------

/** [匯出名, 相對 src 路徑]；pack id 對槽位 id 嘅翻譯喺 packToSlot。 */
const TS_IMPORTS: [string, string][] = [
  ['ZHOU_TIMELINE', 'zhou/data/timeline.ts'],
  ['ZHOU_PEOPLE', 'zhou/data/people.ts'],
  ['QINHAN_TIMELINE', 'qinhan/data/timeline.ts'],
  ['QINHAN_PEOPLE', 'qinhan/data/people.ts'],
  ['HEIAN_EVENTS', 'heian/data/history.ts'],
  ['HEIAN_PEOPLE', 'heian/data/history.ts'],
  ['HEIAN_DETAILS', 'heian/data/history.ts'],
  ['BAKUMATSU_EVENTS', 'bakumatsu/data/history.ts'],
  ['BAKUMATSU_PEOPLE', 'bakumatsu/data/history.ts'],
  ['BAKUMATSU_DETAILS', 'bakumatsu/data/history.ts'],
  // 人物檔案（kf 與人物摘要）用的詳情層與人物檔案檔：
  // 三國／戰國 JSON 事件的關鍵人物在詳情檔、摘要在人物檔案檔。
  ['TIMELINE_DETAILS', 'data/timelineDetails.ts'],
  ['SENGOKU_TIMELINE_DETAILS', 'sengoku/data/timelineDetails.ts'],
  ['PERSON_PROFILES', 'data/personProfiles.ts'],
  ['SENGOKU_PERSON_PROFILES', 'sengoku/data/personProfiles.ts'],
  ['DEPTH_EVENTS', 'imperial/data/depth.ts'],
  ['DEPTH_PEOPLE', 'imperial/data/depth.ts'],
  ['KOFUN_PACK', 'japanEras/packs/kofunPack.ts'],
  ['ASUKA_PACK', 'japanEras/packs/asukaPack.ts'],
  ['NARA_PACK', 'japanEras/packs/naraPack.ts'],
  ['KAMAKURA_PACK', 'japanEras/packs/kamakuraPack.ts'],
  ['MUROMACHI_PACK', 'japanEras/packs/muromachiPack.ts'],
  ['AZUCHI_PACK', 'japanEras/packs/azuchiPack.ts'],
  ['EDO_PACK', 'japanEras/packs/edoPack.ts'],
  ['MODERN_JAPAN_PACK', 'japanEras/packs/modernJapanPack.ts'],
  ['JIN_PACK', 'imperial/data/jinPack.ts'],
  ['NANBEI_PACK', 'imperial/data/nanbeiPack.ts'],
  ['SUI_PACK', 'imperial/data/suiPack.ts'],
  ['TANG_PACK', 'imperial/data/tangPack.ts'],
  ['WUDAI_PACK', 'imperial/data/wudaiPack.ts'],
  ['LIAOSONG_PACK', 'imperial/data/liaosongPack.ts'],
  ['YUAN_MING_QING_PACK', 'imperial/data/yuanMingQingPack.ts'],
  ['MINGUO_PACK', 'imperial/data/minguoPack.ts'],
  ['CIVIL_WAR_PACK', 'imperial/data/civilWarPack.ts'],
  ['PRC_PACK', 'imperial/data/prcPack.ts'],
  ['KOANCIENT_PACK', 'countries/korea/koancientPack.ts'],
  ['KOGORYEO_PACK', 'countries/korea/kogoryeoPack.ts'],
  ['KOJOSEON_PACK', 'countries/korea/kojoseonPack.ts'],
  ['KOMODERN_PACK', 'countries/korea/komodernPack.ts'],
  ['THSUKHOTHAI_PACK', 'countries/thailand/thsukhothaiPack.ts'],
  ['THAYUTTHAYA_PACK', 'countries/thailand/thayutthayaPack.ts'],
  ['THCHAKRI_PACK', 'countries/thailand/thchakriPack.ts'],
  ['THMODERN_PACK', 'countries/thailand/thmodernPack.ts'],
  ['VNNORTH_PACK', 'countries/vietnam/vnnorthPack.ts'],
  ['VNDYNASTY_PACK', 'countries/vietnam/vndynastyPack.ts'],
  ['VNNGUYEN_PACK', 'countries/vietnam/vnnguyenPack.ts'],
  ['VNMODERN_PACK', 'countries/vietnam/vnmodernPack.ts'],
  ['MYMALACCA_PACK', 'countries/malaysia/mymalaccaPack.ts'],
  ['MYCOLONIAL_PACK', 'countries/malaysia/mycolonialPack.ts'],
  ['MYMERDEKA_PACK', 'countries/malaysia/mymerdekaPack.ts'],
  ['MYMODERN_PACK', 'countries/malaysia/mymodernPack.ts'],
  ['PHSPANISH_PACK', 'countries/philippines/phspanishPack.ts'],
  ['PHREVOLUTION_PACK', 'countries/philippines/phrevolutionPack.ts'],
  ['PHWAR_PACK', 'countries/philippines/phwarPack.ts'],
  ['PHMODERN_PACK', 'countries/philippines/phmodernPack.ts'],
  ['IDKINGDOMS_PACK', 'countries/indonesia/idkingdomsPack.ts'],
  ['IDDUTCH_PACK', 'countries/indonesia/iddutchPack.ts'],
  ['IDINDEPENDENCE_PACK', 'countries/indonesia/idindependencePack.ts'],
  ['IDMODERN_PACK', 'countries/indonesia/idmodernPack.ts'],
  ['INANCIENT_PACK', 'countries/india/inancientPack.ts'],
  ['INMUGHAL_PACK', 'countries/india/inmughalPack.ts'],
  ['INBRITISH_PACK', 'countries/india/inbritishPack.ts'],
  ['INMODERN_PACK', 'countries/india/inmodernPack.ts'],
  ['MM_PAGAN_PACK', 'countries/myanmar/mmpaganPack.ts'],
  ['MM_TOUNGOO_PACK', 'countries/myanmar/mmtoungooPack.ts'],
  ['MM_KONBAUNG_PACK', 'countries/myanmar/mmkonbaungPack.ts'],
  ['MM_MODERN_PACK', 'countries/myanmar/mmmodernPack.ts'],
  ['KH_FUNAN_PACK', 'countries/cambodia/khfunanPack.ts'],
  ['KH_ANGKOR_PACK', 'countries/cambodia/khangkorPack.ts'],
  ['KH_POSTANGKOR_PACK', 'countries/cambodia/khpostangkorPack.ts'],
  ['KH_MODERN_PACK', 'countries/cambodia/khmodernPack.ts'],
  ['SG_TEMASEK_PACK', 'countries/singapore/sgtemasekPack.ts'],
  ['SG_STRAITS_PACK', 'countries/singapore/sgstraitsPack.ts'],
  ['SG_WW2_PACK', 'countries/singapore/sgww2Pack.ts'],
  ['SG_REPUBLIC_PACK', 'countries/singapore/sgrepublicPack.ts'],
  ['MN_STEPPE_PACK', 'countries/mongolia/mnsteppePack.ts'],
  ['MN_EMPIRE_PACK', 'countries/mongolia/mnempirePack.ts'],
  ['MN_NORTHERN_PACK', 'countries/mongolia/mnnorthernPack.ts'],
  ['MN_MODERN_PACK', 'countries/mongolia/mnmodernPack.ts'],
  ['EG_PHARAONIC_PACK', 'countries/egypt/egpharaonicPack.ts'],
  ['EG_PTOLEMAIC_PACK', 'countries/egypt/egptolemaicPack.ts'],
  ['EG_ISLAMIC_PACK', 'countries/egypt/egislamicPack.ts'],
  ['EG_MODERN_PACK', 'countries/egypt/egmodernPack.ts'],
  ['IR_PERSIA_PACK', 'countries/iran/irpersiaPack.ts'],
  ['IR_ISLAMIC_PACK', 'countries/iran/irislamicPack.ts'],
  ['IR_SAFAVID_PACK', 'countries/iran/irsafavidPack.ts'],
  ['IR_MODERN_PACK', 'countries/iran/irmodernPack.ts'],
  ['IQ_MESOPOTAMIA_PACK', 'countries/iraq/iqmesopotamiaPack.ts'],
  ['IQ_ABBASID_PACK', 'countries/iraq/iqabbasidPack.ts'],
  ['IQ_OTTOMAN_PACK', 'countries/iraq/iqottomanPack.ts'],
  ['IQ_MODERN_PACK', 'countries/iraq/iqmodernPack.ts'],
  ['TR_ANCIENT_PACK', 'countries/turkey/trancientPack.ts'],
  ['TR_SELJUK_PACK', 'countries/turkey/trseljukPack.ts'],
  ['TR_OTTOMAN_PACK', 'countries/turkey/trottomanPack.ts'],
  ['TR_REPUBLIC_PACK', 'countries/turkey/trrepublicPack.ts'],
  ['DE_HRE_PACK', 'countries/germany/dehrePack.ts'],
  ['DE_PRUSSIA_PACK', 'countries/germany/deprussiaPack.ts'],
  ['DE_WEIMAR_PACK', 'countries/germany/deweimarPack.ts'],
  ['DE_MODERN_PACK', 'countries/germany/demodernPack.ts'],
  ['UK_MEDIEVAL_PACK', 'countries/uk/ukmedievalPack.ts'],
  ['UK_TUDOR_PACK', 'countries/uk/uktudorPack.ts'],
  ['UK_EMPIRE_PACK', 'countries/uk/ukempirePack.ts'],
  ['UK_MODERN_PACK', 'countries/uk/ukmodernPack.ts'],
  ['FR_MEDIEVAL_PACK', 'countries/france/frmedievalPack.ts'],
  ['FR_BOURBON_PACK', 'countries/france/frbourbonPack.ts'],
  ['FR_REVOLUTION_PACK', 'countries/france/frrevolutionPack.ts'],
  ['FR_MODERN_PACK', 'countries/france/frmodernPack.ts'],
  ['IT_ROME_PACK', 'countries/italy/itromePack.ts'],
  ['IT_RENAISSANCE_PACK', 'countries/italy/itrenaissancePack.ts'],
  ['IT_RISORGIMENTO_PACK', 'countries/italy/itrisorgimentoPack.ts'],
  ['IT_MODERN_PACK', 'countries/italy/itmodernPack.ts'],
  ['ES_RECONQUISTA_PACK', 'countries/spain/esreconquistaPack.ts'],
  ['ES_EMPIRE_PACK', 'countries/spain/esempirePack.ts'],
  ['ES_BOURBON_PACK', 'countries/spain/esbourbonPack.ts'],
  ['ES_MODERN_PACK', 'countries/spain/esmodernPack.ts'],
  ['RU_RUS_PACK', 'countries/russia/rurusPack.ts'],
  ['RU_EMPIRE_PACK', 'countries/russia/ruempirePack.ts'],
  ['RU_SOVIET_PACK', 'countries/russia/rusovietPack.ts'],
  ['RU_MODERN_PACK', 'countries/russia/rumodernPack.ts'],
  ['PL_PIAST_PACK', 'countries/poland/plpiastPack.ts'],
  ['PL_COMMONWEALTH_PACK', 'countries/poland/plcommonwealthPack.ts'],
  ['PL_INTERWAR_PACK', 'countries/poland/plinterwarPack.ts'],
  ['PL_MODERN_PACK', 'countries/poland/plmodernPack.ts'],
  ['UA_KYIVAN_PACK', 'countries/ukraine/uakyivanPack.ts'],
  ['UA_COSSACK_PACK', 'countries/ukraine/uacossackPack.ts'],
  ['UA_SOVIET_PACK', 'countries/ukraine/uasovietPack.ts'],
  ['UA_MODERN_PACK', 'countries/ukraine/uamodernPack.ts'],
  ['RO_DACIA_PACK', 'countries/romania/rodaciaPack.ts'],
  ['RO_PRINCIPALITIES_PACK', 'countries/romania/roprincipalitiesPack.ts'],
  ['RO_KINGDOM_PACK', 'countries/romania/rokingdomPack.ts'],
  ['RO_MODERN_PACK', 'countries/romania/romodernPack.ts'],
  ['NL_REVOLT_PACK', 'countries/netherlands/nlrevoltPack.ts'],
  ['NL_GOLDEN_PACK', 'countries/netherlands/nlgoldenPack.ts'],
  ['NL_KINGDOM_PACK', 'countries/netherlands/nlkingdomPack.ts'],
  ['NL_MODERN_PACK', 'countries/netherlands/nlmodernPack.ts'],
  ['BE_FLANDERS_PACK', 'countries/belgium/beflandersPack.ts'],
  ['BE_REVOLUTION_PACK', 'countries/belgium/berevolutionPack.ts'],
  ['BE_WORLDWARS_PACK', 'countries/belgium/beworldwarsPack.ts'],
  ['BE_MODERN_PACK', 'countries/belgium/bemodernPack.ts'],
  ['US_COLONIAL_PACK', 'countries/usa/uscolonialPack.ts'],
  ['US_CIVILWAR_PACK', 'countries/usa/uscivilwarPack.ts'],
  ['US_WORLDWARS_PACK', 'countries/usa/usworldwarsPack.ts'],
  ['US_MODERN_PACK', 'countries/usa/usmodernPack.ts'],
  ['CA_COLONIAL_PACK', 'countries/canada/cacolonialPack.ts'],
  ['CA_CONFED_PACK', 'countries/canada/caconfedPack.ts'],
  ['CA_WORLDWARS_PACK', 'countries/canada/caworldwarsPack.ts'],
  ['CA_MODERN_PACK', 'countries/canada/camodernPack.ts'],
  ['MX_MESOAMERICA_PACK', 'countries/mexico/mxmesoamericaPack.ts'],
  ['MX_NEWSPAIN_PACK', 'countries/mexico/mxnewspainPack.ts'],
  ['MX_REVOLUTION_PACK', 'countries/mexico/mxrevolutionPack.ts'],
  ['MX_MODERN_PACK', 'countries/mexico/mxmodernPack.ts'],
  ['BR_COLONIAL_PACK', 'countries/brazil/brcolonialPack.ts'],
  ['BR_EMPIRE_PACK', 'countries/brazil/brempirePack.ts'],
  ['BR_REPUBLIC_PACK', 'countries/brazil/brrepublicPack.ts'],
  ['BR_MODERN_PACK', 'countries/brazil/brmodernPack.ts'],
  ['CO_COLONIAL_PACK', 'countries/colombia/cocolonialPack.ts'],
  ['CO_GRANCOLOMBIA_PACK', 'countries/colombia/cograncolombiaPack.ts'],
  ['CO_REPUBLIC_PACK', 'countries/colombia/corepublicPack.ts'],
  ['CO_MODERN_PACK', 'countries/colombia/comodernPack.ts'],
  ['AR_INDEPENDENCE_PACK', 'countries/argentina/arindependencePack.ts'],
  ['AR_BUILDING_PACK', 'countries/argentina/arbuildingPack.ts'],
  ['AR_PERON_PACK', 'countries/argentina/arperonPack.ts'],
  ['AR_MODERN_PACK', 'countries/argentina/armodernPack.ts'],
  ['PE_INCA_PACK', 'countries/peru/peincaPack.ts'],
  ['PE_VICEROYALTY_PACK', 'countries/peru/peviceroyaltyPack.ts'],
  ['PE_REPUBLIC_PACK', 'countries/peru/perepublicPack.ts'],
  ['PE_MODERN_PACK', 'countries/peru/pemodernPack.ts'],
  ['VE_COLONIAL_PACK', 'countries/venezuela/vecolonialPack.ts'],
  ['VE_BOLIVAR_PACK', 'countries/venezuela/vebolivarPack.ts'],
  ['VE_OIL_PACK', 'countries/venezuela/veoilPack.ts'],
  ['VE_MODERN_PACK', 'countries/venezuela/vemodernPack.ts'],
]

async function loadTsData(): Promise<Record<string, unknown>> {
  const dir = mkdtempSync(join(tmpdir(), 'hf-search-index-'))
  try {
    // 確認所有來源檔存在，先於打包報錯（錯誤訊息指path）
    for (const [, rel] of TS_IMPORTS) {
      const abs = join(SRC, rel)
      if (!existsSync(abs)) throw new Error(`數據檔唔存在: src/${rel}`)
    }
    const lines = TS_IMPORTS.map(
      ([name, rel]) =>
        `export { ${name} } from ${JSON.stringify(
          pathToFileURL(join(SRC, rel)).href,
        )}`,
    )
    const entry = join(dir, 'entry.ts')
    writeFileSync(entry, `${lines.join('\n')}\n`)
    const outDir = join(dir, 'dist')
    await build({
      input: entry,
      cwd: REPO,
      output: {
        format: 'es',
        dir: outDir,
        entryFileNames: '[name].mjs',
      },
    })
    const mod = (await import(
      pathToFileURL(join(outDir, 'entry.mjs')).href
    )) as Record<string, unknown>
    return mod
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

function readJson<T>(rel: string): T {
  return JSON.parse(readFileSync(join(REPO, rel), 'utf8')) as T
}

// ---------------------------------------------------------------------------
// 主流程
// ---------------------------------------------------------------------------

interface PackLike {
  id: string
  events?: EvLike[]
  people?: PeLike[]
  /**
   * 關鍵人物冇直接掛在事件上的 pack（例如平安以前的日本深潛 pack）：
   * 用事件 id 查詳情層。查唔到回 undefined，該事件就唔掛 kf。
   */
  detailFor?: (
    id: string,
  ) => { keyFigures?: { name: string; role: string }[] } | undefined
}

function main(): void {
  void (async () => {
    const hard = loadHardMap()
    const ts = await loadTsData()

    const items: SearchItem[] = []
    const seen = new Set<string>()

    function add(item: SearchItem, raw: unknown): void {
      const key = `${item.k}|${item.t}|${item.e}|${item.n}`
      if (seen.has(key)) return
      seen.add(key)
      const snippet = clip(
        item.k === 'cy'
          ? (raw as CyLike).meaningZhHant
          : item.k === 'pe'
            ? (raw as PeLike).summary
            : (raw as EvLike).desc,
        SNIPPET_MAX,
      )
      if (snippet) item.s = snippet
      const meta = metaOf(item, raw)
      if (meta) item.f = meta
      item.c = item.c === 1 ? 1 : undefined
      items.push(item)
    }

    function addEvent(
      ev: EvLike,
      topic: string,
      slotId: string,
      year = ev.year,
      includeId = true,
      kf?: { name: string; role: string }[],
    ): void {
      const item: SearchItem = {
        k: 'ev',
        t: topic,
        e: slotId,
        y: year,
        n: ev.title,
        c: ev.critical === true ? 1 : undefined,
      }
      const names = kfNames(kf)
      if (names) item.kf = names
      // id 係深層連結嘅鑰匙：目標槽位嘅時間軸要搵得到先至開到卡。
      // 渲染唔到嘅事件（戰國溢出）掛 id 只會造成死連結，所以唔掛。
      if (includeId) item.id = ev.id
      add(item, ev)
    }

    // 人物檔案備援：三國／戰國 JSON 人物的摘要唔喺 JSON 自身，
    // 喺人物檔案檔（按人物 id 對映）。缺摘要時由檔案補上。
    const sanguoProfiles = ts.PERSON_PROFILES as Record<
      string,
      { summary?: string } | undefined
    >
    const sengokuProfiles = ts.SENGOKU_PERSON_PROFILES as Record<
      string,
      string | undefined
    >
    function profileSummaryOf(person: PeLike, slot: Slot): string | undefined {
      if (!person.id) return undefined
      if (slot.id === 'sanguo') return sanguoProfiles[person.id]?.summary
      if (slot.id === 'sengoku') return sengokuProfiles[person.id]
      return undefined
    }

    function addPerson(person: PeLike, topic: string, slot: Slot): void {
      const item: SearchItem = {
        k: 'pe',
        t: topic,
        e: slot.id,
        y: clampToSlot(slot, personYear(person, slot)),
        n: person.name,
      }
      const summary = person.summary ?? profileSummaryOf(person, slot)
      const snippet = clip(summary, SNIPPET_MAX)
      if (snippet) item.s = snippet
      if (person.portrait) item.p = person.portrait
      if (person.portrait_note) item.pn = person.portrait_note
      const span = spanOf(person)
      if (span) item.span = span
      const aka = person.aka ?? person.courtesy ?? person.字
      if (aka) item.aka = aka
      if (person.source) item.src = person.source
      add(item, person)
    }

    // pack id → 槽位 id 對照（MODERN_JAPAN_PACK 的 pack id 係 'modern-japan'，
    // 槽位 id 係 'modern'；其餘 pack id 同槽位 id 完全一致）。
    const packToSlot: Record<string, string> = {
      'modern-japan': 'modern',
    }
    // 槽位 id → 所屬主題（照 COUNTRY_SLOT_IDS 反查）
    const slotTopic = new Map<string, string>()
    for (const [topic, ids] of Object.entries(COUNTRY_SLOT_IDS)) {
      for (const id of ids) slotTopic.set(id, topic)
    }

    // ---- 1. pack（日本八＋imperial 十＋十一國四十四）----------------------
    // pack 先落：同名的話 pack 版（網站真正渲染嗰版）喺 dedup 入面贏。
    const depthEvents = ts.DEPTH_EVENTS as Record<string, EvLike[]>
    const depthPeople = ts.DEPTH_PEOPLE as Record<string, PeLike[]>
    for (const [name] of TS_IMPORTS) {
      if (!name.endsWith('_PACK')) continue
      const pack = ts[name] as PackLike
      const slotId = packToSlot[pack.id] ?? pack.id
      const slot = ALL_SLOTS.get(slotId)
      const topic = slotTopic.get(slotId)
      if (!slot || !topic) {
        throw new Error(`pack ${name}: 對唔上槽位 ${pack.id}`)
      }
      for (const ev of pack.events ?? []) {
        addEvent(
          ev,
          topic,
          slotId,
          undefined,
          true,
          ev.keyFigures ?? pack.detailFor?.(ev.id)?.keyFigures,
        )
      }
      // ImperialPeople：DEPTH_PEOPLE 有呢個時代就成組取代 pack people
      const people =
        topic === 'china' && depthPeople[slotId]?.length
          ? depthPeople[slotId]
          : pack.people ?? []
      for (const person of people) addPerson(person, topic, slot)
    }

    // ---- 2. imperial DEPTH_EVENTS（九個時代；civilwar 無 depth）-----------
    for (const slotId of Object.keys(depthEvents)) {
      if (!ALL_SLOTS.has(slotId)) {
        throw new Error(`DEPTH_EVENTS 鍵唔係槽位 id: ${slotId}`)
      }
      for (const ev of depthEvents[slotId]) {
        addEvent(ev, 'china', slotId, undefined, true, ev.keyFigures)
      }
    }

    // ---- 3. 事件：JSON 兩份（三國、戰國）----------------------------------
    // JSON 事件自身冇關鍵人物欄：查各自的詳情檔（按事件 id）。
    const sanguoDetails = ts.TIMELINE_DETAILS as Record<
      string,
      { keyFigures?: { name: string; role: string }[] } | undefined
    >
    const src3k = readJson<EvLike[]>('src/data/timeline.json')
    for (const ev of src3k) {
      addEvent(
        ev,
        'china',
        'sanguo',
        undefined,
        true,
        sanguoDetails[ev.id]?.keyFigures,
      )
    }

    // 戰國 JSON：1572 以內行 sengoku；1573 起嘅先擱低，等 pack 落完先改掛。
    const sengokuDetails = ts.SENGOKU_TIMELINE_DETAILS as Record<
      string,
      { keyFigures?: { name: string; role: string }[] } | undefined
    >
    const sengoku = readJson<EvLike[]>('src/sengoku/data/timeline.json')
    const sengokuOverflow: EvLike[] = []
    for (const ev of sengoku) {
      if (ev.year > 1572) sengokuOverflow.push(ev)
      else {
        addEvent(
          ev,
          'japan',
          'sengoku',
          undefined,
          true,
          sengokuDetails[ev.id]?.keyFigures,
        )
      }
    }

    // ---- 4. 事件：TS 數據檔（周、秦漢、平安、幕末）------------------------
    // 周、秦漢嘅事件跨槽（春秋／戰國、秦／漢），按年slotForYear。
    // 周、秦漢事件自帶關鍵人物欄；平安、幕末查各自的詳情檔。
    for (const ev of ts.ZHOU_TIMELINE as EvLike[]) {
      addEvent(
        ev,
        'china',
        slotForYear('china', ev.year).id,
        undefined,
        true,
        ev.keyFigures,
      )
    }
    for (const ev of ts.QINHAN_TIMELINE as EvLike[]) {
      addEvent(
        ev,
        'china',
        slotForYear('china', ev.year).id,
        undefined,
        true,
        ev.keyFigures,
      )
    }
    const heianDetails = ts.HEIAN_DETAILS as Record<
      string,
      { keyFigures?: { name: string; role: string }[] } | undefined
    >
    const bakumatsuDetails = ts.BAKUMATSU_DETAILS as Record<
      string,
      { keyFigures?: { name: string; role: string }[] } | undefined
    >
    // 平安（794–1185）同幕末（1853–1868）各自一個槽；幕末有一條 1869
    // （箱館·五稜郭）超界，照實保留年份，落地時 app 自己夾。
    for (const ev of ts.HEIAN_EVENTS as EvLike[]) {
      addEvent(
        ev,
        'japan',
        'heian',
        undefined,
        true,
        heianDetails[ev.id]?.keyFigures,
      )
    }
    for (const ev of ts.BAKUMATSU_EVENTS as EvLike[]) {
      addEvent(
        ev,
        'japan',
        'bakumatsu',
        undefined,
        true,
        bakumatsuDetails[ev.id]?.keyFigures,
      )
    }

    // ---- 5. 戰國 JSON 溢出事件（1573–1615）--------------------------------
    // slotForYear 會將 1573 起嘅年分派俾安土桃山／江戶；同 pack 撞名嘅
    // （本能寺之變、山崎之戰、小田原征伐、關原之戰）已經喺第 1 步入咗
    // seen，呢度自動跳過。溢出事件喺任何槽都渲染唔到（安土／江戶模組讀
    // 自己嘅 pack，唔讀呢份 JSON），掛 id 只會造成死連結，所以唔掛。
    for (const ev of sengokuOverflow) {
      addEvent(
        ev,
        'japan',
        slotForYear('japan', ev.year).id,
        ev.year,
        false,
        sengokuDetails[ev.id]?.keyFigures,
      )
    }

    // ---- 6. 人物：JSON 兩份（三國、戰國）----------------------------------
    // 三國人物只有三國槽渲染、戰國人物只有戰國槽渲染：固定槽位，
    // 落地年夾入窗口。
    const sanguoSlot = ALL_SLOTS.get('sanguo') as Slot
    for (const person of readJson<PeLike[]>('src/data/people.json')) {
      addPerson(person, 'china', sanguoSlot)
    }
    const sengokuSlot = ALL_SLOTS.get('sengoku') as Slot
    for (const person of readJson<PeLike[]>(
      'src/sengoku/data/people.json',
    )) {
      addPerson(person, 'japan', sengokuSlot)
    }

    // ---- 7. 人物：TS 數據檔（周、秦漢、平安、幕末）------------------------
    // 周、秦漢人物跨槽（用 activeFrom/activeTo 中點定時代）。
    for (const person of ts.ZHOU_PEOPLE as PeLike[]) {
      const probe = personYear(person, CHINA_SLOTS[0])
      addPerson(person, 'china', slotForYear('china', probe))
    }
    for (const person of ts.QINHAN_PEOPLE as PeLike[]) {
      const probe = personYear(person, CHINA_SLOTS[0])
      addPerson(person, 'china', slotForYear('china', probe))
    }
    // 平安、幕末人物各自歸本槽（最澄 birth 767 都算平安人物，佢喺平安槽
    // 794 年起就渲染到）。
    const heianSlot = ALL_SLOTS.get('heian') as Slot
    for (const person of ts.HEIAN_PEOPLE as PeLike[]) {
      addPerson(person, 'japan', heianSlot)
    }
    const bakumatsuSlot = ALL_SLOTS.get('bakumatsu') as Slot
    for (const person of ts.BAKUMATSU_PEOPLE as PeLike[]) {
      addPerson(person, 'japan', bakumatsuSlot)
    }

    // ---- 8. 成語 ----------------------------------------------------------------
    const idioms = readJson<CyLike[]>('src/chengyu/data/idioms.json')
    for (const cy of idioms) {
      const year = cy.eraLink?.year
      if (typeof year !== 'number') continue
      // locale：zh 行中國軌、jp 行日本軌（filterByYear 嘅 localesForChinaTrack
      // ／localesForJapanTrack）；shared 兩軌都渲染，但五條 shared 嘅年份全部
      // 喺中國槽窗口入面，統一歸中國軌（詳見檔頭註解）。
      const topic = cy.locale === 'jp' ? 'japan' : 'china'
      const slot = slotForYear(topic, year)
      add(
        {
          k: 'cy',
          t: topic,
          e: slot.id,
          y: year,
          n: cy.lemma,
        },
        cy,
      )
    }

    // ---- 排序與輸出 ---------------------------------------------------------
    items.sort((a, b) =>
      a.k === b.k
        ? a.n === b.n
          ? a.y - b.y
          : a.n.localeCompare(b.n, 'zh-Hant')
        : a.k < b.k
          ? -1
          : 1,
    )
    const byTopic: Record<string, number> = {}
    for (const topic of Object.keys(COUNTRY_SLOT_IDS)) {
      byTopic[topic] = items.filter((i) => i.t === topic).length
    }
    const counts = {
      total: items.length,
      ev: items.filter((i) => i.k === 'ev').length,
      pe: items.filter((i) => i.k === 'pe').length,
      cy: items.filter((i) => i.k === 'cy').length,
      byTopic,
    }
    const payload = { v: 1, counts, s2t: hard, items }
    const json = JSON.stringify(payload)
    const bytes = Buffer.byteLength(json, 'utf8')
    if (bytes > SIZE_LIMIT) {
      throw new Error(
        `search-index.json 超過 ${SIZE_LIMIT / 1024} KB（而家 ${(bytes / 1024).toFixed(1)} KB）`,
      )
    }
    writeFileSync(OUT, json, 'utf8')
    console.log(
      `search-index.json：${items.length} 條（ev ${counts.ev} / pe ${counts.pe} / cy ${counts.cy}），${(bytes / 1024).toFixed(1)} KB`,
    )
  })().catch((err) => {
    console.error(err instanceof Error ? err.message : err)
    process.exitCode = 1
  })
}

main()