import { useEffect, useMemo, useRef, useState } from 'react'
import {
  findSameYearEvents,
  type SameYearItem,
  type SameYearWindow,
} from '../lib/sameYearAsia'
import { loadSearchIndex, type SearchIndex } from '../lib/globalSearch'
import { OPEN_SAME_YEAR_ASIA_EVENT } from '../lib/uiEvents'
import { announceEvent, writeEventToUrl } from '../lib/eventLink'
import {
  useEraRange,
  useTimelineYear,
  useYearPush,
} from '../lib/timelineBridge'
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
 * 「同年亞洲」對照視窗（快捷鍵 T 或底欄「同年」開啟）。
 *
 * 以目前年份為中心，列出其他五國在視窗之內的事件，幫助讀者在同一
 * 時間點上對照各國局勢。資料與全站搜尋共用 search-index.json 的
 * 同一份快取（零額外下載）；選定條目後跳到對應的國家、時代與年份，
 * 寫法與 GlobalSearchModal 一致。
 */

const WINDOWS: { value: SameYearWindow; label: string }[] = [
  { value: 0, label: '當年' },
  { value: 5, label: '±5 年' },
  { value: 15, label: '±15 年' },
]

/** 差距徽章文案：同年、後 N 年（+）或早 N 年（−）。 */
function deltaLabel(delta: number): string {
  if (delta === 0) return '同年'
  return delta > 0 ? `+${delta}年` : `−${Math.abs(delta)}年`
}

/** 條目所屬時代的標籤（索引內容已驗證時才顯示全稱）。 */
function eraLabelOf(item: SameYearItem): string {
  const itemTopic = topicForEra(item.e)
  if (!itemTopic) return item.e
  return (
    eraSlotsForTopic(itemTopic).find((s) => s.id === item.e)?.label ?? item.e
  )
}

