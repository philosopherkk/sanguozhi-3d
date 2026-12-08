import { useEffect, useMemo, useRef, useState } from 'react'
import {
  loadSearchIndex,
  searchIndex,
  MAX_RESULTS,
  type SearchFilter,
  type SearchIndex,
  type SearchItem,
} from '../lib/globalSearch'
import { OPEN_GLOBAL_SEARCH_EVENT, openPersonDossier } from '../lib/uiEvents'
import { announceEvent, writeEventToUrl } from '../lib/eventLink'
import { useTimelineYear, useYearPush } from '../lib/timelineBridge'
import { writeTimelineToUrl } from '../lib/timelineUrl'
import {
  countryLabelForTopic,
  eraSlotsForTopic,
  topicForEra,
  useTopic,
} from '../state/TopicContext'
import { setPendingYear } from '../state/pendingYear'
import { yearLabel } from '../lib/readingPrefs'

/**
 * 全站搜尋視窗（⌘K／Ctrl+K／「/」或底欄「全站搜尋」開啟）。
 *
 * 資料來自建置時產出的 search-index.json（src/lib/globalSearch.ts），
 * 收錄各時代的事件、人物與成語。選定結果後跳到對應的國家、時代與年份，
 * 寫法與底欄書籤（BottomBar 的 goBookmark）一致。
 */

const FILTERS: { id: SearchFilter; label: string }[] = [
  { id: 'all', label: '全部' },
  { id: 'ev', label: '大事' },
  { id: 'pe', label: '人物' },
  { id: 'cy', label: '成語' },
  { id: 'critical', label: '關鍵事變' },
]

const KIND_LABELS: Record<SearchItem['k'], string> = {
  ev: '大事',
  pe: '人物',
  cy: '成語',
}

