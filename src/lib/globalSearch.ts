/**
 * 全站搜尋的資料層：載入建置時產出的 search-index.json
 * （scripts/build_search_index.ts），提供查詢正規化與結果排序。
 *
 * 索引只抓取一次，以 Promise 網住；抓取失敗（例如索引尚未建置）會清掉
 * 快取，下次開啟時重試。
 */

export type SearchKind = 'ev' | 'pe' | 'cy'

/** 篩選器：全部、三類條目、或只看關鍵事變。 */
export type SearchFilter = 'all' | SearchKind | 'critical'

export interface SearchItem {
  /** 條目類型：事件、人物、成語 */
  k: SearchKind
  /** 國家主題 id（china、japan、korea、thailand、vietnam、malaysia） */
  t: string
  /** 時代槽位 id，與 TopicContext 的槽位一致 */
  e: string
  /** 年份（負數為西元前） */
  y: number
  /** 標題或人名 */
  n: string
  /**
   * 事件 id，供深層連結使用；只有事件條目有這個欄位。
   * 戰國溢出事件（1573–1615）無法在任何槽位渲染，因此不掛這個欄位；
   * 人物與成語條目亦沒有。
   */
  id?: string
  /** 摘要（至多 55 字元） */
  s?: string
  /** 附註（至多 60 字元）：地點、勢力與身分、或出處 */
  f?: string
  /** 1 表示關鍵事變 */
  c?: number
  /**
   * 事件條目：關鍵人物姓名（取自各時代詳情層的關鍵人物欄）。
   * 人物檔案（src/lib/personDossier.ts）以它把事件串到人物身上；
   * 詳情層沒有關鍵人物的事件不掛這個欄位。
   */
  kf?: string[]
  /** 人物條目：想像圖路徑（根絕對路徑，渲染時經 withBase 解析） */
  p?: string
  /** 人物條目：想像圖的考據依據 */
  pn?: string
  /** 人物條目：生卒年（如「181–234」；一端不詳以「？」表示） */
  span?: string
  /** 人物條目：別名、字或日文讀音 */
  aka?: string
  /** 人物條目：史料依據 */
  src?: string
}

export interface SearchIndex {
  v: number
  counts: {
    total: number
    ev: number
    pe: number
    cy: number
    byTopic: Record<string, number>
  }
  /**
   * 簡體與日文舊字形對應正體字的映射，來源是 scripts/audit-chars.ts
   * 的 HARD 表。查詢與索引內容都經它正規化，字形混用都能命中。
   */
  s2t: Record<string, string>
  items: SearchItem[]
}

/** 結果上限：一次最多列 40 條。 */
export const MAX_RESULTS = 40

let cache: Promise<SearchIndex | null> | null = null

/** 載入索引（同一個 Promise 重複使用；失敗後下次呼叫會重試）。 */
export function loadSearchIndex(): Promise<SearchIndex | null> {
  if (!cache) {
    cache = fetch(`${import.meta.env.BASE_URL}search-index.json`)
      .then(async (res) => (res.ok ? ((await res.json()) as SearchIndex) : null))
      .catch(() => null)
      .then((value) => {
        if (!value) cache = null
        return value
      })
  }
  return cache
}

/**
 * 正規化一段文字：逐字經 s2t 映射（簡體、日文舊字形轉正體）再轉小寫。
 * 索引內容比對前也經這裡，所以查詢與內容的字形差異不影響命中。
 */
function normalizeText(text: string, s2t: Record<string, string>): string {
  let out = ''
  for (const ch of text) {
    out += s2t[ch] ?? ch
  }
  return out.toLowerCase()
}

/**
 * 正規化查詢字串：逐個字元經 s2t 映射，去掉所有空白並轉小寫。
 * 中文書寫不靠空白分詞，去空白可讓「赤壁 之戰」之類的手誤照樣命中。
 */
export function normalizeQuery(
  query: string,
  s2t: Record<string, string>,
): string {
  return normalizeText(query, s2t).replace(/\s+/g, '')
}

/**
 * 解析年份查詢：「208」＝208 年、「前221」「公元前221」「-221」＝前 221 年。
 * 解析不出年份回 null（「唐」這類文字查詢不進年份通道）。
 */
function parseYearQuery(needle: string): number | null {
  const m = /^(?:(前|公元前))?(-?\d{1,4})年?$/.exec(needle)
  if (!m) return null
  const n = Number(m[2])
  if (!Number.isFinite(n)) return null
  return m[1] ? -Math.abs(n) : n
}

/** 符合篩選器的條目才入結果。 */
function matchesFilter(item: SearchItem, filter: SearchFilter): boolean {
  switch (filter) {
    case 'all':
      return true
    case 'critical':
      return item.c === 1
    default:
      return item.k === filter
  }
}

/** 排序用的正規化列：索引載入後算一次，查詢時不再逐條映射。 */
interface Row {
  item: SearchItem
  /** 正規化標題 */
  n: string
  /** 正規化摘要（可為空字串） */
  s: string
  /** 正規化附註（可為空字串） */
  f: string
}

let decorated: { index: SearchIndex; rows: Row[] } | null = null

function rowsFor(index: SearchIndex): Row[] {
  if (decorated && decorated.index === index) return decorated.rows
  const rows = index.items.map((item) => ({
    item,
    n: normalizeText(item.n, index.s2t),
    s: item.s ? normalizeText(item.s, index.s2t) : '',
    f: item.f ? normalizeText(item.f, index.s2t) : '',
  }))
  decorated = { index, rows }
  return rows
}

/** 相關層級：標題完全相同＞前綴＞子字串＞年份命中＞摘要／附註命中。 */
const TIER_EXACT = 0
const TIER_PREFIX = 1
const TIER_SUBSTRING = 2
const TIER_YEAR = 3
const TIER_TEXT = 4

/**
 * 在索引裡查詢。回傳最多 MAX_RESULTS 條，按相關層級排序：
 * 標題完全相同＞前綴＞子字串＞年份命中＞摘要／附註命中；
 * 同層之內關鍵事變優先，再按年份早到晚、名稱排序。
 * 查詢為空時回空陣列（介面改顯示操作提示）。
 */
export function searchIndex(
  index: SearchIndex,
  query: string,
  filter: SearchFilter,
): SearchItem[] {
  const needle = normalizeQuery(query, index.s2t)
  if (!needle) return []
  const year = parseYearQuery(needle)
  const scored: { tier: number; row: Row }[] = []
  for (const row of rowsFor(index)) {
    if (!matchesFilter(row.item, filter)) continue
    let tier = -1
    if (row.n === needle) tier = TIER_EXACT
    else if (row.n.startsWith(needle)) tier = TIER_PREFIX
    else if (row.n.includes(needle)) tier = TIER_SUBSTRING
    else if (year !== null && row.item.y === year) tier = TIER_YEAR
    else if (row.s.includes(needle) || row.f.includes(needle))
      tier = TIER_TEXT
    if (tier >= 0) scored.push({ tier, row })
  }
  scored.sort((a, b) => {
    if (a.tier !== b.tier) return a.tier - b.tier
    const aKey = a.row.item.c === 1 ? 0 : 1
    const bKey = b.row.item.c === 1 ? 0 : 1
    if (aKey !== bKey) return aKey - bKey
    if (a.row.item.y !== b.row.item.y) return a.row.item.y - b.row.item.y
    return a.row.item.n.localeCompare(b.row.item.n, 'zh-Hant')
  })
  return scored.slice(0, MAX_RESULTS).map((entry) => entry.row.item)
}
