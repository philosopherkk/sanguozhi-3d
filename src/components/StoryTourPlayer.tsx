import { useEffect, useRef, useState } from 'react'
import {
  STORY_TOURS,
  findTourById,
  type StoryTour,
  type TourStop,
} from '../lib/storyTours'
import { OPEN_STORY_TOURS_EVENT } from '../lib/uiEvents'
import { announceEvent, writeEventToUrl } from '../lib/eventLink'
import { useTimelineYear, useYearPush } from '../lib/timelineBridge'
import { writeTimelineToUrl } from '../lib/timelineUrl'
import {
  countryLabelForTopic,
  eraSlotsForTopic,
  useTopic,
} from '../state/TopicContext'
import { setPendingYear } from '../state/pendingYear'
import { yearLabel } from '../lib/readingPrefs'

/**
 * 精選跨國專題導覽：五條策展曲線、每條五站，一頁讀完一段跨國脈絡。
 *
 * 兩個介面：
 * - 選擇視窗（.story-tours-modal）：底欄「導覽」開啟，列全部曲線；
 * - 導覽列（.story-tour-bar）：停靠底欄之上，逐站帶地圖飛往對應的
 *   國家、時代與年份。
 *
 * 換站寫法與全站搜尋的 goItem 一致（setPendingYear→setEraForTopic→
 * setTopic→writeTimelineToUrl→pushYear），但導覽不自動展開史料詳情：
 * 到站時清除 ?ev=，詳情留給讀者按「展開史料詳情」自行開啟。
 */

/** 較高層視窗：它們開著時，Esc 不得關導覽（讓 Esc 先還給它們）。 */
const HIGHER_MODAL_SELECTORS = [
  '.event-detail',
  '[data-top-modal="dossier"]',
  '.gsearch',
  '.sameyear',
  '.portrait-gallery',
  '.daily-quiz',
].join(',')

