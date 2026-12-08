import { useEffect, useMemo, useRef, useState } from 'react'
import {
  DOCUMENTARY_SPEEDS,
  buildEraChapters,
  dwellMsForChapter,
  findInitialChapterIndex,
  findNextChapterAfter,
  type DocumentaryChapter,
  type DocumentaryMode,
  type DocumentarySpeed,
} from '../lib/documentaryPlayer'
import {
  loadSearchIndex,
  type SearchIndex,
  type SearchItem,
} from '../lib/globalSearch'
import { OPEN_DOCUMENTARY_EVENT } from '../lib/uiEvents'
import { useEraRange, writeEraYear } from '../lib/timelineBridge'
import { announceEvent } from '../lib/eventLink'
import { yearLabel } from '../lib/readingPrefs'
import {
  countryLabelForTopic,
  eraSlotsForTopic,
  useTopic,
} from '../state/TopicContext'

/**
 * 智慧紀錄片播放：把 search-index.json 的事件壓成「每一年一站」，
 * 沿目前時代的時間軸自動播放。兩種模式——
 * - 大事巡覽：逐站停留，關鍵事變停最久；
 * - 逐年：一年一年快進，空白年快速通過，事件年停留。
 * 由底欄「紀錄片」按鈕或快捷鍵 P 開啟；閱讀視窗開著時自動暫停。
 */

/** 優先於紀錄片的彈層：任何一個開著時，不開啟、不關閉、不推進播放。 */
const BLOCKING_SELECTORS = [
  '.gsearch',
  '.sameyear',
  '.portrait-gallery',
  '[data-top-modal="dossier"]',
  '.event-detail',
  '.story-tours-modal',
  '.atlas-export',
  '.daily-quiz',
]

function blockingModalOpen(): boolean {
  return BLOCKING_SELECTORS.some(
    (sel) => document.querySelector(sel) != null,
  )
}

function isTextField(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null
  if (!el || !el.tagName) return false
  return (
    el.tagName === 'INPUT' ||
    el.tagName === 'TEXTAREA' ||
    el.tagName === 'SELECT' ||
    el.isContentEditable === true
  )
}

/** 空白站（逐年模式的快進站）：供停留時長計算用。 */
function emptyChapter(year: number): DocumentaryChapter {
  return { year, events: [], hasCritical: false }
}

