import { useCallback, useEffect, useRef, useState } from 'react'
import type { ReadingLevel } from './readingPrefs'
import { readTimelineFromUrl, writeTimelineToUrl } from './timelineUrl'

/**
 * 事件深層連結：`?ev=`（事件 id）與 `?lv=`（閱讀程度）↔ URL 的共用契約。
 *
 * 規則：
 * - 分享連結帶 `?ev=` 時，現行時代的時間軸掛載後按 id 尋找事件；
 *   找到就開啟詳情，並把年份游標移到該年；找不到就移除該參數。
 * - 點擊事件卡開啟或關閉詳情時同步寫入／清除 `?ev=`（replaceState，
 *   保留其餘查詢參數），並透過「複製連結」產生完整分享網址。
 * - 卸載時不清除 `?ev=`：切換時代後，新時代的時間軸會自行讀取此參數
 *   並開啟對應事件；若在卸載時清除，會把為下一個時代寫好的參數洗掉。
 * - `popstate` 時只重讀 `?ev=` 決定開或關，不改寫網址（時代切換由
 *   TopicContext 於同一個 popstate 處理，進來的時代自己讀 `?ev=`）。
 * - `?lv=` 覆蓋 localStorage 存的閱讀程度（elementary／e、secondary／s、
 *   university／u）；使用者手動切換程度後，URL 參數不再是覆蓋。
 */
export const EVENT_LINK_EVENT = 'tk:event'

/** 讀 `?ev=`（或 event）。空字串與缺參數都回傳 null。 */
export function readEventFromUrl(): string | null {
  if (typeof window === 'undefined') return null
  const q = new URLSearchParams(window.location.search)
  const raw = q.get('ev') ?? q.get('event')
  const trimmed = raw?.trim()
  return trimmed ? trimmed : null
}

/** 寫回 `?ev=`（replaceState，保留其餘查詢參數）；傳 null 則移除。無變動就不寫。 */
export function writeEventToUrl(eventId: string | null): void {
  if (typeof window === 'undefined') return
  const q = new URLSearchParams(window.location.search)
  const clean = eventId?.trim() ?? ''
  if (clean) q.set('ev', clean)
  else q.delete('ev')
  q.delete('event')
  const qs = q.toString()
  const next = `${window.location.pathname}${qs ? `?${qs}` : ''}`
  if (next !== `${window.location.pathname}${window.location.search}`) {
    window.history.replaceState(null, '', next)
  }
}

/** 同文件內通知「請開啟或關閉事件詳情」（搜尋結果與同年亞洲視窗使用）。 */
export function announceEvent(eventId: string | null): void {
  if (typeof window === 'undefined') return
  const clean = eventId?.trim() || null
  writeEventToUrl(clean)
  window.dispatchEvent(
    new CustomEvent(EVENT_LINK_EVENT, { detail: { id: clean } }),
  )
}

/** 閱讀程度 → `?lv=` 短碼（寫入 URL 用）。 */
function levelToCode(level: ReadingLevel): string {
  if (level === 'elementary') return 'e'
  if (level === 'secondary') return 's'
  return 'u'
}

/** `?lv=` 的值（長名或短碼，大小寫均接受）→ 閱讀程度；無法識別時回傳 null。 */
function codeToLevel(raw: string): ReadingLevel | null {
  const code = raw.trim().toLowerCase()
  if (code === 'elementary' || code === 'e') return 'elementary'
  if (code === 'secondary' || code === 's') return 'secondary'
  if (code === 'university' || code === 'u') return 'university'
  return null
}

/** 讀 `?lv=`（或 level）。長名與短碼都接受；不認識或不帶參數回傳 null。 */
export function readLevelFromUrl(): ReadingLevel | null {
  if (typeof window === 'undefined') return null
  const q = new URLSearchParams(window.location.search)
  const raw = q.get('lv') ?? q.get('level')
  if (!raw) return null
  return codeToLevel(raw)
}

/** 寫回 `?lv=`（replaceState，保留其餘查詢參數）。無變動就不寫。 */
export function writeLevelToUrl(level: ReadingLevel): void {
  if (typeof window === 'undefined') return
  const q = new URLSearchParams(window.location.search)
  q.set('lv', levelToCode(level))
  q.delete('level')
  const qs = q.toString()
  const next = `${window.location.pathname}${qs ? `?${qs}` : ''}`
  if (next !== `${window.location.pathname}${window.location.search}`) {
    window.history.replaceState(null, '', next)
  }
}

/**
 * 組出事件分享連結：以現行網址為底（保留時代 `?e=` 等參數），
 * 覆蓋 `y`／`ev`／`lv`。無 window 環境（建置時）回傳空字串。
 */