export function StoryTourPlayer() {
  const { topic, activeEra, setEraForTopic, setTopic } = useTopic()
  const currentYear = useTimelineYear()
  const pushYear = useYearPush()

  const [pickerOpen, setPickerOpen] = useState(false)
  const [tourId, setTourId] = useState<string | null>(null)
  const [stopIndex, setStopIndex] = useState(0)
  const [status, setStatus] = useState<string | null>(null)
  const statusTimer = useRef<number | undefined>(undefined)
  const panelRef = useRef<HTMLElement | null>(null)

  const tour = tourId ? findTourById(tourId) : undefined
  const stop: TourStop | undefined = tour?.stops[stopIndex]

  const say = (message: string) => {
    setStatus(message)
    window.clearTimeout(statusTimer.current)
    statusTimer.current = window.setTimeout(() => setStatus(null), 6000)
  }

  useEffect(
    () => () => window.clearTimeout(statusTimer.current),
    [],
  )

  // 底欄「導覽」按鈕開啟選擇視窗
  useEffect(() => {
    const onOpen = () => setPickerOpen(true)
    window.addEventListener(OPEN_STORY_TOURS_EVENT, onOpen)
    return () => window.removeEventListener(OPEN_STORY_TOURS_EVENT, onOpen)
  }, [])

  // 開啟時把焦點放進面板（無障礙）
  useEffect(() => {
    if (!pickerOpen) return
    const timer = window.setTimeout(() => panelRef.current?.focus(), 30)
    return () => window.clearTimeout(timer)
  }, [pickerOpen])

  /** 飛到某站：與 goItem 同序，但一律清除 ?ev=（不自動展開詳情）。 */
  const goStop = (next: TourStop): boolean => {
    const slot = eraSlotsForTopic(next.topic).find((s) => s.id === next.era)
    if (!slot) {
      say(`時代「${next.era}」已不存在，無法跳轉。`)
      return false
    }
    const sameEra = topic === next.topic && activeEra === next.era
    setPendingYear(next.year)
    setEraForTopic(next.topic, next.era)
    setTopic(next.topic)
    writeTimelineToUrl({ year: next.year, month: null })
    // 導覽不自動開詳情卡：同時代通知關卡並清參數，跨時代則於掛載前清除 ?ev=。
    if (sameEra) announceEvent(null)
    else writeEventToUrl(null)
    pushYear(next.year, slot, sameEra, say)
    if (sameEra && currentYear === next.year) {
      say(`已在 ${slot.label} ${yearLabel(next.year)}。`)
    }
    return true
  }

  const startTour = (next: StoryTour) => {
    setPickerOpen(false)
    setTourId(next.id)
    setStopIndex(0)
    if (next.stops.length > 0) goStop(next.stops[0])
  }

  const endTour = () => {
    setTourId(null)
    setStopIndex(0)
    setStatus(null)
  }

  const step = (delta: number) => {
    if (!tour) return
    const nextIndex = stopIndex + delta
    if (nextIndex < 0) return
    if (nextIndex >= tour.stops.length) {
      endTour()
      return
    }
    setStopIndex(nextIndex)
    goStop(tour.stops[nextIndex])
  }

  /** 讀者主動展開該站史料詳情：同時代直接通知，跨時代寫入 ?ev= 由新時代開啟。 */
  const expandDetail = () => {
    if (!stop) return
    const sameEra = topic === stop.topic && activeEra === stop.era
    if (sameEra) announceEvent(stop.eventId)
    else writeEventToUrl(stop.eventId)
  }

  // Esc：較高層視窗開著時不介入；否則先關選擇視窗，再結束導覽
  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key !== 'Escape') return
      if (document.querySelector(HIGHER_MODAL_SELECTORS)) return
      if (pickerOpen) {
        ev.stopPropagation()
        setPickerOpen(false)
        return
      }
      if (tourId) {
        ev.stopPropagation()
        endTour()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  return (
    <>
      {pickerOpen ? (
        <div
          className="story-tours-modal"
          role="dialog"
          aria-modal="true"
          aria-label="精選跨國專題導覽"
        >
          <button
            type="button"
            className="story-tours-modal__backdrop"
            aria-label="關閉導覽選擇"
            onClick={() => setPickerOpen(false)}
          />
          <section
            className="story-tours-modal__panel"
            ref={panelRef}
            tabIndex={-1}
          >
            <header className="story-tours-modal__head">
              <h2>精選跨國專題導覽</h2>
              <button
                type="button"
                className="story-tours-modal__close"
                onClick={() => setPickerOpen(false)}
              >
                關閉
              </button>
            </header>
            <p className="story-tours-modal__hint">
              五條策展曲線，每站自動帶你飛到對應的國家、時代與年份；史料詳情按「展開史料詳情」自行開啟。
            </p>
            <ul className="story-tours-modal__list">
              {STORY_TOURS.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    className="story-tour-card"
                    onClick={() => startTour(item)}
                  >
                    <span className="story-tour-card__tag">{item.themeTag}</span>
                    <span className="story-tour-card__title">{item.title}</span>
                    <span className="story-tour-card__subtitle">
                      {item.subtitle}
                    </span>
                    <span className="story-tour-card__meta">
                      {item.durationLabel}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        </div>
      ) : null}

      {tour && stop ? (
        <aside
          className="story-tour-bar"
          role="region"
          aria-label={`精選導覽：${tour.title}`}
        >
          <header className="story-tour-bar__head">
            <span className="story-tour-bar__tour-title">{tour.title}</span>
            <span className="story-tour-bar__step">
              第 {stopIndex + 1} / {tour.stops.length} 站
            </span>
            <span className="story-tour-bar__spacer" />
            <button
              type="button"
              className="story-tour-bar__swap"
              onClick={() => setPickerOpen(true)}
            >
              換主題
            </button>
            <button
              type="button"
              className="story-tour-bar__end"
              onClick={endTour}
            >
              結束
            </button>
          </header>
          <div className="story-tour-bar__meta">
            <span className="story-tour-bar__place">
              {countryLabelForTopic(stop.topic)}・
              {eraSlotsForTopic(stop.topic).find((s) => s.id === stop.era)
                ?.label ?? stop.era}
            </span>
            <span className="story-tour-bar__year">{yearLabel(stop.year)}</span>
            <span className="story-tour-bar__tag">{tour.themeTag}</span>
          </div>
          <h3 className="story-tour-bar__headline">{stop.headline}</h3>
          <p className="story-tour-bar__narration">{stop.narration}</p>
          {status ? (
            <p className="story-tour-bar__status" role="status">
              {status}
            </p>
          ) : null}
          <div
            className="story-tour-bar__dots"
            role="group"
            aria-label="選擇站點"
          >
            {tour.stops.map((item, i) => (
              <button
                key={i}
                type="button"
                className={
                  i === stopIndex
                    ? 'story-tour-bar__dot is-active'
                    : 'story-tour-bar__dot'
                }
                aria-label={`第 ${i + 1} 站：${item.headline}`}
                aria-current={i === stopIndex ? 'step' : undefined}
                onClick={() => {
                  setStopIndex(i)
                  goStop(item)
                }}
              />
            ))}
          </div>
          <footer className="story-tour-bar__foot">
            <button
              type="button"
              className="story-tour-bar__detail"
              onClick={expandDetail}
            >
              展開史料詳情
            </button>
            <span className="story-tour-bar__spacer" />
            <button
              type="button"
              className="story-tour-bar__prev"
              disabled={stopIndex === 0}
              onClick={() => step(-1)}
            >
              上一站
            </button>
            <button
              type="button"
              className="story-tour-bar__next"
              onClick={() => step(1)}
            >
              {stopIndex === tour.stops.length - 1 ? '完成導覽' : '下一站'}
            </button>
          </footer>
        </aside>
      ) : null}
    </>
  )
}