export function DocumentaryPlayer() {
  const { topic, activeEra } = useTopic()
  const range = useEraRange()
  // 定位效果只在開啟與換時代時重跑，不能依賴每年變化的 range，
  // 否則播放中每寫一次年份就會把播放位置重置回起點。
  const rangeRef = useRef(range)
  rangeRef.current = range

  const [open, setOpen] = useState(false)
  const [index, setIndex] = useState<SearchIndex | null>(null)
  const [loadFailed, setLoadFailed] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)
  const [mode, setMode] = useState<DocumentaryMode>('events')
  const [onlyCritical, setOnlyCritical] = useState(false)
  const [speed, setSpeed] = useState<DocumentarySpeed>(1)
  const [playing, setPlaying] = useState(false)
  const [hasStarted, setHasStarted] = useState(false)
  const [chapterIdx, setChapterIdx] = useState(0)
  const [cursorYear, setCursorYear] = useState<number | null>(null)

  const chapters = useMemo(
    () =>
      index ? buildEraChapters(index, topic, activeEra, onlyCritical) : [],
    [index, topic, activeEra, onlyCritical],
  )

  /** 本時代的關鍵事變數（決定「僅關鍵」切換要不要出現）。 */
  const criticalCount = useMemo(
    () =>
      index
        ? index.items.filter(
            (item) =>
              item.k === 'ev' &&
              item.t === topic &&
              item.e === activeEra &&
              item.c === 1,
          ).length
        : 0,
    [index, topic, activeEra],
  )

  // 開啟時載入索引（共用快取；失敗時清快取，重開或按重試都會再載入）。
  useEffect(() => {
    if (!open) return
    setLoadFailed(false)
    let cancelled = false
    loadSearchIndex().then((idx) => {
      if (cancelled) return
      if (idx) setIndex(idx)
      else setLoadFailed(true)
    })
    return () => {
      cancelled = true
    }
  }, [open, reloadKey])

  // 開啟、換國家／時代、換索引或換篩選時：暫停並把播放位置對到
  // 目前年份的第一站。range 經 ref 讀取，不進依賴（見上方註解）。
  useEffect(() => {
    if (!open) return
    const start = rangeRef.current?.value ?? null
    const idx = findInitialChapterIndex(chapters, start)
    setChapterIdx(idx)
    setCursorYear(chapters[idx]?.year ?? start)
    setPlaying(false)
  }, [open, chapters])

  // 逐年模式：拖曳滑桿或外部寫年份時，游標跟著走。
  useEffect(() => {
    if (!open || mode !== 'yearly' || range == null) return
    setCursorYear(range.value)
  }, [open, mode, range])

  // 底欄「紀錄片」按鈕。
  useEffect(() => {
    const onOpen = () => {
      setOpen(true)
      setPlaying(false)
    }
    window.addEventListener(OPEN_DOCUMENTARY_EVENT, onOpen)
    return () => window.removeEventListener(OPEN_DOCUMENTARY_EVENT, onOpen)
  }, [])

  // 快捷鍵：P 開啟（未開、不在輸入框、無修飾鍵、無更高彈層）；
  // Esc 關閉（開啟中且無更高彈層）。
  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      if (ev.metaKey || ev.ctrlKey || ev.altKey) return
      if (isTextField(ev.target)) return
      if (ev.key === 'p' || ev.key === 'P') {
        if (open || blockingModalOpen()) return
        ev.preventDefault()
        setOpen(true)
        setPlaying(false)
      } else if (ev.key === 'Escape') {
        if (!open || blockingModalOpen()) return
        setOpen(false)
        setPlaying(false)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  const displayYear =
    mode === 'events'
      ? (chapters[chapterIdx]?.year ?? null)
      : (cursorYear ?? range?.value ?? null)

  const currentChapter =
    mode === 'events'
      ? (chapters[chapterIdx] ?? null)
      : (chapters.find((c) => c.year === cursorYear) ?? null)

  // 播放引擎：每一站排一個計時器；到點時若閱讀視窗開著先暫停，
  // 否則推進到下一站並把年份寫進目前的滑桿。
  useEffect(() => {
    if (!open || !playing) return
    if (mode === 'events') {
      const chapter = chapters[chapterIdx]
      if (!chapter) {
        setPlaying(false)
        return
      }
      const dwell = dwellMsForChapter(chapter, mode, speed)
      const id = window.setTimeout(() => {
        if (blockingModalOpen()) {
          setPlaying(false)
          return
        }
        const next = chapterIdx + 1
        if (next >= chapters.length) {
          setPlaying(false)
          return
        }
        setChapterIdx(next)
        setCursorYear(chapters[next].year)
        writeEraYear(chapters[next].year)
      }, dwell)
      return () => window.clearTimeout(id)
    }
    // 逐年：一次一年；空白年用最短停留快進，事件年依停留時長慢走。
    const from =
      cursorYear ?? rangeRef.current?.value ?? chapters[0]?.year ?? null
    if (from == null) {
      setPlaying(false)
      return
    }
    const chapterHere =
      chapters.find((c) => c.year === from) ?? emptyChapter(from)
    const dwell = dwellMsForChapter(chapterHere, mode, speed)
    const id = window.setTimeout(() => {
      if (blockingModalOpen()) {
        setPlaying(false)
        return
      }
      const next = from + 1
      const r = rangeRef.current
      if (r && next > r.max) {
        setPlaying(false)
        return
      }
      setCursorYear(next)
      writeEraYear(next)
    }, dwell)
    return () => window.clearTimeout(id)
  }, [open, playing, mode, speed, chapterIdx, cursorYear, chapters])

  const eraLabel = useMemo(() => {
    const slot = eraSlotsForTopic(topic).find((s) => s.id === activeEra)
    return slot?.label ?? activeEra
  }, [topic, activeEra])

  const jumpToChapter = (idx: number) => {
    const chapter = chapters[idx]
    if (!chapter) return
    setChapterIdx(idx)
    setCursorYear(chapter.year)
    writeEraYear(chapter.year)
  }

  const canPrev =
    mode === 'events'
      ? chapterIdx > 0
      : chapters.some((c) => c.year < (cursorYear ?? 0))
  const canNext =
    mode === 'events'
      ? chapterIdx < chapters.length - 1
      : chapters.some((c) => c.year > (cursorYear ?? 0))

  const goPrev = () => {
    if (mode === 'events') {
      jumpToChapter(Math.max(0, chapterIdx - 1))
      return
    }
    const cur = cursorYear ?? 0
    const prev = [...chapters].reverse().find((c) => c.year < cur)
    if (prev) jumpToChapter(chapters.indexOf(prev))
  }

  const goNext = () => {
    if (mode === 'events') {
      jumpToChapter(Math.min(chapters.length - 1, chapterIdx + 1))
      return
    }
    const cur = cursorYear ?? 0
    const next = findNextChapterAfter(chapters, cur)
    if (next) jumpToChapter(chapters.indexOf(next))
  }

  const togglePlay = () => {
    if (chapters.length === 0) return
    if (playing) {
      setPlaying(false)
      return
    }
    if (mode === 'events') {
      const targetIdx =
        hasStarted && chapterIdx >= chapters.length - 1 ? 0 : chapterIdx
      const target = chapters[targetIdx]
      if (!target) return
      setChapterIdx(targetIdx)
      setCursorYear(target.year)
      writeEraYear(target.year)
    } else {
      const r = rangeRef.current
      const cur = cursorYear ?? r?.value ?? null
      if (r && (cur === null || cur >= r.max)) {
        setCursorYear(r.min)
        writeEraYear(r.min)
      }
    }
    setHasStarted(true)
    setPlaying(true)
  }

  const cycleSpeed = () => {
    setSpeed((cur) => {
      const idx = DOCUMENTARY_SPEEDS.indexOf(cur)
      return DOCUMENTARY_SPEEDS[(idx + 1) % DOCUMENTARY_SPEEDS.length]
    })
  }

  const close = () => {
    setOpen(false)
    setPlaying(false)
  }

  const lead: SearchItem | null = currentChapter?.events[0] ?? null
  const extraCount = currentChapter ? currentChapter.events.length - 1 : 0
  const fastForwardNext =
    mode === 'yearly' && displayYear != null
      ? findNextChapterAfter(chapters, displayYear)
      : null

  const openDetail = () => {
    if (!lead?.id) return
    setPlaying(false)
    announceEvent(lead.id)
  }

  if (!open) return null

  const progressText =
    mode === 'events'
      ? chapters.length > 0
        ? `第 ${chapterIdx + 1} / ${chapters.length} 站`
        : ''
      : displayYear != null
        ? range
          ? `${yearLabel(displayYear)} / ${yearLabel(range.max)}`
          : yearLabel(displayYear)
        : ''

  const progressPct =
    mode === 'events'
      ? chapters.length > 0
        ? ((chapterIdx + 1) / chapters.length) * 100
        : 0
      : displayYear != null && range && range.max > range.min
        ? Math.max(
            0,
            Math.min(100, ((displayYear - range.min) / (range.max - range.min)) * 100),
          )
        : 0

  return (
    <div className="doc-player" role="region" aria-label="智慧紀錄片播放">
      <div className="doc-player__caption">
        <div className="doc-player__meta">
          <span className="doc-player__place">
            {countryLabelForTopic(topic)} · {eraLabel}
          </span>
          {displayYear != null ? (
            <span className="doc-player__year">{yearLabel(displayYear)}</span>
          ) : null}
          {currentChapter?.hasCritical ? (
            <span className="doc-player__critical">關鍵</span>
          ) : null}
          {progressText ? (
            <span className="doc-player__progress">{progressText}</span>
          ) : null}
        </div>
        {loadFailed ? (
          <div className="doc-player__state">
            <p>事件索引載入失敗，請確認網路後再試。</p>
            <button
              type="button"
              onClick={() => setReloadKey((k) => k + 1)}
            >
              重試
            </button>
          </div>
        ) : !index ? (
          <div className="doc-player__state">
            <p>正在載入事件索引…</p>
          </div>
        ) : chapters.length === 0 ? (
          <div className="doc-player__state">
            <p>
              {onlyCritical
                ? '這個時代沒有收錄的關鍵事變。'
                : '這個時代沒有收錄的事件。'}
            </p>
          </div>
        ) : lead ? (
          <div className="doc-player__lead">
            <div className="doc-player__lead-title">
              {lead.n}
              {extraCount > 0 ? (
                <span className="doc-player__extra">+{extraCount} 事</span>
              ) : null}
            </div>
            {lead.s ? (
              <div className="doc-player__lead-snippet">{lead.s}</div>
            ) : null}
            {lead.id ? (
              <button
                type="button"
                className="doc-player__detail"
                onClick={openDetail}
              >
                查看詳情
              </button>
            ) : null}
          </div>
        ) : (
          <div className="doc-player__fastforward">
            快進中… 下一站：
            {fastForwardNext
              ? `${yearLabel(fastForwardNext.year)} ${fastForwardNext.events[0]?.n ?? ''}`
              : '沒有下一站了'}
          </div>
        )}
        <div className="doc-player__bar" aria-hidden="true">
          <div
            className="doc-player__bar-fill"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>
      <div className="doc-player__controls">
        <button type="button" onClick={goPrev} disabled={!canPrev}>
          上一站
        </button>
        <button
          type="button"
          className="doc-player__play"
          onClick={togglePlay}
          disabled={chapters.length === 0}
        >
          {playing ? '暫停' : hasStarted ? '繼續' : '播放'}
        </button>
        <button type="button" onClick={goNext} disabled={!canNext}>
          下一站
        </button>
        <button
          type="button"
          aria-pressed={mode === 'events'}
          onClick={() => setMode('events')}
        >
          大事巡覽
        </button>
        <button
          type="button"
          aria-pressed={mode === 'yearly'}
          onClick={() => setMode('yearly')}
        >
          逐年
        </button>
        {criticalCount > 0 ? (
          <button
            type="button"
            aria-pressed={onlyCritical}
            onClick={() => setOnlyCritical((v) => !v)}
          >
            僅關鍵
          </button>
        ) : null}
        <button
          type="button"
          onClick={cycleSpeed}
          aria-label={`播放速度 ${speed} 倍，點擊切換`}
        >
          {speed}×
        </button>
        <button type="button" onClick={close}>
          關閉
        </button>
      </div>
    </div>
  )
}