export function SameYearAsiaModal() {
  const { topic, activeEra, setEraForTopic, setTopic } = useTopic()
  const pushYear = useYearPush()
  // 目前年份以滑桿現值優先（首次載入時即使 URL 沒有 ?y= 也能立即取得），
  // 退而讀 URL 的年份；兩者都讀不到時先顯示提示。
  const eraRange = useEraRange()
  const urlYear = useTimelineYear()
  const activeYear = eraRange?.value ?? urlYear
  const [open, setOpen] = useState(false)
  const [windowYears, setWindowYears] = useState<SameYearWindow>(5)
  const [index, setIndex] = useState<SearchIndex | null>(null)
  const [loadFailed, setLoadFailed] = useState(false)
  const [status, setStatus] = useState<string | null>(null)
  const statusTimer = useRef<number | undefined>(undefined)
  const panelRef = useRef<HTMLElement | null>(null)

  const currentCountryLabel = countryLabelForTopic(topic)

  const say = (message: string) => {
    setStatus(message)
    window.clearTimeout(statusTimer.current)
    statusTimer.current = window.setTimeout(() => setStatus(null), 6000)
  }

  useEffect(
    () => () => window.clearTimeout(statusTimer.current),
    [],
  )

  // 開啟時載入索引（與全站搜尋共用快取；失敗會顯示提示並允許重試）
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

  // 開啟事件（底欄按鈕與快捷鍵共用）：先重設失敗旗標，重試先有效
  useEffect(() => {
    const onOpen = () => {
      setLoadFailed(false)
      setOpen(true)
    }
    window.addEventListener(OPEN_SAME_YEAR_ASIA_EVENT, onOpen)
    return () =>
      window.removeEventListener(OPEN_SAME_YEAR_ASIA_EVENT, onOpen)
  }, [])

  // 開啟時把焦點放進面板，讓 Esc 與讀屏軟體都能跟隨
  useEffect(() => {
    if (!open) return
    const timer = window.setTimeout(() => {
      panelRef.current?.focus()
    }, 30)
    return () => window.clearTimeout(timer)
  }, [open])

  const result = useMemo(
    () =>
      index !== null && activeYear !== null
        ? findSameYearEvents(index, topic, activeYear, windowYears)
        : null,
    [index, topic, activeYear, windowYears],
  )

  const goItem = (item: SameYearItem) => {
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
    // 自行讀取並開啟。溢出事件沒有 id，維持原有行為。
    const eventId = item.k === 'ev' && item.id ? item.id : null
    setOpen(false)
    setPendingYear(item.y)
    setEraForTopic(itemTopic, item.e)
    setTopic(itemTopic)
    writeTimelineToUrl({ year: item.y, month: null })
    if (sameEra) {
      if (eventId) announceEvent(eventId)
    } else if (eventId) {
      writeEventToUrl(eventId)
    }
    pushYear(item.y, slot, sameEra, say)
    // 詳情卡已開啟時不再顯示「已在…」提示，詳情卡本身就是回應。
    if (sameEra && urlYear === item.y && !eventId) {
      say(`已在 ${slot.label} ${yearLabel(item.y)}。`)
    }
  }

  // 鍵盤：開啟快捷鍵（T）與視窗內操作（Esc 關閉）
  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      if (open) {
        if (ev.key === 'Escape') {
          ev.stopPropagation()
          setOpen(false)
        }
        return
      }
      if (ev.key !== 't' && ev.key !== 'T') return
      if (ev.metaKey || ev.ctrlKey || ev.altKey) return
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
  }, [open])

  const windowLabel = windowYears === 0 ? '當年' : `±${windowYears} 年`
  const summary =
    loadFailed
      ? '搜尋索引載入失敗，請重新整理頁面再試。'
      : index === null
        ? '索引載入中…'
        : activeYear === null
          ? '時間軸尚未載入，讀不到目前年份；請先選一個年份，再開啟本對照。'
          : result
            ? `${windowLabel}共 ${result.totalCount} 條，其中同年 ${result.exactCount} 條，涉及 ${result.groups.length} 個國家（每國至多列 4 條）。`
            : ''

  // 空結果的引導文案與快速按鈕
  const emptyState = (() => {
    if (!result || result.groups.length > 0) return null
    if (windowYears === 0) {
      return (
        <div className="sameyear__empty">
          <p>其他國家在 {yearLabel(activeYear ?? 0)} 同年沒有事件。</p>
          <p>可以放大年份視窗再試：</p>
          <div className="sameyear__empty-buttons">
            <button
              type="button"
              className="sameyear__window"
              onClick={() => setWindowYears(5)}
            >
              ±5 年
            </button>
            <button
              type="button"
              className="sameyear__window"
              onClick={() => setWindowYears(15)}
            >
              ±15 年
            </button>
          </div>
        </div>
      )
    }
    if (windowYears === 5) {
      return (
        <div className="sameyear__empty">
          <p>其他五國在 {windowLabel}視窗之內也都沒有事件。</p>
          <div className="sameyear__empty-buttons">
            <button
              type="button"
              className="sameyear__window"
              onClick={() => setWindowYears(15)}
            >
              放大到 ±15 年
            </button>
          </div>
        </div>
      )
    }
    return (
      <div className="sameyear__empty">
        <p>
          其他五國在 {yearLabel(activeYear ?? 0)}
          前後 15 年都沒有文獻記錄的事件（早期史料稀少，多數時代僅中國有逐年條目）。
        </p>
      </div>
    )
  })()

  if (!open && !status) return null

  return (
    <>
      {open ? (
        <div
          className="sameyear"
          role="dialog"
          aria-modal="true"
          aria-label="同年亞洲對照"
        >
          <button
            type="button"
            className="sameyear__backdrop"
            aria-label="關閉同年亞洲對照"
            onClick={() => setOpen(false)}
          />
          <section
            className="sameyear__panel"
            ref={panelRef}
            tabIndex={-1}
          >
            <header className="sameyear__head">
              <div className="sameyear__head-text">
                <h2>
                  同年亞洲 ·{' '}
                  {activeYear !== null ? yearLabel(activeYear) : '未選年份'}
                </h2>
                <p className="sameyear__sub">
                  {currentCountryLabel}與他國同年史事對照（快捷鍵 T）
                </p>
              </div>
              <button
                type="button"
                className="sameyear__close"
                onClick={() => setOpen(false)}
              >
                關閉
              </button>
            </header>
            <div
              className="sameyear__windows"
              role="group"
              aria-label="年份視窗"
            >
              {WINDOWS.map((w) => (
                <button
                  key={w.value}
                  type="button"
                  className={
                    windowYears === w.value
                      ? 'sameyear__window is-active'
                      : 'sameyear__window'
                  }
                  aria-pressed={windowYears === w.value}
                  onClick={() => setWindowYears(w.value)}
                >
                  {w.label}
                </button>
              ))}
            </div>
            <p className="sameyear__summary" role="status" aria-live="polite">
              {summary}
            </p>
            <div className="sameyear__body">
              {emptyState}
              {result?.groups.map((group) => (
                <section className="sameyear__group" key={group.topic}>
                  <h3 className="sameyear__group-head">
                    {group.label}
                    <span className="sameyear__group-count">
                      {group.items.length} 條
                    </span>
                  </h3>
                  <ul className="sameyear__list">
                    {group.items.map((item, i) => (
                      <li key={`${item.e}|${item.y}|${item.n}|${i}`}>
                        <button
                          type="button"
                          className="sameyear__row"
                          onClick={() => goItem(item)}
                        >
                          <span className="sameyear__row-head">
                            <span className="sameyear__era">
                              {eraLabelOf(item)}
                            </span>
                            <span className="sameyear__year">
                              {yearLabel(item.y)}
                            </span>
                            <span
                              className={
                                item.delta === 0
                                  ? 'sameyear__delta sameyear__delta--same'
                                  : 'sameyear__delta'
                              }
                            >
                              {deltaLabel(item.delta)}
                            </span>
                            {item.c === 1 ? (
                              <span className="sameyear__critical">關鍵</span>
                            ) : null}
                            <span className="sameyear__title">{item.n}</span>
                          </span>
                          {item.s ? (
                            <span className="sameyear__snippet">
                              {item.s}
                            </span>
                          ) : null}
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          </section>
        </div>
      ) : null}
      {status ? (
        <p className="sameyear__toast" role="status" aria-live="polite">
          {status}
        </p>
      ) : null}
    </>
  )
}