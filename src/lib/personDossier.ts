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
  /** 人物條目（傳記欄位）；可能為空，例如只見於事件關鍵人物的事略人物 */
  profiles: SearchItem[]
  /** 該人物掛名關鍵人物的事件，按年份早到晚排序 */
  events: SearchItem[]
  /** 同批事件的其他關鍵人物，按出現次數多寡排序（最多 12 位） */
  coFigures: CoFigure[]
}

/** 關聯人物上限。 */
const CO_FIGURE_LIMIT = 12

/**
 * 由索引組出人物檔案。姓名經 s2t 正規化後：
 * - 人物條目以全名相同收進 profiles；
 * - 事件條目以 kf 欄含此姓名收進 events；
 * - 同批事件的其他 kf 姓名計次為 coFigures。
 */
export function buildPersonDossier(
  name: string,
  index: SearchIndex,
): PersonDossier {
  const needle = normalizeQuery(name, index.s2t)
  if (!needle) return { profiles: [], events: [], coFigures: [] }

  const profiles: SearchItem[] = []
  const events: SearchItem[] = []
  const counts = new Map<string, number>()

  for (const item of index.items) {
    if (item.k === 'pe') {
      if (normalizeQuery(item.n, index.s2t) === needle) profiles.push(item)
      continue
    }
    if (item.k !== 'ev' || !item.kf || item.kf.length === 0) continue
    const normalizedKf = item.kf.map((figure) =>
      normalizeQuery(figure, index.s2t),
    )
    if (!normalizedKf.includes(needle)) continue
    events.push(item)
    // 關聯人物只統計本檔案事件之列；本人（正規化相同）不計。
    for (let i = 0; i < item.kf.length; i++) {
      if (normalizedKf[i] === needle) continue
      const figure = item.kf[i]
      counts.set(figure, (counts.get(figure) ?? 0) + 1)
    }
  }

  events.sort((a, b) => a.y - b.y)

  const coFigures = [...counts.entries()]
    .map(([figureName, count]) => ({ name: figureName, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'zh-Hant'))
    .slice(0, CO_FIGURE_LIMIT)

  return { profiles, events, coFigures }
}

/** 非同步版本：先載入索引再組檔；索引載入失敗回 null。 */
export async function loadPersonDossier(
  name: string,
): Promise<PersonDossier | null> {
  const index = await loadSearchIndex()
  if (!index) return null
  return buildPersonDossier(name, index)
}
