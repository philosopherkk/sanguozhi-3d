import { useEffect, useMemo, useState } from 'react'
import {
  ClassicDetailModal,
  type ClassicDetailContent,
} from '../../components/ClassicDetailModal'
import { TimelineMonthBar } from '../../components/TimelineMonthBar'
import { TimelineNavBar } from '../../components/TimelineNavBar'
import { DEPTH_EVENTS } from '../data/depth'
import { imperialFactionColor } from '../lib/factionColor'
import { useEventDeepLink } from '../../lib/eventLink'
import { pickCardReading } from '../../lib/readingLevels'
import { useReadingPrefs } from '../../lib/readingPrefs'
import {
  filterEventsForYearView,
  formatTimelineDate,
  yearHasMonthDensity,
} from '../../lib/timelineDate'
import { useImperialYear } from '../state/ImperialYearContext'
import type { ImperialEvent } from '../types'

/**
 * 去掉標題前面的時代紀年前綴（例：「武德九年：」），
 * 剩下的事件名拿去中文維基百科檢索。
 */
export function imperialSearchQuery(title: string): string {
  return title.replace(/^[^：]{1,12}：/, '')
}

/** 從出處欄抽出《書名》，連到中文維基文庫檢索（去重、依出現順序，至多三筆）。 */
export function imperialFurtherReading(
  source: string,
): { label: string; url: string }[] | undefined {
  const titles = new Set<string>()
  for (const m of source.matchAll(/《([^《》]{1,30})》/g)) {
    const t = m[1]?.trim()
    if (t && t.length >= 2) titles.add(t)
  }
  const list = [...titles].slice(0, 3).map((t) => ({
    label: `維基文庫檢索：《${t}》`,
    url: `https://zh.wikisource.org/w/index.php?search=${encodeURIComponent(t)}`,
  }))
  return list.length > 0 ? list : undefined
}

function toDetail(event: ImperialEvent): ClassicDetailContent {
  const elementary = event.desc
  const secondary = event.secondary || event.desc
  const university = event.university || event.secondary || event.desc
  const searchTitle = imperialSearchQuery(event.title)
  const hasRealQuote = Boolean(event.classicQuote && event.classicQuote.trim())
  const isParaphrase =
    !hasRealQuote || Boolean(event.classicSource?.trim().startsWith('意譯'))
  return {
    id: event.id,
    year: event.year,
    title: event.title,
    causes: event.causes ?? secondary,
    course: event.course ?? elementary,
    keyFigures:
      event.keyFigures ??
      event.factions.map((name) => ({ name, role: '相關勢力' })),
    outcome: event.outcome ?? university,
    outcomeSource: event.outcomeSource,
    classicQuote: hasRealQuote ? event.classicQuote : elementary,
    classicSource: event.classicSource ?? `意譯，據${event.source}`,
    quoteHeading: event.quoteHeading ?? (isParaphrase ? '意譯' : '典籍原文'),
    layers: {
      elementary,
      secondary,
      university,
    },
    zhwikiUrl: `https://zh.wikipedia.org/w/index.php?search=${encodeURIComponent(searchTitle)}`,
    zhwikiLabel: '中文維基百科（檢索）',
    furtherReading: imperialFurtherReading(event.source),
    entrySource: event.source,
    disputed: event.disputed,
    note: event.note,
  }
}

