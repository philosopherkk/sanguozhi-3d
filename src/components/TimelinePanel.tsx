import { useMemo, useState } from 'react'
import battlesData from '../data/battles.json'
import { READING_LAYERS } from '../data/readingLayers'
import timelineData from '../data/timeline.json'
import { timelineDetailFor } from '../data/timelineDetails'
import { ClassicDetailModal } from './ClassicDetailModal'
import { TimelineMonthBar } from './TimelineMonthBar'
import { TimelineNavBar } from './TimelineNavBar'
import { useEventDeepLink } from '../lib/eventLink'
import { factionColor } from '../lib/factionColors'
import { pickCardReading } from '../lib/readingLevels'
import { useReadingPrefs } from '../lib/readingPrefs'
import {
  filterEventsForYearView,
  formatTimelineDate,
  yearHasMonthDensity,
} from '../lib/timelineDate'
import { useYear } from '../state/YearContext'
import type { TimelineEvent } from '../types/data'

const events = timelineData as TimelineEvent[]
const battles = battlesData as import('../types/data').Battle[]

export function TimelinePanel({
  compact = false,
  rail = false,
}: {
  compact?: boolean
  rail?: boolean
}) {
  const { year, setYear, monthFilter, setMonthFilter } = useYear()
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
    () =>
      filterEventsForYearView({
        events: visibleEvents,
        year,
        monthFilter,
      }),
    [visibleEvents, year, monthFilter],
  )
  const yearBattles = useMemo(() => {
    let list = battles.filter((b) => b.year === year)
    if (monthFilter != null) {
      list = list.filter(
        (b) =>
          b.month == null ||
          (b.datePrecision ?? (b.month != null ? 'month' : 'year')) === 'year' ||
          b.month === monthFilter,
      )
    }
    return list
  }, [year, monthFilter])

  const eventCount = dated.length + yearOnly.length
  const monthDense = yearHasMonthDensity(events, year)

  const nearby = useMemo(() => {
    return visibleEvents
      .filter((e) => e.year !== year)
      .map((e) => ({ e, dist: Math.abs(e.year - year) }))
      .sort((a, b) => a.dist - b.dist || a.e.year - b.e.year)
      .slice(0, showAll ? visibleEvents.length : rail ? 4 : 6)
  }, [visibleEvents, year, showAll, rail])

  const nearbyJumpYears = useMemo(() => {
    const years: number[] = []
    const seen = new Set<number>()
    for (const { e } of nearby) {
      if (seen.has(e.year)) continue
      seen.add(e.year)
      years.push(e.year)
      if (years.length >= 4) break
    }
    return years
  }, [nearby])

  const detail = openId ? timelineDetailFor(openId) : undefined
  const openEvent = openEventById(openId)

  const className = [
    'panel',
    'timeline-panel',
    compact || rail ? 'panel--dock' : '',
    rail ? 'panel--rail' : '',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <section className={className} aria-labelledby="timeline-heading">
      <header className="panel-header">
        <h2 id="timeline-heading">{year} 年大事</h2>
        <p className="panel-sub">
          {eventCount || yearBattles.length
            ? `本年 ${eventCount} 事${yearBattles.length ? ` · ${yearBattles.length} 役` : ''}${monthDense ? ' · 可逐月篩選' : ''} · 點標題可深入`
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

      {eventCount === 0 && yearBattles.length === 0 ? (
        <p className="empty-hint">
          {onlyCritical ? '此年無關鍵事變登錄。' : '此年無登錄專條。'}
          {nearbyJumpYears.length > 0 ? (
            <>
              {' '}
              試跳轉{' '}
              {nearbyJumpYears.map((y, i) => (
                <span key={y}>
                  {i > 0 ? '、' : ''}
                  <button
                    type="button"
                    className="timeline-year timeline-year--btn"
                    onClick={() => setYear(y)}
                    title={`跳至 ${y} 年`}
                  >
                    {y}
                  </button>
                </span>
              ))}
              年。
            </>
          ) : null}
        </p>
      ) : null}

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

      {yearBattles.length > 0 ? (
        <>
          <h3 className="subhead">本年戰役</h3>
          <ul className="battle-list">
            {yearBattles.map((b) => (
              <li key={b.id} className="battle-card is-active">
                <strong>
                  {formatTimelineDate(b)} · {b.name}
                </strong>
                <p>
                  <span style={{ color: factionColor(b.attacker) }}>
                    {b.attacker}
                  </span>
                  {' → '}
                  <span style={{ color: factionColor(b.defender) }}>
                    {b.defender}
                  </span>
                  ：{b.result}
                </p>
                {b.quote ? <p className="battle-quote">「{b.quote}」</p> : null}
                <p className="person-source">{b.source}</p>
              </li>
            ))}
          </ul>
        </>
      ) : null}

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
              READING_LAYERS[openEvent.id]?.quote ?? detail.classicQuote,
            classicSource: detail.classicSource,
            layers: READING_LAYERS[openEvent.id]?.layers ?? {
              elementary: detail.modernParaphrase,
              secondary: detail.modernParaphrase,
              university: detail.modernParaphrase,
            },
            zhwikiUrl: detail.zhwikiUrl,
            furtherReading: detail.furtherReading,
            entrySource: detail.source,
            disputed: detail.disputed,
            note: detail.note,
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
  e: TimelineEvent
  level: ReturnType<typeof useReadingPrefs>['level']
  active?: boolean
  onJump?: () => void
  onOpen: () => void
}) {
  const label = formatTimelineDate(e)
  const reading = pickCardReading(level, {
    desc: e.desc,
    layers: READING_LAYERS[e.id]?.layers,
    classicQuote: READING_LAYERS[e.id]?.quote,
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
              style={{ borderColor: factionColor(f) }}
            >
              <i style={{ background: factionColor(f) }} />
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

function labelType(t: TimelineEvent['type']) {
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
