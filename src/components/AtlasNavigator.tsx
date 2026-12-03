import { useEffect, useMemo, useRef, useState } from 'react'
import { groupCountriesByRegion } from '../lib/countryRegions'
import { OPEN_ATLAS_EVENT } from '../lib/uiEvents'
import {
  eraSlotsForTopic,
  TOPIC_META,
  useTopic,
  type AppTopic,
} from '../state/TopicContext'

/**
 * 全域國家與時代總覽抽屜（按頂欄「全部國家」或鍵盤 G 開啟）。
 * 按地理區域分組陳列，預留彈性多欄格線，日後新增更多國家亦能一覽無遺。
 */
export function AtlasNavigator() {
  const { topic, activeEra, setTopic, setEraForTopic } = useTopic()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const inputRef = useRef<HTMLInputElement | null>(null)
  const panelRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    const onOpen = () => setOpen(true)
    window.addEventListener(OPEN_ATLAS_EVENT, onOpen)
    return () => window.removeEventListener(OPEN_ATLAS_EVENT, onOpen)
  }, [])

  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      if (open) {
        if (ev.key === 'Escape') {
          ev.stopPropagation()
          setOpen(false)
        }
        return
      }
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
      if (ev.key === 'g' || ev.key === 'G') {
        ev.preventDefault()
        setOpen(true)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  useEffect(() => {
    if (!open) return
    const timer = window.setTimeout(() => {
      inputRef.current?.focus()
    }, 30)
    return () => window.clearTimeout(timer)
  }, [open])

  const grouped = useMemo(() => {
    const needle = query.trim().toLowerCase()
    const regions = groupCountriesByRegion(TOPIC_META)
    return regions
      .map((group) => {
        const countries = group.countries
          .map((country) => {
            const slots = eraSlotsForTopic(country.id)
            if (!needle) return { country, slots }
            const countryMatch =
              country.label.toLowerCase().includes(needle) ||
              country.id.toLowerCase().includes(needle) ||
              country.range.toLowerCase().includes(needle)
            const matchedSlots = slots.filter(
              (s) =>
                s.label.toLowerCase().includes(needle) ||
                s.range.toLowerCase().includes(needle) ||
                s.id.toLowerCase().includes(needle),
            )
            if (countryMatch) return { country, slots }
            if (matchedSlots.length > 0) return { country, slots: matchedSlots }
            return null
          })
          .filter(Boolean) as {
          country: (typeof TOPIC_META)[number]
          slots: ReturnType<typeof eraSlotsForTopic>
        }[]
        return { region: group.region, countries }
      })
      .filter((g) => g.countries.length > 0)
  }, [query])

  const totalEras = useMemo(
    () =>
      TOPIC_META.reduce((sum, t) => sum + eraSlotsForTopic(t.id).length, 0),
    [],
  )

  const pickEra = (countryId: AppTopic, eraId: string) => {
    setEraForTopic(countryId, eraId)
    setTopic(countryId)
    setOpen(false)
    setQuery('')
  }

  if (!open) return null

  return (
    <div
      className="atlas-nav"
      role="dialog"
      aria-modal="true"
      aria-label="探索國家與時代總覽"
    >
      <button
        type="button"
        className="atlas-nav__backdrop"
        aria-label="關閉國家與時代總覽"
        onClick={() => setOpen(false)}
      />
      <section className="atlas-nav__panel" ref={panelRef}>
        <header className="atlas-nav__head">
          <div>
            <h2>探索國家與時代總覽</h2>
            <p>
              共 {TOPIC_META.length} 國 · {totalEras} 個歷史斷代 · 依地理分區陳列（快捷鍵 G）
            </p>
          </div>
          <button
            type="button"
            className="atlas-nav__close"
            onClick={() => setOpen(false)}
          >
            關閉
          </button>
        </header>

        <div className="atlas-nav__search-row">
          <input
            ref={inputRef}
            type="search"
            className="atlas-nav__search"
            value={query}
            placeholder="搜尋國家或時代，例如：唐、江戶、朝鮮、馬六甲…"
            aria-label="搜尋國家或時代"
            onChange={(e) => setQuery(e.target.value)}
          />
          {query ? (
            <button
              type="button"
              className="atlas-nav__clear"
              onClick={() => setQuery('')}
            >
              清除
            </button>
          ) : null}
        </div>

        <div className="atlas-nav__body">
          {grouped.length === 0 ? (
            <p className="atlas-nav__empty">
              找不到符合「{query.trim()}」的國家或時代。
            </p>
          ) : (
            grouped.map((group) => (
              <section key={group.region} className="atlas-nav__region">
                <h3 className="atlas-nav__region-title">
                  <span>{group.region}</span>
                  <small>{group.countries.length} 國</small>
                </h3>
                <div className="atlas-nav__countries">
                  {group.countries.map(({ country, slots }) => {
                    const isCurrentCountry = topic === country.id
                    return (
                      <article
                        key={country.id}
                        className={
                          isCurrentCountry
                            ? 'atlas-nav__country is-current'
                            : 'atlas-nav__country'
                        }
                      >
                        <header className="atlas-nav__country-head">
                          <button
                            type="button"
                            className="atlas-nav__country-btn"
                            onClick={() => {
                              setTopic(country.id)
                              setOpen(false)
                              setQuery('')
                            }}
                          >
                            <strong>{country.label}</strong>
                            <span>{country.range}</span>
                          </button>
                          <span className="atlas-nav__era-count">
                            {slots.length} 期
                          </span>
                        </header>
                        <div className="atlas-nav__eras">
                          {slots.map((slot) => {
                            const active =
                              isCurrentCountry && activeEra === slot.id
                            return (
                              <button
                                key={slot.id}
                                type="button"
                                className={
                                  active
                                    ? 'atlas-nav__era is-active'
                                    : 'atlas-nav__era'
                                }
                                aria-current={active ? 'page' : undefined}
                                onClick={() => pickEra(country.id, slot.id)}
                              >
                                <span>{slot.label}</span>
                                <small>{slot.range}</small>
                              </button>
                            )
                          })}
                        </div>
                      </article>
                    )
                  })}
                </div>
              </section>
            ))
          )}
        </div>
      </section>
    </div>
  )
}
