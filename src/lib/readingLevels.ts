import type { ReadingLevel } from './readingPrefs'

export interface ReadingLevelMeta {
  id: ReadingLevel
  short: string
  label: string
  hint: string
}

/** 成熟編輯向的閱讀深度分級，對應底層 elementary / secondary / university 三層資料。 */
export const READING_LEVEL_META: Record<ReadingLevel, ReadingLevelMeta> = {
  elementary: {
    id: 'elementary',
    short: '簡明',
    label: '簡明導讀',
    hint: '脈絡提要，快速掌握事件重點',
  },
  secondary: {
    id: 'secondary',
    short: '標準',
    label: '標準通史',
    hint: '背景、經過與勢力脈絡兼備',
  },
  university: {
    id: 'university',
    short: '進階',
    label: '進階史料',
    hint: '原典引文、學術脈絡與存疑考註',
  },
}

export const READING_LEVEL_ORDER: ReadingLevel[] = [
  'elementary',
  'secondary',
  'university',
]

export interface CardReadingInput {
  desc: string
  layers?: {
    elementary?: string
    secondary?: string
    university?: string
  }
  secondary?: string
  university?: string
  classicQuote?: string
  source?: string
  note?: string
}

export interface CardReadingOutput {
  text: string
  quotePreview?: string
  showSource: boolean
  showNote: boolean
}

/** 依閱讀深度調整時間軸卡片顯示的文稿精簡度與史料附註。 */
export function pickCardReading(
  level: ReadingLevel,
  input: CardReadingInput,
): CardReadingOutput {
  if (level === 'elementary') {
    const raw = input.layers?.elementary?.trim()
    const base = raw && raw.length > 0 ? raw : input.desc
    const text =
      base.length > 140 ? `${base.slice(0, 138).trimEnd()}…` : base
    return {
      text,
      showSource: false,
      showNote: false,
    }
  }

  if (level === 'university') {
    const text =
      input.layers?.university?.trim() ||
      input.university?.trim() ||
      input.secondary?.trim() ||
      input.desc
    const rawQuote = input.classicQuote?.trim()
    let quotePreview: string | undefined
    if (rawQuote && rawQuote !== text && rawQuote !== input.desc) {
      quotePreview =
        rawQuote.length > 160
          ? `${rawQuote.slice(0, 158).trimEnd()}…`
          : rawQuote
    }
    return {
      text,
      quotePreview,
      showSource: Boolean(input.source),
      showNote: Boolean(input.note),
    }
  }

  return {
    text: input.desc,
    showSource: Boolean(input.source),
    showNote: Boolean(input.note),
  }
}
