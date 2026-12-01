/**
 * 簡易版故事資料轉接（純函式，不碰 React，可單獨測試）。
 *
 * 兩個 pack 家族共用同一個輸出形狀：
 * - Imperial（中國晉至共和國）：`desc`＝小學生層、`secondary`、`university`；
 * - DeepDive（日本古墳至江戶、四國 16 個時代）：`readingFor(id).layers`，缺就用 `desc`。
 * 其餘自訂時代（三國、秦漢、周、平安、戰國、幕末、近代）尚未接上，
 * 由外殼改用舊側欄套簡易版皮。
 */
import type { ImperialPack } from '../imperial/types'
import type { JapanDeepDivePack } from '../japanEras/deepDiveTypes'
import type { ReadingLevel } from '../lib/readingPrefs'

export interface KidStory {
  id: string
  year: number
  month: number | null
  title: string
  /** 依閱讀程度選好的一段文字 */
  text: string
  /** 標題提到的人物頭像（找不到就沒有） */
  portrait?: string
  /** 可選深度欄位：供簡易版故事卡「展開詳情」摺疊區使用 */
  causes?: string
  course?: string
  outcome?: string
  source?: string
}

export interface KidPerson {
  id: string
  name: string
  portrait?: string
  /** 一句簡介 */
  line: string
}

/** 輕量轉接輸入：供尚未遷移到 ImperialPack／DeepDivePack 的舊時代使用。 */
export interface KidSimpleEvent {
  id: string
  year: number
  month?: number
  title: string
  desc: string
  secondary?: string
  university?: string
  causes?: string
  course?: string
  outcome?: string
  source?: string
}

export type KidSource =
  | { kind: 'imperial'; pack: ImperialPack; people: KidPersonSource[] }
  | { kind: 'deep'; pack: JapanDeepDivePack }
  | { kind: 'simple'; events: KidSimpleEvent[]; people: KidPersonSource[] }

interface Named {
  name: string
  portrait?: string
}

/** 取第一句（到第一個句號為止）；整段沒有句號就原樣。 */
export function firstSentence(text: string): string {
  const i = text.search(/[。！？]/)
  return i < 0 ? text.trim() : text.slice(0, i + 1).trim()
}

function portraitFor(title: string, people: Named[]): string | undefined {
  return people.find((p) => p.portrait && title.includes(p.name))?.portrait
}

/** 人物欄位之共同形狀（中國與日本兩邊的人物皆備此四欄）。 */
export interface KidPersonSource {
  id: string
  name: string
  summary: string
  portrait?: string
}

/**
 * 人物之資料來源，與舊版人物面板同一式（`ImperialPeople.tsx` 用
 * `DEPTH_PEOPLE[pack.id] ?? pack.people ?? []`）：中國各時代的人物集中在
 * `depth.ts`，pack 本身多未設 `people` 欄；只讀 `pack.people` 會令人物格全空。
 * 該檔由 `useKidStories.ts` 載入器取回並存入 `source.people`，以免非中國時代亦需下載。
 */
function peopleOf(source: KidSource): KidPersonSource[] {
  if (source.kind === 'imperial' || source.kind === 'simple') return source.people
  return source.pack.people
}

function byTime(a: KidStory, b: KidStory): number {
  return a.year - b.year || (a.month ?? 0) - (b.month ?? 0)
}

export function storiesFrom(source: KidSource, level: ReadingLevel): KidStory[] {
  if (source.kind === 'simple') {
    const people = source.people
    return source.events
      .map((e) => {
        const layers = {
          elementary: e.desc,
          secondary: e.secondary || e.desc,
          university: e.university || e.secondary || e.desc,
        }
        return {
          id: e.id,
          year: e.year,
          month: e.month ?? null,
          title: e.title,
          text: layers[level],
          portrait: portraitFor(e.title, people),
          causes: e.causes,
          course: e.course,
          outcome: e.outcome,
          source: e.source,
        }
      })
      .sort(byTime)
  }
  if (source.kind === 'imperial') {
    const { pack } = source
    const people = peopleOf(source)
    return pack.events
      .map((e) => {
        const layers = {
          elementary: e.desc,
          secondary: e.secondary || e.desc,
          university: e.university || e.secondary || e.desc,
        }
        return {
          id: e.id,
          year: e.year,
          month: e.month ?? null,
          title: e.title,
          text: layers[level],
          portrait: portraitFor(e.title, people),
          causes: e.causes,
          course: e.course,
          outcome: e.outcome,
          source: e.source,
        }
      })
      .sort(byTime)
  }
  const { pack } = source
  return pack.events
    .map((e) => {
      const layers = pack.readingFor(e.id)?.layers
      const detail = pack.detailFor(e.id)
      return {
        id: e.id,
        year: e.year,
        month: e.month ?? null,
        title: e.title,
        text: layers?.[level] || e.desc,
        portrait: portraitFor(e.title, pack.people),
        causes: detail?.causes,
        course: detail?.course,
        outcome: detail?.outcome,
        source: e.source,
      }
    })
    .sort(byTime)
}

export function peopleFrom(source: KidSource): KidPerson[] {
  return peopleOf(source).map((p) => ({
    id: p.id,
    name: p.name,
    portrait: p.portrait,
    line: firstSentence(p.summary),
  }))
}

/** 當年的故事（同一年可有多件）。 */
export function storiesAt(stories: KidStory[], year: number): KidStory[] {
  return stories.filter((s) => s.year === year)
}

/** 下一個有故事的年份（嚴格大於 `year`）；沒有就 null。 */
export function nextStoryYear(stories: KidStory[], year: number): number | null {
  for (const s of stories) if (s.year > year) return s.year
  return null
}

/** 上一個有故事的年份（嚴格小於 `year`）；沒有就 null。 */
export function prevStoryYear(stories: KidStory[], year: number): number | null {
  let found: number | null = null
  for (const s of stories) {
    if (s.year >= year) break
    found = s.year
  }
  return found
}
