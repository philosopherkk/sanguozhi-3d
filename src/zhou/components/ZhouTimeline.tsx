import { useMemo, useState } from 'react'
import { ClassicDetailModal } from '../../components/ClassicDetailModal'
import { TimelineNavBar } from '../../components/TimelineNavBar'
import { useEventDeepLink } from '../../lib/eventLink'
import { pickCardReading } from '../../lib/readingLevels'
import { useReadingPrefs } from '../../lib/readingPrefs'
import { zhouFactionColor } from '../lib/factionColors'
import { formatZhouYear } from '../lib/formatYear'
import { ZHOU_TIMELINE, type ZhouTimelineEvent } from '../data/timeline'
import { useZhouYear } from '../state/ZhouYearContext'
import type { ZhouEventType } from '../types'

export function ZhouTimeline() {
  const { year, setYear, yearMin, yearMax } = useZhouYear()
  const { level } = useReadingPrefs()
  const [showAll, setShowAll] = useState(false)
  const [onlyCritical, setOnlyCritical] = useState(false)

  const eraEvents = useMemo(
    () =>
      ZHOU_TIMELINE.filter(
        (e) =>
          e.year >= yearMin &&
          e.year <= yearMax &&
          (!onlyCritical || e.critical),
      ),
    [yearMin, yearMax, onlyCritical],
  )

  const allInRange = useMemo(
    () => ZHOU_TIMELINE.filter((e) => e.year >= yearMin && e.year <= yearMax),
    [yearMin, yearMax],
  )
  const { openId, openEventById, open, closeEvent } = useEventDeepLink({
    items: allInRange,
    onJumpYear: setYear,
  })

  const yearEvents = useMemo(
    () => eraEvents.filter((e) => e.year === year),
    [eraEvents, year],
  )

  const nearby = useMemo(() => {
    return eraEvents
      .filter((e) => e.year !== year)
      .map((e) => ({ e, dist: Math.abs(e.year - year) }))
      .sort((a, b) => a.dist - b.dist || a.e.year - b.e.year)
      .slice(0, showAll ? eraEvents.length : 6)
  }, [eraEvents, year, showAll])

  const openEvent = openEventById(openId)

  return (
    <section
      className="panel timeline-panel panel--dock"
      aria-labelledby="zhou-timeline-heading"
    >
      <header className="panel-header">
        <h2 id="zhou-timeline-heading">{formatZhouYear(year)} 年大事</h2>
        <p className="panel-sub">
          {yearEvents.length
            ? `本年 ${yearEvents.length} 事 · 點標題可深入`
            : '本年無專條——點鄰近年份可跳轉'}
        </p>
      </header>

      <TimelineNavBar
        items={allInRange}
        year={year}
        onJumpYear={setYear}
        onlyCritical={onlyCritical}
        onToggleCritical={setOnlyCritical}
        formatYear={formatZhouYear}
      />

      {yearEvents.length === 0 ? (
        <p className="empty-hint">
          {onlyCritical
            ? '此年無關鍵事變登錄。可按上方「下一大事」跳轉。'
            : '此年無登錄專條。試前656（召陵）、前632（城濮）、前284（樂毅）、前260（長平）。'}
        </p>
      ) : (
        <ol className="timeline-list">
          {yearEvents.map((e) => (
            <TimelineItem
              key={e.id}
              e={e}
              level={level}
              active
              onOpen={() => open(e.id)}
            />
          ))}
        </ol>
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
        {showAll ? '收起年表' : `顯示更多（共 ${eraEvents.length} 條）`}
      </button>

      {openEvent ? (
        <ClassicDetailModal
          detail={{
            id: openEvent.id,
            year: openEvent.year,
            yearLabel: formatZhouYear(openEvent.year),
            title: openEvent.title,
            causes: openEvent.causes,
            course: openEvent.course,
            keyFigures: openEvent.keyFigures,
            outcome: openEvent.outcome,
            outcomeSource: openEvent.outcomeSource,
            classicQuote: openEvent.classicQuote,
            classicSource: openEvent.classicSource,
            quoteHeading: openEvent.paraphrase ? '意譯' : '典籍原文',
            layers: openEvent.layers,
            zhwikiUrl: openEvent.zhwikiUrl,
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
  e: ZhouTimelineEvent
  level: ReturnType<typeof useReadingPrefs>['level']
  active?: boolean
  onJump?: () => void
  onOpen: () => void
}) {
  const label = formatZhouYear(e.year)
  const reading = pickCardReading(level, {
    desc: e.desc,
    layers: e.layers,
    classicQuote: e.classicQuote,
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
          title={`跳至 ${label} 年`}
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
              style={{ borderColor: zhouFactionColor(f) }}
            >
              <i style={{ background: zhouFactionColor(f) }} />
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

function labelType(t: ZhouEventType): string {
  switch (t) {
    case 'war':
      return '戰'
    case 'politics':
      return '政'
    default: {
      const _exhaustive: never = t
      return _exhaustive
    }
  }
}
