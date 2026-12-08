import { useMemo, useState } from 'react'
import { ClassicDetailModal } from '../components/ClassicDetailModal'
import { TimelineMonthBar } from '../components/TimelineMonthBar'
import { TimelineNavBar } from '../components/TimelineNavBar'
import { useEventDeepLink } from '../lib/eventLink'
import { pickCardReading } from '../lib/readingLevels'
import { useReadingPrefs } from '../lib/readingPrefs'
import {
  filterEventsForYearView,
  formatTimelineDate,
  yearHasMonthDensity,
} from '../lib/timelineDate'
import type { EraDetail, EraEvent, EraReading } from './types'

export function EraTimeline({
  headingId,
  year,
  setYear,
  events,
  colorFor,
  detailFor,
  readingFor,
  emptyHint,
  monthFilter = null,
  onMonthFilter,
}: {
  headingId: string
  year: number
  setYear: (y: number) => void
  events: EraEvent[]
  colorFor: (id: string) => string
  detailFor: (id: string) => EraDetail | undefined
  readingFor: (id: string) => EraReading | undefined
  emptyHint: string
  monthFilter?: number | null
  onMonthFilter?: (m: number | null) => void
}) {
  const { level } = useReadingPrefs()
  const [localMonth, setLocalMonth] = useState<number | null>(null)
  const activeMonth = monthFilter ?? localMonth
  const setMonth = onMonthFilter ?? setLocalMonth

  const [showAll, setShowAll] = useState(false)
  const [onlyCritical, setOnlyCritical] = useState(false)
  const { openId, openEventById, open, closeEvent } = useEventDeepLink({
    items: events,
    onJumpYear: setYear,
  })

  const visibleEvents = useMemo(
    () => (onlyCritical ? events.filter((e) => e.critical) : events),
    [events, onlyCritical],
  )

  const { dated, yearOnly } = useMemo(
    () => filterEventsForYearView({ events: visibleEvents, year, monthFilter: activeMonth }),
    [visibleEvents, year, activeMonth],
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

  const detail = openId ? detailFor(openId) : undefined
  const reading = openId ? readingFor(openId) : undefined
  const openEvent = openEventById(openId)

  return (
    <section className="panel timeline-panel panel--dock" aria-labelledby={headingId}>
      <header className="panel-header">
        <h2 id={headingId}>{year} 年大事</h2>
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

      {monthDense && onMonthFilter == null ? (
        <TimelineMonthBar
          year={year}
          events={events}
          monthFilter={activeMonth}
          onMonthFilter={setMonth}
        />
      ) : null}

      {eventCount > 0 ? (
        <>
          {dated.length > 0 ? (
            <ol className="timeline-list">
              {dated.map((e) => (
                <TimelineItem
                  key={e.id}
                  e={e}
                  level={level}
                  reading={readingFor(e.id)}
                  active
                  colorFor={colorFor}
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
                  <TimelineItem
                    key={e.id}
                    e={e}
                    level={level}
                    reading={readingFor(e.id)}
                    active
                    colorFor={colorFor}
                    onOpen={() => open(e.id)}
                  />
                ))}
              </ol>
            </>
          ) : null}
        </>
      ) : (
        <p className="empty-hint">
          {onlyCritical ? '此年無關鍵事變登錄。可按上方「下一大事」跳轉。' : emptyHint}
        </p>
      )}

      <h3 className="subhead">鄰近年表</h3>
      <ol className="timeline-list">
        {nearby.map(({ e }) => (
          <TimelineItem
            key={e.id}
            e={e}
            level={level}
            reading={readingFor(e.id)}
            colorFor={colorFor}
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

      {openEvent && detail ? (
        <ClassicDetailModal
          detail={{
            id: openEvent.id,
            year: openEvent.year,
            title: openEvent.title,
            causes: detail.causes,
            course: detail.course,
            keyFigures: detail.keyFigures,
            outcome: detail.outcome,
            classicQuote: reading?.quote ?? detail.brief,
            classicSource: reading?.source ?? openEvent.source,
            layers: reading?.layers ?? {
              elementary: detail.brief,
              secondary: detail.brief,
              university: detail.brief,
            },
            zhwikiUrl: detail.zhwikiUrl,
            entrySource: openEvent.source,
            disputed: openEvent.disputed,
            note: openEvent.note,
          }}
          onClose={closeEvent}
        />
      ) : null}
    </section>
  )
}

function TimelineItem({
  e,
  level,
  reading,
  active,
  colorFor,
  onJump,
  onOpen,
}: {
  e: EraEvent
  level: ReturnType<typeof useReadingPrefs>['level']
  reading?: EraReading
  active?: boolean
  colorFor: (id: string) => string
  onJump?: () => void
  onOpen: () => void
}) {
  const label = formatTimelineDate(e)
  const cardReading = pickCardReading(level, {
    desc: e.desc,
    layers: reading?.layers,
    classicQuote: reading?.quote,
    source: e.source,
    note: e.note,
  })
  const itemClass = [
    'timeline-item',
    active ? 'is-active' : '',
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
          title={`跳至 ${label}`}
        >
          {label}
        </button>
      ) : (
        <time className="timeline-year" dateTime={String(e.year)}>
          {label}
        </time>
      )}
      <div className="timeline-item__body">
        <div className="timeline-item__head">
          <button type="button" className="timeline-title-link" onClick={onOpen}>
            <strong>{e.title}</strong>
            <span className="timeline-title-link__hint">詳情</span>
          </button>
          <span className="timeline-item__badges">
            <span className="timeline-type">{labelType(e.type)}</span>
            {e.critical ? (
              <span className="timeline-critical-badge">關鍵事變</span>
            ) : null}
          </span>
        </div>
        <div className="timeline-factions">
          {e.factions.map((f) => (
            <span key={f} className="faction-chip" style={{ borderColor: colorFor(f) }}>
              <i style={{ background: colorFor(f) }} />
              {f}
            </span>
          ))}
        </div>
        <p>{cardReading.text}</p>
        {cardReading.quotePreview ? (
          <p className="person-quote">「{cardReading.quotePreview}」</p>
        ) : null}
        <p className="timeline-loc">{e.location}</p>
        {cardReading.showSource ? <p className="person-source">{e.source}</p> : null}
        {cardReading.showNote && e.note ? <p className="person-note">{e.note}</p> : null}
      </div>
    </li>
  )
}

function labelType(t: EraEvent['type']) {
  switch (t) {
    case 'war':
      return '戰'
    case 'politics':
      return '政'
    case 'succession':
      return '繼'
    default: {
      const _exhaustive: never = t
      return _exhaustive
    }
  }
}
