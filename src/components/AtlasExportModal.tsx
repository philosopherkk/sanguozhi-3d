import { useEffect, useMemo, useRef, useState } from 'react'
import {
  loadSearchIndex,
  type SearchIndex,
} from '../lib/globalSearch'
import { OPEN_ATLAS_EXPORT_EVENT } from '../lib/uiEvents'
import { useEraRange, useTimelineYear } from '../lib/timelineBridge'
import { useReadingPrefs, yearLabel } from '../lib/readingPrefs'
import {
  countryLabelForTopic,
  eraSlotsForTopic,
  useTopic,
} from '../state/TopicContext'
import {
  canvasToPngBlob,
  canvasToPngDataUrl,
  exportCardFilename,
  renderAtlasCardPng,
  type AtlasCardRender,
} from '../lib/exportAtlasCard'

/**
 * 地圖圖卡匯出視窗：一鍵把目前檢視包成 1200×675 的 PNG。
 *
 * 開啟時立即算出預覽（search-index.json 由 loadSearchIndex 的快取提供），
 * 三個動作：下載 PNG 圖卡、複製圖片（ClipboardItem，不支援時如實提示改用下載）、
 * 複製連結（現行網址，含 ?c=&e=&y=）。圖面擷取失敗時，圖卡會自帶替代說明，
 * 這裡不另外掩蓋。
 */

/** 較高層視窗：它們開著時，Esc 不得關本視窗。 */
const HIGHER_MODAL_SELECTORS = [
  '.event-detail',
  '[data-top-modal="dossier"]',
  '.gsearch',
  '.sameyear',
  '.portrait-gallery',
  '.story-tours-modal',
  '.daily-quiz',
].join(',')

/** 現行網址，確保帶齊 ?c=&e=&y=（其餘參數保留；年份未知時不寫 y）。 */
function buildShareUrl(
  topic: string,
  era: string,
  year: number | null,
): string {
  if (typeof window === 'undefined') return ''
  const q = new URLSearchParams(window.location.search)
  q.set('c', topic)
  q.set('e', era)
  if (year !== null) q.set('y', String(year))
  const qs = q.toString()
  return `${window.location.origin}${window.location.pathname}${
    qs ? `?${qs}` : ''
  }`
}

