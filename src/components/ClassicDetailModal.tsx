import { useEffect, useRef, useState } from 'react'
import { buildEventShareUrl } from '../lib/eventLink'
import { openPersonDossier } from '../lib/uiEvents'
import { useReadingPrefs } from '../lib/readingPrefs'
import { DifficultyControl } from './DifficultyControl'

export type ReadingLevel = 'elementary' | 'secondary' | 'university'

export interface ReadingLayers {
  elementary: string
  secondary: string
  university: string
}

export interface ClassicDetailContent {
  /** 事件 id；有值時顯示「複製連結」按鈕（深層連結 ?ev=）。 */
  id?: string
  year: number
  /** 預設顯示 year 數字。負數紀年可改傳「前632」。 */
  yearLabel?: string
  title: string
  causes: string
  course: string
  keyFigures: { name: string; role: string }[]
  /**
   * 結果與影響。以空行（\n\n）分段；大學生程度之論述，
   * 目標 400–900 字（約 2–3 分鐘閱讀）。
   */
  outcome: string
  /** 「結果與影響」一段之依據：點名原典、政書或研究書（AGENTS.md 規則 16／19）。 */
  outcomeSource?: string
  /**
   * 原文（文言文或原始公文）。缺原文時不顯示該段，
   * 不可拿語譯頂替——否則讀者會把解釋當成史料。
   */
  classicQuote?: string
  classicSource?: string
  /** 預設「典籍原文」。意譯時改傳「意譯」。 */
  quoteHeading?: string
  layers: ReadingLayers
  zhwikiUrl: string
  /** 預設「中文維基百科」；檢索式連結可改傳「中文維基百科（檢索）」。 */
  zhwikiLabel?: string
  furtherReading?: { label: string; url: string }[]
  /** Card-level primary citation (AGENTS.md) */
  entrySource?: string
  disputed?: boolean
  note?: string
}

function Paragraphs({
  text,
  className,
}: {
  text: string
  className?: string
}) {
  const parts = text
    .split(/\n{2,}/)
    .map((s) => s.trim())
    .filter(Boolean)
  if (parts.length <= 1) {
    return <p className={className}>{text}</p>
  }
  return (
    <div className="event-detail__paras">
      {parts.map((para, idx) => (
        <p key={idx} className={className}>
          {para}
        </p>
      ))}
    </div>
  )
}