export function GlobalSearchModal() {
  const { topic, activeEra, setEraForTopic, setTopic } = useTopic()
  const pushYear = useYearPush()
  const currentYear = useTimelineYear()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<SearchFilter>('all')
  const [index, setIndex] = useState<SearchIndex | null>(null)
  const [loadFailed, setLoadFailed] = useState(false)
  const [status, setStatus] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement | null>(null)
  const listRef = useRef<HTMLUListElement | null>(null)
  const statusTimer = useRef<number | undefined>(undefined)

  // 游標與「查詢＋篩選」綁定：鍵一變，游標自動回到第一條，
  // 不在 effect 裡 setState（避免連鎖渲染）。
  const [cursorState, setCursorState] = useState<{
    key: string
    cursor: number
  }>({ key: '', cursor: -1 })

  const say = (message: string) => {
    setStatus(message)
    window.clearTimeout(statusTimer.current)
    statusTimer.current = window.setTimeout(() => setStatus(null), 6000)
  }

  useEffect(
    () => () => window.clearTimeout(statusTimer.current),
    [],
  )

  // 開啟時載入索引（只載一次，失敗會顯示提示並允許重試）
  useEffect(() => {
    if (!open || index !== null || loadFailed) return
    let alive = true
    loadSearchIndex().then((loaded) => {
      if (!alive) return
      if (loaded) setIndex(loaded)
      else setLoadFailed(true)
    })
    return () => {
      alive = false
    }
  }, [open, index, loadFailed])

  // 開啟事件（底欄按鈕與快捷鍵共用）
  useEffect(() => {
    const onOpen = () => {
      setLoadFailed(false)
      setOpen(true)
    }
    window.addEventListener(OPEN_GLOBAL_SEARCH_EVENT, onOpen)
    return () => window.removeEventListener(OPEN_GLOBAL_SEARCH_EVENT, onOpen)
  }, [])

  const results = useMemo(
    () => (index ? searchIndex(index, query, filter) : []),
    [index, query, filter],
  )

  const resultsKey = `${query}\u0000${filter}`
  const cursor =
    cursorState.key === resultsKey
      ? cursorState.cursor
      : results.length > 0
        ? 0
        : -1
  const moveCursor = (next: number) =>
    setCursorState({ key: resultsKey, cursor: next })

  // 游標變動時捲到可見處
  useEffect(() => {
    if (cursor < 0) return
    const el = listRef.current?.querySelector<HTMLElement>(
      `[data-gsearch-idx="${cursor}"]`,
    )
    el?.scrollIntoView({ block: 'nearest' })
  }, [cursor])

  // 開啟時把焦點放到輸入框
  useEffect(() => {
    if (!open) return
    const timer = window.setTimeout(() => {
      inputRef.current?.focus()
    }, 30)
    return () => window.clearTimeout(timer)
  }, [open])

  const goItem = (item: SearchItem) => {
    // 人物條目不跳轉時代：改開人物檔案抽屜（抽屜自帶跨時代事件與關聯人物）。
    if (item.k === 'pe') {
      setOpen(false)
      openPersonDossier(item.n)
      return
    }
    // 索引內容由建置腳本保證有效，但仍實測槽位是否存在，
    // 避免手改過的索引令跳轉崩潰。
    const itemTopic = topicForEra(item.e)
    if (!itemTopic || itemTopic !== item.t) {
      say(`「${item.n}」不屬於任何已知時代，無法跳轉。`)
      return
    }
    const slot = eraSlotsForTopic(itemTopic).find((s) => s.id === item.e)
    if (!slot) {
      say(`時代「${item.e}」已不存在，無法跳轉。`)
      return
    }
    const sameEra = topic === itemTopic && activeEra === item.e
    // 事件條目帶 id 時一併開啟詳情卡：同一時代直接通知已掛載的
    // 時間軸；跨時代則把 id 寫入 ?ev=，新時代的時間軸掛載時
    // 自行讀取並開啟。人物、成語與溢出事件沒有 id，維持原有行為。
    const eventId = item.k === 'ev' && item.id ? item.id : null
    setOpen(false)
    setPendingYear(item.y)
    setEraForTopic(itemTopic, item.e)
    setTopic(itemTopic)
    writeTimelineToUrl({ year: item.y, month: null })
    if (sameEra) {
      announceEvent(eventId)
    } else {
      writeEventToUrl(eventId)
    }
    pushYear(item.y, slot, sameEra, say)
    // 詳情卡已開啟時不再顯示「已在…」提示，詳情卡本身就是回應。
    if (sameEra && currentYear === item.y && !eventId) {
      say(`已在 ${slot.label} ${yearLabel(item.y)}。`)
    }
  }

  // 鍵盤：開啟快捷鍵（⌘K／Ctrl+K／「/」）與視窗內操作（Esc、上下鍵、Enter）
  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      if (open) {
        if (ev.key === 'Escape') {
          ev.stopPropagation()
          setOpen(false)
        } else if (ev.key === 'ArrowDown') {
          ev.preventDefault()
          if (results.length > 0) moveCursor((cursor + 1) % results.length)
          else moveCursor(-1)
        } else if (ev.key === 'ArrowUp') {
          ev.preventDefault()
          if (results.length > 0)
            moveCursor((cursor - 1 + results.length) % results.length)
          else moveCursor(-1)
        } else if (ev.key === 'Enter') {
          // 焦點在結果按鈕上時交給按鈕自己的 click，避免跳轉兩次
          const active = document.activeElement
          if (
            active instanceof HTMLButtonElement &&
            active.hasAttribute('data-gsearch-idx')
          ) {
            return
          }
          ev.preventDefault()
          const item = results[cursor]
          if (item) goItem(item)
        }
        return
      }
      if (ev.key === 'k' || ev.key === 'K') {
        if (ev.metaKey || ev.ctrlKey) {
          ev.preventDefault()
          setLoadFailed(false)
          setOpen(true)
        }
        return
      }
      if (ev.key !== '/' || ev.metaKey || ev.ctrlKey || ev.altKey) return
      const target = ev.target as HTMLElement | null
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return
      }
      ev.preventDefault()
      setLoadFailed(false)
      setOpen(true)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const trimmed = query.trim()
  const hint = !trimmed
    ? '輸入關鍵字或年份（例如：赤壁、208、前221）；↑↓ 選擇，Enter 跳轉。'
    : loadFailed
      ? '搜尋索引載入失敗，請重新整理頁面再試。'
      : index === null
        ? '索引載入中…'
        : results.length === 0
          ? `找不到符合「${trimmed}」的結果。`
          : `找到 ${results.length} 個結果${
              results.length >= MAX_RESULTS ? '，只列前 40 個' : ''
            }。`

  if (!open && !status) return null

  return (
    <>
      {open ? (
        <div
          className="gsearch"
          role="dialog"
          aria-modal="true"
          aria-label="全站搜尋"
        >
          <button
            type="button"
            className="gsearch__backdrop"
            aria-label="關閉全站搜尋"
            onClick={() => setOpen(false)}
          />
          <section className="gsearch__panel">
            <header className="gsearch__head">
              <h2>全站搜尋</h2>
              <button
                type="button"
                className="gsearch__close"
                onClick={() => setOpen(false)}
              >
                關閉
              </button>
            </header>
            <div className="gsearch__search-row">
              <input
                ref={inputRef}
                type="search"
                className="gsearch__input"
                value={query}
                placeholder="搜尋大事、人物、成語，例如：赤壁、織田信長、一石二鳥…"
                aria-label="搜尋全站的大事、人物與成語"
                onChange={(ev) => setQuery(ev.target.value)}
              />
              {query ? (
                <button
                  type="button"
                  className="gsearch__clear"
                  onClick={() => setQuery('')}
                >
                  清除
                </button>
              ) : null}
            </div>
            <div className="gsearch__filters" role="group" aria-label="篩選結果類型">
              {FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  className={
                    filter === f.id ? 'gsearch__filter is-active' : 'gsearch__filter'
                  }
                  aria-pressed={filter === f.id}
                  onClick={() => setFilter(f.id)}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <p className="gsearch__hint" role="status" aria-live="polite">
              {hint}
            </p>
            <ul className="gsearch__list" ref={listRef}>
              {results.map((item, i) => (
                <li key={`${item.k}|${item.t}|${item.e}|${item.y}|${item.n}|${i}`}>
                  <button
                    type="button"
                    data-gsearch-idx={i}
                    className={
                      i === cursor ? 'gsearch__row is-current' : 'gsearch__row'
                    }
                    aria-current={i === cursor ? 'true' : undefined}
                    onClick={() => goItem(item)}
                  >
                    <span className="gsearch__row-head">
                      <span className="gsearch__kind">{KIND_LABELS[item.k]}</span>
                      <span className="gsearch__title">{item.n}</span>
                      {item.c === 1 ? (
                        <span className="gsearch__critical">關鍵</span>
                      ) : null}
                      <span className="gsearch__where">{contextLabel(item)}</span>
                      <span className="gsearch__year">{yearLabel(item.y)}</span>
                    </span>
                    {item.s ? (
                      <span className="gsearch__snippet">{item.s}</span>
                    ) : null}
                    {item.f ? (
                      <span className="gsearch__meta">{item.f}</span>
                    ) : null}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        </div>
      ) : null}
      {status ? (
        <p className="gsearch__toast" role="status" aria-live="polite">
          {status}
        </p>
      ) : null}
    </>
  )
}

/** 結果所屬的國家與時代（索引內容已驗證時才顯示）。 */
function contextLabel(item: SearchItem): string {
  const itemTopic = topicForEra(item.e)
  if (!itemTopic) return item.t
  const slot = eraSlotsForTopic(itemTopic).find((s) => s.id === item.e)
  const country = countryLabelForTopic(itemTopic)
  return slot ? `${country}·${slot.label}` : country
}
