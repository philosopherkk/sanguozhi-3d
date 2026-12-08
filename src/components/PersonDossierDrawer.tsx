import { useCallback, useEffect, useRef, useState } from 'react'
import { buildPersonDossier, type PersonDossier } from '../lib/personDossier'
import { loadSearchIndex, type SearchItem } from '../lib/globalSearch'
import {
  OPEN_PERSON_DOSSIER_EVENT,
  openPersonDossier,
} from '../lib/uiEvents'
import { announceEvent, writeEventToUrl } from '../lib/eventLink'
import { useYearPush } from '../lib/timelineBridge'
import { writeTimelineToUrl } from '../lib/timelineUrl'
import {
  countryLabelForTopic,
  eraSlotsForTopic,
  topicForEra,
  useTopic,
} from '../state/TopicContext'
import { setPendingYear } from '../state/pendingYear'
import { yearLabel } from '../lib/readingPrefs'
import { PersonPortrait } from './PersonPortrait'

/**
 * 人物檔案抽屜：各入口（大事卡關鍵人物、頭像館、人物面板、全站搜尋）
 * 以姓名開啟，顯示該人物的傳記欄位、掛名關鍵事變、關聯人物網與相關成語，
 * 並保留抽屜內瀏覽歷程以便返回上一位人物。資料來自全站搜尋索引
 * （src/lib/personDossier.ts）；點條目跳到對應的國家、時代與年份。
 */