export function ClassicDetailModal({
  detail,
  onClose,
}: {
  detail: ClassicDetailContent
  onClose: () => void
}) {
  const { level } = useReadingPrefs()
  const boxRef = useRef<HTMLDivElement>(null)
  const onCloseRef = useRef(onClose)
  useEffect(() => {
    onCloseRef.current = onClose
  })

  // 複製分享連結：只在 detail.id 存在時顯示按鈕；反饋字樣 2.5 秒後還原。
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle')
  const copyTimerRef = useRef<number | null>(null)
  useEffect(() => {
    setCopyState('idle')
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current)
        copyTimerRef.current = null
      }
    }
  }, [detail.id])

  const copyShareLink = async () => {
    if (!detail.id) return
    const url = buildEventShareUrl({
      eventId: detail.id,
      year: detail.year,
      level,
    })
    if (!url) return
    let ok = false
    if (navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(url)
        ok = true
      } catch {
        ok = false
      }
    }
    if (!ok) {
      // 舊瀏覽器或無剪貼簿權限時的備援：暫時性 textarea 再執行複製指令。
      try {
        const ta = document.createElement('textarea')
        ta.value = url
        ta.setAttribute('readonly', '')
        ta.style.position = 'fixed'
        ta.style.opacity = '0'
        document.body.appendChild(ta)
        ta.select()
        ok = document.execCommand('copy')
        document.body.removeChild(ta)
      } catch {
        ok = false
      }
    }
    setCopyState(ok ? 'copied' : 'failed')
    if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current)
    copyTimerRef.current = window.setTimeout(() => setCopyState('idle'), 2500)
  }

  const copyLabel =
    copyState === 'copied'
      ? '已複製連結'
      : copyState === 'failed'
        ? '複製失敗'
        : '複製連結'

  // 鍵盤無障礙：對焦入窗、Esc 關閉、Tab 環圈不外洩、關閉後還原觸發點焦點。
  useEffect(() => {
    const box = boxRef.current
    if (!box) return
    const opener = document.activeElement as HTMLElement | null
    box.focus({ preventScroll: true })
    const FOCUSABLE =
      'a[href], button:not([disabled]), input, select, textarea, summary, [tabindex]:not([tabindex="-1"])'
    const onKey = (e: KeyboardEvent) => {
      // 人物檔案抽屜在上層時不處理 Esc／Tab，按鍵交給抽屜本身。
      if (document.querySelector('[data-top-modal="dossier"]')) return
      if (e.key === 'Escape') {
        e.stopPropagation()
        onCloseRef.current()
        return
      }
      if (e.key !== 'Tab') return
      const items = [...box.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
        (el) => el.offsetParent !== null,
      )
      if (items.length === 0) {
        e.preventDefault()
        box.focus({ preventScroll: true })
        return
      }
      const first = items[0]
      const last = items[items.length - 1]
      const active = document.activeElement
      if (e.shiftKey && (active === first || active === box)) {
        e.preventDefault()
        last.focus({ preventScroll: true })
      } else if (!e.shiftKey && active === last) {
        e.preventDefault()
        first.focus({ preventScroll: true })
      }
    }
    window.addEventListener('keydown', onKey, true)
    return () => {
      window.removeEventListener('keydown', onKey, true)
      if (opener && document.contains(opener)) opener.focus({ preventScroll: true })
    }
  }, [])

  const hasQuote = Boolean(detail.classicQuote && detail.classicQuote.trim())
  const quoteHeading = detail.quoteHeading ?? '典籍原文'

  const quoteSection = hasQuote ? (
    level === 'elementary' ? (
      <details className="event-detail__quote event-detail__quote--fold">
        <summary>展開{quoteHeading}</summary>
        <blockquote>
          <Paragraphs text={detail.classicQuote!} />
          {detail.classicSource ? <cite>{detail.classicSource}</cite> : null}
        </blockquote>
      </details>
    ) : (
      <section className="event-detail__quote">
        <h4>{quoteHeading}</h4>
        <blockquote>
          <Paragraphs text={detail.classicQuote!} />
          {detail.classicSource ? <cite>{detail.classicSource}</cite> : null}
        </blockquote>
      </section>
    )
  ) : null

  const layerTitle =
    level === 'elementary'
      ? '簡明導讀'
      : level === 'university'
        ? '進階史料解析'
        : '標準通史導讀'

  const layerSection = (
    <section className="event-detail__layer-card">
      <h4>{layerTitle}</h4>
      <Paragraphs
        text={detail.layers[level]}
        className="event-detail__paraphrase event-detail__paraphrase--long"
      />
    </section>
  )

  return (
    <div
      className="event-detail"
      role="dialog"
      aria-modal="true"
      aria-labelledby="event-detail-title"
      tabIndex={-1}
      ref={boxRef}
    >
      <div className="event-detail__panel event-detail__panel--wide">
        <header className="event-detail__header">
          <div className="event-detail__title-wrap">
            <span className="event-detail__year-badge">
              {detail.yearLabel ?? detail.year}
            </span>
            <h3 id="event-detail-title">{detail.title}</h3>
          </div>
          <div className="event-detail__actions">
            {detail.id ? (
              <button
                type="button"
                className={
                  copyState === 'copied'
                    ? 'event-detail__copy is-copied'
                    : 'event-detail__copy'
                }
                aria-live="polite"
                onClick={copyShareLink}
              >
                {copyLabel}
              </button>
            ) : null}
            <button type="button" className="event-detail__close" onClick={onClose}>
              關閉
            </button>
          </div>
        </header>

        <div className="event-detail__level-bar">
          <DifficultyControl variant="modal" />
        </div>

        <div className="event-detail__body">
          {level === 'university' ? quoteSection : null}
          {layerSection}
          {level === 'secondary' ? quoteSection : null}

          <section>
            <h4>起因</h4>
            <Paragraphs text={detail.causes} />
          </section>
          <section>
            <h4>經過</h4>
            <Paragraphs text={detail.course} />
          </section>
          <section>
            <h4>關鍵人物</h4>
            <ul className="event-detail__figures">
              {detail.keyFigures.map((f) => (
                <li key={f.name}>
                  <button
                    type="button"
                    className="event-detail__figure"
                    onClick={() => openPersonDossier(f.name)}
                  >
                    <strong>{f.name}</strong>
                    <span>{f.role}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
          <section>
            <h4>結果與影響</h4>
            <Paragraphs text={detail.outcome} />
            {detail.outcomeSource ? (
              <p className="person-source">論述依據：{detail.outcomeSource}</p>
            ) : null}
          </section>

          {level === 'elementary' ? quoteSection : null}

          {detail.entrySource ? (
            <p className="person-source">出典：{detail.entrySource}</p>
          ) : null}
          {detail.disputed ? (
            <p className="person-note">存疑條目{detail.note ? `：${detail.note}` : ''}</p>
          ) : detail.note ? (
            <p className="person-note">{detail.note}</p>
          ) : null}
          <p className="person-source">
            延伸閱讀：
            <a href={detail.zhwikiUrl} target="_blank" rel="noreferrer">
              {detail.zhwikiLabel ?? '中文維基百科'}
            </a>
            {detail.furtherReading?.map((r) => (
              <span key={r.url}>
                {' · '}
                <a href={r.url} target="_blank" rel="noreferrer">
                  {r.label}
                </a>
              </span>
            ))}
          </p>
        </div>
      </div>
      <button
        type="button"
        className="event-detail__backdrop"
        aria-label="關閉詳情"
        onClick={onClose}
      />
    </div>
  )
}
