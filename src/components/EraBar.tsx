import { useCallback, useEffect, useRef, useState } from 'react'
import {
  countryLabelForTopic,
  eraSlotsForTopic,
  useTopic,
} from '../state/TopicContext'

/** 頂欄之下的時代列：六國各自顯示本國槽位；桌機與手機皆維持單行橫捲，節省地圖上方高度。 */
export function EraBar() {
  const { topic, activeEra, setEraForTopic } = useTopic()
  const slots = eraSlotsForTopic(topic)
  const navRef = useRef<HTMLElement | null>(null)
  const btnRefs = useRef(new Map<string, HTMLButtonElement | null>())
  const [canPrev, setCanPrev] = useState(false)
  const [canNext, setCanNext] = useState(false)

  const syncScrollState = useCallback(() => {
    const nav = navRef.current
    if (!nav) return
    setCanPrev(nav.scrollLeft > 4)
    setCanNext(nav.scrollLeft + nav.clientWidth < nav.scrollWidth - 4)
  }, [])

  useEffect(() => {
    const el = btnRefs.current.get(activeEra)
    if (el) el.scrollIntoView({ inline: 'center', block: 'nearest' })
    const timer = window.setTimeout(syncScrollState, 60)
    return () => window.clearTimeout(timer)
  }, [activeEra, topic, syncScrollState])

  useEffect(() => {
    syncScrollState()
    const nav = navRef.current
    if (!nav) return
    const ro = new ResizeObserver(syncScrollState)
    ro.observe(nav)
    return () => ro.disconnect()
  }, [syncScrollState, topic])

  const nudge = (dir: -1 | 1) => {
    const nav = navRef.current
    if (!nav) return
    nav.scrollBy({
      left: dir * Math.max(180, nav.clientWidth * 0.55),
      behavior: 'smooth',
    })
  }

  return (
    <div className="era-bar-wrap">
      {canPrev ? (
        <button
          type="button"
          className="era-bar__arrow era-bar__arrow--prev"
          aria-label="向左捲動時代列"
          onClick={() => nudge(-1)}
        >
          ‹
        </button>
      ) : null}
      <nav
        ref={navRef}
        className="era-bar"
        aria-label={`${countryLabelForTopic(topic)}時代`}
        onScroll={syncScrollState}
      >
        {slots.map((slot) => {
          const isActive = activeEra === slot.id
          return (
            <button
              key={slot.id}
              type="button"
              ref={(node) => {
                btnRefs.current.set(slot.id, node)
              }}
              className={isActive ? 'is-active' : undefined}
              aria-current={isActive ? 'true' : undefined}
              onClick={() => setEraForTopic(topic, slot.id)}
            >
              <span>{slot.label}</span>
              <small>{slot.range}</small>
            </button>
          )
        })}
      </nav>
      {canNext ? (
        <button
          type="button"
          className="era-bar__arrow era-bar__arrow--next"
          aria-label="向右捲動時代列"
          onClick={() => nudge(1)}
        >
          ›
        </button>
      ) : null}
    </div>
  )
}