export function PersonDossierDrawer() {
  const { topic, activeEra, setEraForTopic, setTopic } = useTopic()
  const pushYear = useYearPush()
  const [open, setOpen] = useState(false)
  const [stack, setStack] = useState<string[]>([])
  const [dossier, setDossier] = useState<PersonDossier | null>(null)
  const [loadFailed, setLoadFailed] = useState(false)
  const [status, setStatus] = useState<string | null>(null)
  const panelRef = useRef<HTMLElement | null>(null)
  const bodyRef = useRef<HTMLDivElement | null>(null)
  const closeRef = useRef<HTMLButtonElement | null>(null)
  const openerRef = useRef<HTMLElement | null>(null)
  const openRef = useRef(open)
  const statusTimer = useRef<number | undefined>(undefined)

  useEffect(() => {
    openRef.current = open
  }, [open])

  const name = stack[stack.length - 1] ?? ''
  const prevName = stack.length > 1 ? stack[stack.length - 2] : null

  const say = (message: string) => {
    setStatus(message)
    window.clearTimeout(statusTimer.current)
    statusTimer.current = window.setTimeout(() => setStatus(null), 6000)
  }

  useEffect(() => () => window.clearTimeout(statusTimer.current), [])

  const closeDrawer = useCallback((restoreFocus = true) => {
    const opener = openerRef.current
    openerRef.current = null
    setOpen(false)
    setStack([])
    if (restoreFocus && opener && document.contains(opener)) {
      opener.focus({ preventScroll: true })
    }
  }, [])

  const goBack = () => {
    setStack((cur) => (cur.length > 1 ? cur.slice(0, -1) : cur))
  }

  // 開啟事件（各入口共用）：記下姓名；已開啟時推入瀏覽歷程。
  useEffect(() => {
    const onOpen = (ev: Event) => {
      const detail = (ev as CustomEvent<{ name: string }>).detail
      const clean = detail?.name?.trim()
      if (!clean) return
      if (!openRef.current) {
        openerRef.current =
          document.activeElement instanceof HTMLElement
            ? document.activeElement
            : null
        setStack([clean])
        setOpen(true)
        return
      }
      setStack((cur) => (cur[cur.length - 1] === clean ? cur : [...cur, clean]))
    }
    window.addEventListener(OPEN_PERSON_DOSSIER_EVENT, onOpen)
    return () =>
      window.removeEventListener(OPEN_PERSON_DOSSIER_EVENT, onOpen)
  }, [])

  // 開啟或換人時由索引組檔（索引只載一次，失敗顯示提示），並捲回抽屜頂部。
  useEffect(() => {
    if (!open || !name) return
    if (bodyRef.current) bodyRef.current.scrollTop = 0
    let alive = true
    setDossier(null)
    setLoadFailed(false)
    loadSearchIndex().then((index) => {
      if (!alive) return
      if (!index) {
        setLoadFailed(true)
        return
      }
      setDossier(buildPersonDossier(name, index))
    })
    return () => {
      alive = false
    }
  }, [open, name])

  // 開啟時把焦點放到關閉鍵
  useEffect(() => {
    if (!open) return
    const timer = window.setTimeout(() => {
      closeRef.current?.focus()
    }, 30)
    return () => window.clearTimeout(timer)
  }, [open])

  // 捕獲階段處理 Esc 關閉與 Tab 焦點環圈，避免洩漏到下層視窗。
  useEffect(() => {
    if (!open) return
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        ev.stopPropagation()
        closeDrawer()
        return
      }
      if (ev.key !== 'Tab') return
      const panel = panelRef.current
      if (!panel) return
      const focusables = panel.querySelectorAll<HTMLElement>(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
      )
      if (focusables.length === 0) return
      const first = focusables[0]
      const last = focusables[focusables.length - 1]
      const active = document.activeElement
      if (ev.shiftKey) {
        if (active === first || !panel.contains(active)) {
          ev.preventDefault()
          last.focus()
        }
      } else if (active === last || !panel.contains(active)) {
        ev.preventDefault()
        first.focus()
      }
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [open, closeDrawer])

  /** 共用導航：跳到對應時代與年份；事件項目若帶 id 則同步開啟事件卡，否則清除 ?ev=。 */
  const navigateToItem = (item: SearchItem, openEventModal: boolean) => {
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
    const eventId = openEventModal ? (item.id ?? null) : null
    closeDrawer(false)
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
  }

  if (!open) return null

  const empty =
    dossier !== null &&
    dossier.profiles.length === 0 &&
    dossier.events.length === 0 &&
    dossier.idioms.length === 0

  return (
    <div
      className="person-dossier"
      data-top-modal="dossier"
      role="dialog"
      aria-modal="true"
      aria-label={`人物檔案：${dossier?.displayName || name}`}
    >
      <button
        type="button"
        className="person-dossier__backdrop"
        aria-label="關閉人物檔案"
        onClick={() => closeDrawer()}
      />
      <section className="person-dossier__panel" ref={panelRef}>
        <header className="person-dossier__head">
          <div className="person-dossier__head-left">
            {prevName ? (
              <button
                type="button"
                className="person-dossier__back"
                onClick={goBack}
              >
                ← 返回 {prevName}
              </button>
            ) : null}
            <h2>人物檔案</h2>
          </div>
          <button
            type="button"
            className="person-dossier__close"
            ref={closeRef}
            onClick={() => closeDrawer()}
          >
            關閉
          </button>
        </header>
        {status ? (
          <p className="person-dossier__status" role="status" aria-live="polite">
            {status}
          </p>
        ) : null}
        <div className="person-dossier__body" ref={bodyRef}>
          <h3 className="person-dossier__name">{dossier?.displayName || name}</h3>
          {loadFailed ? (
            <p className="person-dossier__empty">
              搜尋索引載入失敗，請重新整理頁面再試。
            </p>
          ) : dossier === null ? (
            <p className="person-dossier__empty">索引載入中…</p>
          ) : empty ? (
            <p className="person-dossier__empty">
              搜尋索引未收錄「{name}」的條目。
            </p>
          ) : (
            <>
              {dossier.profiles.length > 0 ? (
                <section
                  className="person-dossier__section"
                  aria-label="傳記"
                >
                  <h4>傳記</h4>
                  {dossier.profiles.map((profile, i) => (
                    <article
                      className="person-dossier__profile"
                      key={`${profile.e}|${profile.n}|${i}`}
                    >
                      <PersonPortrait
                        src={profile.p}
                        name={profile.n}
                        note={profile.pn}
                        size="md"
                      />
                      <div className="person-dossier__profile-body">
                        {profile.span ? (
                          <p className="person-dossier__span">
                            生卒 {profile.span}
                          </p>
                        ) : null}
                        {profile.aka ? (
                          <p className="person-dossier__aka">
                            別稱：{profile.aka}
                          </p>
                        ) : null}
                        {profile.f ? (
                          <p className="person-dossier__faction">{profile.f}</p>
                        ) : null}
                        {profile.s ? <p>{profile.s}</p> : null}
                        {profile.src ? (
                          <p className="person-dossier__src">
                            出處：{profile.src}
                          </p>
                        ) : null}
                        <p className="person-dossier__where">
                          {contextLabel(profile)}
                        </p>
                        <button
                          type="button"
                          className="person-dossier__era-btn"
                          onClick={() => navigateToItem(profile, false)}
                        >
                          前往此時代地圖
                        </button>
                      </div>
                    </article>
                  ))}
                </section>
              ) : dossier.events.length > 0 ? (
                <p className="person-dossier__notice">
                  此人物未單獨收錄專傳，以下自動整理其在全站大事中的登場紀錄。
                </p>
              ) : null}
              {dossier.events.length > 0 ? (
                <section
                  className="person-dossier__section"
                  aria-label="大事記"
                >
                  <h4>大事記（{dossier.events.length}）</h4>
                  <ul className="person-dossier__events">
                    {dossier.events.map((item, i) => (
                      <li key={`${item.e}|${item.y}|${item.n}|${i}`}>
                        <button
                          type="button"
                          className="person-dossier__event"
                          onClick={() => navigateToItem(item, true)}
                        >
                          <span className="person-dossier__event-year">
                            {yearLabel(item.y)}
                          </span>
                          <span className="person-dossier__event-title">
                            {item.n}
                          </span>
                          {item.c === 1 ? (
                            <span className="person-dossier__event-critical">
                              關鍵
                            </span>
                          ) : null}
                          <span className="person-dossier__event-where">
                            {contextLabel(item)}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}
              {dossier.coFigures.length > 0 ? (
                <section
                  className="person-dossier__section"
                  aria-label="關聯人物"
                >
                  <h4>關聯人物</h4>
                  <ul className="person-dossier__cofigures">
                    {dossier.coFigures.map((co) => (
                      <li key={co.name}>
                        <button
                          type="button"
                          className="person-dossier__cofigure"
                          onClick={() => openPersonDossier(co.name)}
                        >
                          <span>{co.name}</span>
                          <span className="person-dossier__cofigure-count">
                            共 {co.count} 事
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}
              {dossier.idioms.length > 0 ? (
                <section
                  className="person-dossier__section"
                  aria-label="相關成語"
                >
                  <h4>相關成語（{dossier.idioms.length}）</h4>
                  <ul className="person-dossier__idioms">
                    {dossier.idioms.map((item, i) => (
                      <li key={`${item.e}|${item.y}|${item.n}|${i}`}>
                        <button
                          type="button"
                          className="person-dossier__idiom"
                          onClick={() => navigateToItem(item, false)}
                        >
                          <span className="person-dossier__event-year">
                            {yearLabel(item.y)}
                          </span>
                          <span className="person-dossier__event-title">
                            {item.n}
                          </span>
                          {item.s ? (
                            <span className="person-dossier__idiom-snippet">
                              {item.s}
                            </span>
                          ) : null}
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}
            </>
          )}
          {dossier !== null && dossier.zhwikiUrl ? (
            <p className="person-dossier__footer">
              延伸閱讀：
              <a href={dossier.zhwikiUrl} target="_blank" rel="noreferrer">
                中文維基百科（檢索）
              </a>
            </p>
          ) : null}
        </div>
      </section>
    </div>
  )
}

/** 條目所屬的國家與時代（與全站搜尋同一顯示口徑）。 */
function contextLabel(item: SearchItem): string {
  const itemTopic = topicForEra(item.e)
  if (!itemTopic) return item.t
  const slot = eraSlotsForTopic(itemTopic).find((s) => s.id === item.e)
  const country = countryLabelForTopic(itemTopic)
  return slot ? `${country}·${slot.label}` : country
}