export function AtlasExportModal() {
  const { topic, activeEra } = useTopic()
  const eraRange = useEraRange()
  const urlYear = useTimelineYear()
  const currentYear = eraRange?.value ?? urlYear
  const { theme } = useReadingPrefs()

  const [open, setOpen] = useState(false)
  const [index, setIndex] = useState<SearchIndex | null>(null)
  const [render, setRender] = useState<AtlasCardRender | null>(null)
  const [status, setStatus] = useState<string | null>(null)
  const statusTimer = useRef<number | undefined>(undefined)
  const panelRef = useRef<HTMLElement | null>(null)

  const say = (message: string) => {
    setStatus(message)
    window.clearTimeout(statusTimer.current)
    statusTimer.current = window.setTimeout(() => setStatus(null), 6000)
  }

  useEffect(
    () => () => window.clearTimeout(statusTimer.current),
    [],
  )

  // 底欄「圖卡」按鈕開啟
  useEffect(() => {
    const onOpen = () => setOpen(true)
    window.addEventListener(OPEN_ATLAS_EXPORT_EVENT, onOpen)
    return () => window.removeEventListener(OPEN_ATLAS_EXPORT_EVENT, onOpen)
  }, [])

  // 開啟時載入索引（loadSearchIndex 自帶快取）並算預覽
  useEffect(() => {
    if (!open) return
    let alive = true
    loadSearchIndex().then((loaded) => {
      if (alive) setIndex(loaded)
    })
    const timer = window.setTimeout(() => panelRef.current?.focus(), 30)
    return () => {
      alive = false
      window.clearTimeout(timer)
    }
  }, [open])

  const eraLabel =
    eraSlotsForTopic(topic).find((s) => s.id === activeEra)?.label ?? activeEra

  // 開著時，凡影響圖卡的狀態變動都重算（年份、時代、索引、主題）
  useEffect(() => {
    if (!open) return
    let alive = true
    renderAtlasCardPng({
      topic,
      era: activeEra,
      year: currentYear,
      countryLabel: countryLabelForTopic(topic),
      eraLabel,
      index,
      shareUrl: buildShareUrl(topic, activeEra, currentYear),
      theme,
    }).then((result) => {
      if (alive) setRender(result)
    })
    return () => {
      alive = false
    }
  }, [open, topic, activeEra, currentYear, eraLabel, index, theme])

  const previewUrl = useMemo(
    () => (render ? canvasToPngDataUrl(render.canvas) : null),
    [render],
  )

  // Esc：較高層視窗開著時不介入
  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key !== 'Escape' || !open) return
      if (document.querySelector(HIGHER_MODAL_SELECTORS)) return
      ev.stopPropagation()
      setOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  const filename = exportCardFilename(topic, activeEra, currentYear)

  const downloadPng = async () => {
    if (!render) return
    const blob = await canvasToPngBlob(render.canvas)
    if (!blob) {
      say('瀏覽器無法產出 PNG，請改用複製連結。')
      return
    }
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = filename
    document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 10000)
    say(`已下載 ${filename}`)
  }

  const copyImage = async () => {
    if (!render) return
    try {
      if (
        typeof ClipboardItem === 'undefined' ||
        !navigator.clipboard?.write
      ) {
        say('此瀏覽器不支援複製圖片，請改用「下載 PNG 圖卡」。')
        return
      }
      const blob = await canvasToPngBlob(render.canvas)
      if (!blob) throw new Error('blob 產出失敗')
      await navigator.clipboard.write([
        new ClipboardItem({ 'image/png': blob }),
      ])
      say('圖卡已複製到剪貼簿。')
    } catch {
      say('複製圖片失敗，請改用「下載 PNG 圖卡」。')
    }
  }

  const copyLink = async () => {
    const url = buildShareUrl(topic, activeEra, currentYear)
    try {
      await navigator.clipboard.writeText(url)
      say('分享連結已複製。')
    } catch {
      say(`複製失敗，請手動複製：${url}`)
    }
  }

  if (!open) return null

  return (
    <div
      className="atlas-export"
      role="dialog"
      aria-modal="true"
      aria-label="匯出地圖分享圖卡"
    >
      <button
        type="button"
        className="atlas-export__backdrop"
        aria-label="關閉圖卡匯出"
        onClick={() => setOpen(false)}
      />
      <section className="atlas-export__panel" ref={panelRef} tabIndex={-1}>
        <header className="atlas-export__head">
          <h2>地圖圖卡</h2>
          <button
            type="button"
            className="atlas-export__close"
            onClick={() => setOpen(false)}
          >
            關閉
          </button>
        </header>
        <p className="atlas-export__meta">
          {countryLabelForTopic(topic)}・{eraLabel}・
          {currentYear === null ? '年代不限' : yearLabel(currentYear)}
          <span className="atlas-export__file">{filename}</span>
        </p>
        <div className="atlas-export__preview">
          {previewUrl ? (
            <img
              src={previewUrl}
              alt={`${countryLabelForTopic(topic)}${eraLabel}${
                currentYear === null ? '' : yearLabel(currentYear)
              }地圖圖卡預覽`}
              width={1200}
              height={675}
            />
          ) : (
            <p className="atlas-export__loading">圖卡算製中…</p>
          )}
        </div>
        {render && !render.hasMapCapture ? (
          <p className="atlas-export__notice" role="status">
            目前檢視無法直接擷取圖面，圖卡已保留年代與條目摘要。
          </p>
        ) : null}
        {status ? (
          <p className="atlas-export__status" role="status">
            {status}
          </p>
        ) : null}
        <footer className="atlas-export__actions">
          <button
            type="button"
            className="atlas-export__download"
            onClick={downloadPng}
            disabled={!render}
          >
            下載 PNG 圖卡
          </button>
          <button
            type="button"
            className="atlas-export__copy-image"
            onClick={copyImage}
            disabled={!render}
          >
            複製圖片
          </button>
          <button
            type="button"
            className="atlas-export__copy-link"
            onClick={copyLink}
          >
            複製連結
          </button>
        </footer>
      </section>
    </div>
  )
}
