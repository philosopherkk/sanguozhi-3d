/**
 * 「同年亞洲」對照的資料層：沿用建置時產出的 search-index.json
 * （與全站搜尋同源、共用同一份載入快取，零額外下載），
 * 以目前年份為中心，整理其他五國在視窗之內的事件。
 */
import { TOPIC_META, type AppTopic } from '../state/TopicContext'
import type { SearchIndex, SearchItem } from './globalSearch'

/** 視窗寬度：只看當年、前後各 5 年、前後各 15 年。 */
export type SameYearWindow = 0 | 5 | 15

/** 搜尋條目加上年份差距（負數＝早於目前年份，正數＝晚於）。 */
export interface SameYearItem extends SearchItem {
  delta: number
}

/** 一個國家在視窗之內的事件（至多 MAX_PER_COUNTRY 條）。 */
export interface SameYearGroup {
  topic: AppTopic
  label: string
  items: SameYearItem[]
}

export interface SameYearResult {
  year: number
  windowYears: SameYearWindow
  /** 保留條目中恰好落在目前年份的數目 */
  exactCount: number
  /** 所有分組保留條目的總數 */
  totalCount: number
  groups: SameYearGroup[]
}

/** 每國展示上限：視窗內命中再多，也只留最近的幾條。 */
export const MAX_PER_COUNTRY = 4

/**
 * 以 `year` 為中心對照其他五國的事件：
 * 只取事件條目（k === 'ev'）、排除目前國家、取 |差距| ≤ windowYears 者；
 * 依 TOPIC_META 順序分組（無命中的國家不出現），組內以（時代、年份、標題）
 * 去重，排序採「年份最近優先→關鍵事變優先→年份早到晚→標題排序」，
 * 每國至多留 MAX_PER_COUNTRY 條。
 */
export function findSameYearEvents(
  index: SearchIndex,
  currentTopic: AppTopic,
  year: number,
  windowYears: SameYearWindow = 5,
): SameYearResult {
  const groups: SameYearGroup[] = []
  let exactCount = 0
  let totalCount = 0
  for (const meta of TOPIC_META) {
    if (meta.id === currentTopic) continue
    const seen = new Set<string>()
    const matched: SameYearItem[] = []
    for (const item of index.items) {
      if (item.k !== 'ev' || item.t !== meta.id) continue
      const delta = item.y - year
      if (Math.abs(delta) > windowYears) continue
      const key = `${item.e}\u0000${item.y}\u0000${item.n}`
      if (seen.has(key)) continue
      seen.add(key)
      matched.push({ ...item, delta })
    }
    if (matched.length === 0) continue
    matched.sort((a, b) => {
      const da = Math.abs(a.delta)
      const db = Math.abs(b.delta)
      if (da !== db) return da - db
      const ca = a.c === 1 ? 0 : 1
      const cb = b.c === 1 ? 0 : 1
      if (ca !== cb) return ca - cb
      if (a.y !== b.y) return a.y - b.y
      return a.n.localeCompare(b.n, 'zh-Hant')
    })
    const items = matched.slice(0, MAX_PER_COUNTRY)
    for (const item of items) {
      if (item.delta === 0) exactCount += 1
    }
    totalCount += items.length
    groups.push({ topic: meta.id, label: meta.label, items })
  }
  return { year, windowYears, exactCount, totalCount, groups }
}