export function buildEventShareUrl(params: {
  eventId?: string
  year?: number
  level?: ReadingLevel
}): string {
  if (typeof window === 'undefined') return ''
  const q = new URLSearchParams(window.location.search)
  if (params.year !== undefined && Number.isFinite(params.year)) {
    q.set('y', String(Math.trunc(params.year)))
  }
  if (params.eventId) {
    q.set('ev', params.eventId)
    q.delete('event')
  }
  if (params.level) {
    q.set('lv', levelToCode(params.level))
    q.delete('level')
  }
  const qs = q.toString()
  return `${window.location.origin}${window.location.pathname}${qs ? `?${qs}` : ''}`
}

export interface UseEventDeepLinkOptions<T extends { id: string; year: number }> {
  /** 本時代「可開啟」的事件清單；有範圍過濾的時代請傳過濾後的清單。 */
  items: T[]
  /** 細部篩選：不適用本時代的事件（例如未渲染的溢出卡）回傳 false。 */
  canOpen?: (event: T) => boolean
  /** 把年份游標移到事件年份（時代有年份 setter 時提供）。 */
  onJumpYear?: (year: number) => void
}

export interface UseEventDeepLinkResult<T extends { id: string; year: number }> {
  /** 目前開啟的事件 id；未開啟為 null。 */
  openId: string | null
  /** 依 id 在 items 中尋找事件；找不到或不可開啟回傳 undefined。 */
  openEventById: (id: string | null) => T | undefined
  /** 點擊事件卡開啟詳情，並將事件 id 寫入網址 `?ev=`。 */
  open: (id: string) => void
  /** 關閉詳情，並移除網址上的 `?ev=`。 */
  closeEvent: () => void
}

/**
 * 讓時間軸元件以最小成本支援事件深層連結：掛載時讀 `?ev=`、
 * 監聽 `tk:event` 與 popstate，並維持 openId 狀態。
 */
export function useEventDeepLink<T extends { id: string; year: number }>(
  options: UseEventDeepLinkOptions<T>,
): UseEventDeepLinkResult<T> {
  const { items, canOpen, onJumpYear } = options
  const [openId, setOpenId] = useState<string | null>(null)

  const itemsRef = useRef(items)
  const canOpenRef = useRef(canOpen)
  const onJumpYearRef = useRef(onJumpYear)
  useEffect(() => {
    itemsRef.current = items
    canOpenRef.current = canOpen
    onJumpYearRef.current = onJumpYear
  })

  const findEvent = useCallback((id: string | null): T | undefined => {
    if (!id) return undefined
    const allowed = canOpenRef.current
    return itemsRef.current.find(
      (ev) => ev.id === id && (!allowed || allowed(ev)),
    )
  }, [])

  const openEventById = useCallback(
    (id: string | null) => findEvent(id),
    [findEvent],
  )

  /** 開啟事件時把年份游標移到該年（同年時保留原有月份，否則清除月份）。 */
  const syncYear = useCallback((event: { year: number }) => {
    onJumpYearRef.current?.(event.year)
    const cur = readTimelineFromUrl()
    writeTimelineToUrl({
      year: event.year,
      month: cur.year === event.year ? cur.month : null,
    })
  }, [])

  // 掛載時處理 ?ev=：命中就開啟並移年份；查無此事件就移除殘留參數。
  // 只跑這一次——切換時代後新元件掛載時會自行讀取，不在卸載時清除。
  useEffect(() => {
    if (typeof window === 'undefined') return
    const event = findEvent(readEventFromUrl())
    if (event) {
      setOpenId(event.id)
      syncYear(event)
    } else {
      writeEventToUrl(null)
    }
  }, [findEvent, syncYear])

  // 同文件開啟（tk:event）與瀏覽器前進／後退（popstate）都重新核對。
  // popstate 不改寫網址：時代切換由 TopicContext 在同一個 popstate 處理。
  useEffect(() => {
    if (typeof window === 'undefined') return
    const onEventLink = (ev: Event) => {
      const detail = (ev as CustomEvent<{ id?: string | null }>).detail
      if (!detail?.id) {
        setOpenId(null)
        return
      }
      const event = findEvent(detail.id)
      if (!event) {
        setOpenId(null)
        writeEventToUrl(null)
        return
      }
      setOpenId(event.id)
      syncYear(event)
    }
    const onPop = () => {
      const event = findEvent(readEventFromUrl())
      if (event) {
        setOpenId(event.id)
        syncYear(event)
      } else {
        setOpenId(null)
      }
    }
    window.addEventListener(EVENT_LINK_EVENT, onEventLink)
    window.addEventListener('popstate', onPop)
    return () => {
      window.removeEventListener(EVENT_LINK_EVENT, onEventLink)
      window.removeEventListener('popstate', onPop)
    }
  }, [findEvent, syncYear])

  const open = useCallback(
    (id: string) => {
      const event = findEvent(id)
      if (event) {
        setOpenId(event.id)
        writeEventToUrl(event.id)
      }
    },
    [findEvent],
  )

  const closeEvent = useCallback(() => {
    setOpenId(null)
    writeEventToUrl(null)
  }, [])

  return { openId, openEventById, open, closeEvent }
}