export function ImperialTimeline() {
  const { pack, year, setYear } = useImperialYear()
  const { level } = useReadingPrefs()
  const [monthFilter, setMonthFilter] = useState<number | null>(null)
  const [showAll, setShowAll] = useState(false)
  const [onlyCritical, setOnlyCritical] = useState(false)
  const events = useMemo(() => {
    const seen = new Set<string>()
    return [...pack.events, ...(DEPTH_EVENTS[pack.id] ?? [])].filter(
      (event) => !seen.has(event.id) && seen.add(event.id),
    )
  }, [pack.events, pack.id])
  const { openId, openEventById, open, closeEvent } = useEventDeepLink({
    items: events,
    onJumpYear: setYear,
  })

  const visibleEvents = useMemo(
    () => (onlyCritical ? events.filter((e) => e.critical) : events),
    [events, onlyCritical],
  )

  useEffect(() => {
    setMonthFilter(null)
  }, [year])

  const { dated, yearOnly } = useMemo(
    () => filterEventsForYearView({ events: visibleEvents, year, monthFilter }),
    [visibleEvents, year, monthFilter],
  )
  const eventCount = dated.length + yearOnly.length
  const monthDense = yearHasMonthDensity(events, year)

  const nearby = useMemo(() => {
    return visibleEvents
      .filter((e) => e.year !== year)
      .map((e) => ({ e, dist: Math.abs(e.year - year) }))
      .sort((a, b) => a.dist - b.dist || a.e.year - b.e.year)
      .slice(0, showAll ? visibleEvents.length : 6)
  }, [visibleEvents, year, showAll])
  const openEvent = openEventById(openId)

  return (
    <section className="panel timeline-panel panel--dock" aria-label="大事">
      <header className="panel-header">
        <h2>{year} 年大事</h2>
        <p className="panel-sub">
          {eventCount
            ? `本年 ${eventCount} 事${monthDense ? ' · 可逐月篩選' : ''} · 點標題可深入`
            : '本年無專條——點鄰近年份可跳轉'}
        </p>
      </header>

      <TimelineNavBar
        items={events}
        year={year}
        onJumpYear={setYear}
        onlyCritical={onlyCritical}
        onToggleCritical={setOnlyCritical}
      />

      {monthDense ? (
        <TimelineMonthBar
          year={year}
          events={events}
          monthFilter={monthFilter}
          onMonthFilter={setMonthFilter}
        />
      ) : null}

      {eventCount === 0 ? (
        <p className="empty-hint">
          {onlyCritical
            ? '此年無關鍵事變登錄。可切換「全部」或按上方「下一大事」跳轉。'
            : pack.emptyHint ?? '此年無登錄專條。可拖時間軸或按刻度。'}
        </p>
      ) : (
        <>
          {dated.length > 0 ? (
            <ol className="timeline-list">
              {dated.map((e) => (
                <Item
                  key={e.id}
                  e={e}
                  level={level}
                  colorFor={(id) => imperialFactionColor(pack, id)}
                  onOpen={() => open(e.id)}
                />
              ))}
            </ol>
          ) : null}
          {yearOnly.length > 0 ? (
            <>
              <h3 className="subhead">僅知年份</h3>
              <ol className="timeline-list">
                {yearOnly.map((e) => (
                  <Item
                    key={e.id}
                    e={e}
                    level={level}
                    colorFor={(id) => imperialFactionColor(pack, id)}
                    onOpen={() => open(e.id)}
                  />
                ))}
              </ol>
            </>
          ) : null}
        </>
      )}
      <h3 className="subhead">鄰近年表</h3>
      <ol className="timeline-list">
        {nearby.map(({ e }) => (
          <Item
            key={e.id}
            e={e}
            level={level}
            colorFor={(id) => imperialFactionColor(pack, id)}
            onJump={() => setYear(e.year)}
            onOpen={() => open(e.id)}
          />
        ))}
      </ol>
      <button
        type="button"
        className="panel-more"
        onClick={() => setShowAll((v) => !v)}
      >
        {showAll ? '收起年表' : `顯示更多（共 ${visibleEvents.length} 條）`}
      </button>
      {openEvent ? (
        <ClassicDetailModal
          detail={toDetail(openEvent)}
          onClose={closeEvent}
        />
      ) : null}
    </section>
  )
}

function Item({
  e,
  level,
  colorFor,
  onOpen,
  onJump,
}: {
  e: ImperialEvent
  level: ReturnType<typeof useReadingPrefs>['level']
  colorFor: (id: string) => string
  onOpen: () => void
  onJump?: () => void
}) {
  const label = formatTimelineDate(e)
  const reading = pickCardReading(level, {
    desc: e.desc,
    secondary: e.secondary,
    university: e.university,
    classicQuote: e.classicQuote,
    source: e.source,
  })
  const itemClass = [
    'timeline-item',
    onJump ? '' : 'is-active',
    e.critical ? 'timeline-item--critical' : '',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <li className={itemClass}>
      {onJump ? (
        <button
          type="button"
          className="timeline-year timeline-year--btn"
          onClick={onJump}
        >
          {label}
        </button>
      ) : (
        <time className="timeline-year">{label}</time>
      )}
      <div className="timeline-item__body">
        <div className="timeline-item__head">
          <button type="button" className="timeline-title-link" onClick={onOpen}>
            <strong>{e.title}</strong>
            <span className="timeline-title-link__hint">詳情</span>
          </button>
          {e.critical ? (
            <span className="timeline-item__badges">
              <span className="timeline-critical-badge">關鍵事變</span>
            </span>
          ) : null}
        </div>
        <div className="timeline-factions">
          {e.factions.map((f) => (
            <span key={f} className="faction-chip" style={{ borderColor: colorFor(f) }}>
              <i style={{ background: colorFor(f) }} />
              {f}
            </span>
          ))}
        </div>
        <p>{reading.text}</p>
        {reading.quotePreview ? (
          <p className="person-quote">「{reading.quotePreview}」</p>
        ) : null}
        {reading.showSource ? <p className="person-source">{e.source}</p> : null}
      </div>
    </li>
  )
}
