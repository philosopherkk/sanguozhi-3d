/**
 * 人物檔案引擎：從全站搜尋索引組出一個人物的檔案資料。
 *
 * 索引（public/search-index.json）收錄各時代的事件、人物與成語：
 * 人物條目（k='pe'）帶傳記欄位（摘要、生卒、別稱、出處、想像圖），
 * 事件條目（k='ev'）的 kf 欄記錄關鍵人物姓名。本檔把兩者串起來：
 * 以姓名比對人物條目，收集該人物掛名其間的關鍵事變，再統計
 * 同批事件的其他關鍵人物作為關聯人物。
 *
 * 姓名比對一律經索引的 s2t 映射正規化（與全站搜尋同一口徑），
 * 簡繁字形差異不影響命中。
 */
import {
  loadSearchIndex,
  normalizeQuery,
  type SearchIndex,
  type SearchItem,
} from './globalSearch'

/** 關聯人物：同批事件中的其他關鍵人物及其出現次數。 */
export interface CoFigure {
  /** 姓名（以索引原文呈現） */
  name: string
  /** 在檔案的事件列表中出現的次數 */
  count: number
}

/** 一個人物的檔案資料。 */
export interface PersonDossier {
  /** 顯示姓名（有傳記條目時採主傳記姓名，否則用查詢原名） */
  displayName: string
  /** 人物條目（傳記欄位）；可能為空，例如只見於事件關鍵人物的事略人物 */
  profiles: SearchItem[]
  /** 該人物掛名關鍵人物的事件，按年份早到晚排序 */
  events: SearchItem[]
  /** 同批事件的其他關鍵人物，按出現次數多寡排序（最多 12 位） */
  coFigures: CoFigure[]
  /** 提及該人物之相關成語（最多 8 條，按年份排序） */
  idioms: SearchItem[]
  /** 中文維基百科檢索連結 */
  zhwikiUrl: string
}

/** 關聯人物上限。 */
const CO_FIGURE_LIMIT = 12
/** 相關成語上限。 */
const IDIOM_LIMIT = 8

/** 以分隔符號拆開別名／字號清單。 */
function splitAliases(aka: string | undefined): string[] {
  if (!aka) return []
  return aka
    .split(/[、，,／/\s]+/)
    .map((s) => s.trim())
    .filter(Boolean)
}

/**
 * 由索引組出人物檔案。姓名經 s2t 正規化後：
 * - 人物條目以全名或別名相同收進 profiles；
 * - 事件條目以 kf 欄含本人主名或別名收進 events；
 * - 同批事件的其他 kf 姓名計次為 coFigures；
 * - 成語條目於標題、釋義或出處含顯示姓名時收進 idioms。
 */
export function buildPersonDossier(
  name: string,
  index: SearchIndex,
): PersonDossier {
  const trimmed = name.trim()
  const needle = normalizeQuery(trimmed, index.s2t)
  if (!needle) {
    return {
      displayName: trimmed,
      profiles: [],
      events: [],
      coFigures: [],
      idioms: [],
      zhwikiUrl: '',
    }
  }

  const profiles: SearchItem[] = []
  for (const item of index.items) {
    if (item.k !== 'pe') continue
    if (normalizeQuery(item.n, index.s2t) === needle) {
      profiles.push(item)
      continue
    }
    const aliases = splitAliases(item.aka)
    if (aliases.some((alias) => normalizeQuery(alias, index.s2t) === needle)) {
      profiles.push(item)
    }
  }
  profiles.sort((a, b) => a.y - b.y)

  const displayName = profiles[0]?.n ?? trimmed
  const selfNames = new Set<string>([needle])
  for (const profile of profiles) {
    const normName = normalizeQuery(profile.n, index.s2t)
    if (normName) selfNames.add(normName)
    for (const alias of splitAliases(profile.aka)) {
      const normAlias = normalizeQuery(alias, index.s2t)
      if (normAlias.length >= 2) selfNames.add(normAlias)
    }
  }

  const events: SearchItem[] = []
  const counts = new Map<string, number>()

  for (const item of index.items) {
    if (item.k !== 'ev' || !item.kf || item.kf.length === 0) continue
    const normalizedKf = item.kf.map((figure) =>
      normalizeQuery(figure, index.s2t),
    )
    if (!normalizedKf.some((figure) => selfNames.has(figure))) continue
    events.push(item)
    // 關聯人物只統計本檔案事件之列；本人（主名或別名）不計。
    for (let i = 0; i < item.kf.length; i++) {
      if (selfNames.has(normalizedKf[i])) continue
      const figure = item.kf[i]
      counts.set(figure, (counts.get(figure) ?? 0) + 1)
    }
  }

  events.sort((a, b) => a.y - b.y)

  const coFigures = [...counts.entries()]
    .map(([figureName, count]) => ({ name: figureName, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'zh-Hant'))
    .slice(0, CO_FIGURE_LIMIT)

  const normDisplay = normalizeQuery(displayName, index.s2t)
  const idioms: SearchItem[] = []
  if (normDisplay.length >= 2) {
    for (const item of index.items) {
      if (item.k !== 'cy') continue
      const hitTitle = normalizeQuery(item.n, index.s2t).includes(normDisplay)
      const hitSnippet = item.s
        ? normalizeQuery(item.s, index.s2t).includes(normDisplay)
        : false
      const hitMeta = item.f
        ? normalizeQuery(item.f, index.s2t).includes(normDisplay)
        : false
      if (hitTitle || hitSnippet || hitMeta) idioms.push(item)
    }
    idioms.sort((a, b) => a.y - b.y)
  }

  const zhwikiUrl = displayName
    ? `https://zh.wikipedia.org/w/index.php?search=${encodeURIComponent(displayName)}`
    : ''

  return {
    displayName,
    profiles,
    events,
    coFigures,
    idioms: idioms.slice(0, IDIOM_LIMIT),
    zhwikiUrl,
  }
}

/** 非同步版本：先載入索引再組檔；索引載入失敗回 null。 */
export async function loadPersonDossier(
  name: string,
): Promise<PersonDossier | null> {
  const index = await loadSearchIndex()
  if (!index) return null
  return buildPersonDossier(name, index)
}
