import { useMemo, useState } from 'react'
import { ClassicDetailModal } from '../../components/ClassicDetailModal'
import { TimelineMonthBar } from '../../components/TimelineMonthBar'
import { TimelineNavBar } from '../../components/TimelineNavBar'
import { useEventDeepLink } from '../../lib/eventLink'
import { pickCardReading } from '../../lib/readingLevels'
import { useReadingPrefs } from '../../lib/readingPrefs'
import timelineData from '../data/timeline.json'
import { SENGOKU_READING } from '../data/readingLayers'
import { sengokuTimelineDetailFor } from '../data/timelineDetails'
import { sengokuFactionColor } from '../lib/factionColors'
import {
  filterEventsForYearView,
  formatTimelineDate,
  yearHasMonthDensity,
} from '../../lib/timelineDate'
import { useSengokuYear } from '../state/SengokuYearContext'
import type { SengokuTimelineEvent } from '../types'

const events = timelineData as SengokuTimelineEvent[]

export function SengokuTimeline() {
  const { year, setYear, monthFilter, setMonthFilter } = useSengokuYear()
  const { level } = useReadingPrefs()
  const [showAll, setShowAll] = useState(false)
  const [onlyCritical, setOnlyCritical] = useState(false)
  const { openId, openEventById, open, closeEvent } = useEventDeepLink({
    items: events,
    onJumpYear: setYear,
  })

  const visibleEvents = useMemo(
    () => (onlyCritical ? events.filter((e) => e.critical) : events),
    [onlyCritical],
  )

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

  const detail = openId ? sengokuTimelineDetailFor(openId) : undefined
  const openEvent = openEventById(openId)

  return (
    <section className="panel timeline-panel panel--dock" aria-labelledby="sg-timeline-heading">
      <header className="panel-header">
        <h2 id="sg-timeline-heading">{year} 年大事</h2>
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

      {eventCount > 0 ? (
        <>
          {dated.length > 0 ? (
            <ol className="timeline-list">
              {dated.map((e) => (
                <TimelineItem
                  key={e.id}
                  e={e}
                  level={level}
                  active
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
                    active
                    onOpen={() => open(e.id)}
                  />
                ))}
              </ol>
            </>
          ) : null}
        </>
      ) : (
        <p className="empty-hint">
          {onlyCritical
            ? '此年無關鍵事變登錄。可按上方「下一大事」跳轉。'
            : '此年無登錄專條。試 1560（桶狹間）、1582（本能寺）、1600（關原）。'}
        </p>
      )}

      <h3 className="subhead">鄰近年表</h3>
      <ol className="timeline-list">
        {nearby.map(({ e }) => (
          <TimelineItem
            key={e.id}
            e={e}
            level={level}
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
            outcomeSource: detail.outcomeSource,
            classicQuote:
              SENGOKU_READING[openEvent.id]?.quote ?? detail.brief,
            classicSource:
              SENGOKU_READING[openEvent.id]?.source ??
              '日本史通說整理，非逐字引文',
            layers: SENGOKU_READING[openEvent.id]?.layers ?? {
              elementary: detail.brief,
              secondary: detail.brief,
              university: detail.brief,
            },
            zhwikiUrl: detail.zhwikiUrl,
            furtherReading: detail.furtherReading,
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
  active,
  onJump,
  onOpen,
}: {
  e: SengokuTimelineEvent
  level: ReturnType<typeof useReadingPrefs>['level']
  active?: boolean
  onJump?: () => void
  onOpen: () => void
}) {
  const label = formatTimelineDate(e)
  const reading = pickCardReading(level, {
    desc: e.desc,
    layers: SENGOKU_READING[e.id]?.layers,
    classicQuote: SENGOKU_READING[e.id]?.quote,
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
            <span
              key={f}
              className="faction-chip"
              style={{ borderColor: sengokuFactionColor(f) }}
            >
              <i style={{ background: sengokuFactionColor(f) }} />
              {f}
            </span>
          ))}
        </div>
        <p>{reading.text}</p>
        {reading.quotePreview ? (
          <p className="person-quote">「{reading.quotePreview}」</p>
        ) : null}
        <p className="timeline-loc">{e.location}</p>
        {reading.showSource ? <p className="person-source">{e.source}</p> : null}
        {reading.showNote && e.note ? <p className="person-note">{e.note}</p> : null}
      </div>
    </li>
  )
}

function labelType(t: SengokuTimelineEvent['type']) {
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
