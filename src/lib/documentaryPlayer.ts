/**
 * 智慧紀錄片播放的資料層：純函式、不碰 React 與 DOM。
 *
 * 把 search-index.json 的事件條目壓縮成「每一年一站」的章節（chapter），
 * 供 DocumentaryPlayer 沿時間軸逐站播放；停留時長依是否關鍵事變與播放
 * 速度計算，並夾在安全範圍內，避免空白年把播放卡死、或關鍵年一晃而過。
 */
import type { SearchIndex, SearchItem } from './globalSearch'

/** 播放模式：大事巡覽（逐章停留）或逐年（一年一年快進）。 */
export type DocumentaryMode = 'events' | 'yearly'

/** 播放速度倍率。 */
export type DocumentarySpeed = 0.75 | 1 | 1.5 | 2

/** 可選的播放速度（由慢到快）。 */
export const DOCUMENTARY_SPEEDS: readonly DocumentarySpeed[] = [
  0.75, 1, 1.5, 2,
]

/** 一站：同一年的全部事件，關鍵事變排前面。 */
export interface DocumentaryChapter {
  year: number
  events: SearchItem[]
  hasCritical: boolean
}

/** 各狀態的基準停留毫秒數（未乘速度）。 */
const DWELL_CRITICAL_MS = 3800
const DWELL_EVENT_MS = 2600
const DWELL_EMPTY_MS = 220

/** 停留時長的上下限：再快不短於此、再慢不長於此。 */
const DWELL_MIN_MS = 120
const DWELL_MAX_MS = 6000

function isCritical(item: SearchItem): boolean {
  return item.c === 1
}

/**
 * 把索引裡某個國家某一個時代的事件壓成章節：只收事件條目（k='ev'），
 * 依年份由舊到新分組；同年以關鍵事變優先，其餘按標題以國語排序。
 * onlyCritical 為真時只收關鍵事變（「僅關鍵」篩選）。
 */
export function buildEraChapters(
  index: SearchIndex,
  topic: string,
  era: string,
  onlyCritical = false,
): DocumentaryChapter[] {
  const matched = index.items.filter(
    (item) =>
      item.k === 'ev' &&
      item.t === topic &&
      item.e === era &&
      (!onlyCritical || item.c === 1),
  )
  const byYear = new Map<number, SearchItem[]>()
  for (const item of matched) {
    const bucket = byYear.get(item.y)
    if (bucket) bucket.push(item)
    else byYear.set(item.y, [item])
  }
  return [...byYear.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([year, events]) => {
      const ordered = [...events].sort((a, b) => {
        const criticalGap = Number(isCritical(b)) - Number(isCritical(a))
        if (criticalGap !== 0) return criticalGap
        return a.n.localeCompare(b.n, 'zh-Hant')
      })
      return {
        year,
        events: ordered,
        hasCritical: ordered.some(isCritical),
      }
    })
}

/**
 * 一站要停留幾毫秒：關鍵事變停最久，一般事件年其次，空白年（逐年模式的
 * 快進站）最短；再依播放速度縮放，並夾在 120–6000 毫秒之間。
 */
export function dwellMsForChapter(
  chapter: DocumentaryChapter,
  mode: DocumentaryMode,
  speed: DocumentarySpeed,
): number {
  const empty = mode === 'yearly' && chapter.events.length === 0
  const base = chapter.hasCritical
    ? DWELL_CRITICAL_MS
    : empty || chapter.events.length === 0
      ? DWELL_EMPTY_MS
      : DWELL_EVENT_MS
  const raw = Math.round(base / speed)
  return Math.max(DWELL_MIN_MS, Math.min(DWELL_MAX_MS, raw))
}

/**
 * 播放起點：由目前年份起的第一站（chapter.year >= currentYear）。
 * 目前年份尚未確定、或已超過最後一站時回到第 0 站，讓播放鍵永遠有站可停。
 */
export function findInitialChapterIndex(
  chapters: readonly DocumentaryChapter[],
  currentYear: number | null,
): number {
  if (currentYear == null) return 0
  const idx = chapters.findIndex((chapter) => chapter.year >= currentYear)
  return idx === -1 ? 0 : idx
}

/** 下一站：嚴格晚於給定年份的第一站；沒有則回傳 null。 */
export function findNextChapterAfter(
  chapters: readonly DocumentaryChapter[],
  year: number,
): DocumentaryChapter | null {
  const chapter = chapters.find((item) => item.year > year)
  return chapter ?? null
}