import { useMemo } from 'react'
import {
  TERRITORY_KEY_YEARS,
  TERRITORY_NOTE,
  controlForYear,
} from '../data/territoryControl'
import timelineData from '../data/timeline.json'
import { TimelineMonthBar } from './TimelineMonthBar'
import { ScrubberSparkline } from './ScrubberSparkline'
import { buildControlSparkline } from '../lib/scrubberSparkline'
import { territoryStatsForControl } from '../lib/territoryStats'
import { factionColor, factionName } from '../lib/factionColors'
import type { FactionId } from '../types/data'
import { usePersistedOpen } from '../lib/usePersistedOpen'
import { yearHasMonthDensity } from '../lib/timelineDate'
import { layoutTicks } from '../lib/tickCollisions'
import { useTrackWidth } from '../lib/useTrackWidth'
import { useYear } from '../state/YearContext'
import type { TimelineEvent } from '../types/data'

const timelineEvents = timelineData as TimelineEvent[]

const SNAP_LABELS: Partial<Record<number, string>> = {
  184: '黃巾',
  190: '討董',
  200: '官渡',
  208: '赤壁',
  215: '合肥',
  219: '漢中',
  222: '夷陵',
  234: '五丈原',
  249: '高平陵',
  263: '滅蜀',
  265: '西晉',
  280: '滅吳',
}

export function YearScrubber() {
  const { year, setYear, yearMin, yearMax, territoryYear, monthFilter, setMonthFilter } =
    useYear()
  const [noteOpen, setNoteOpen] = usePersistedOpen('territory-note', false)
  const snapLabel = SNAP_LABELS[territoryYear]
  const monthDense = yearHasMonthDensity(timelineEvents, year)
  const { ref: ticksRef, width: ticksWidth } = useTrackWidth<HTMLDivElement>()
  // 疆域佔比觸發圖：按面積加權（territoryStatsForControl），不是區數。
  const sparkData = useMemo(
    () =>
      buildControlSparkline({
        snapshots: TERRITORY_KEY_YEARS.map((y) => ({
          year: y,
          shares: Object.fromEntries(
            territoryStatsForControl(controlForYear(y)).map((s) => [
              s.faction,
              s.percent,
            ]),
          ),
        })),
        yearMin,
        yearMax,
        colorFor: (id) => factionColor(id as FactionId),
        nameFor: (id) => factionName(id as FactionId),
      }),
    [yearMin, yearMax],
  )
  const laid = layoutTicks(
    TERRITORY_KEY_YEARS.map((y) => ({ year: y, label: SNAP_LABELS[y] })),
    yearMin,
    yearMax,
    territoryYear,
    ticksWidth,
  )

  return (
    <div className="year-scrubber" role="group" aria-label="年代滑桿">
      <div className="year-scrubber__meta">
        <span>
          年表 · 疆域採 {territoryYear}
          {snapLabel ? `（${snapLabel}）` : ''}
        </span>
        <div className="year-scrubber__meta-actions">
          <span className="year-scrubber__hint">拖曳或點刻度跳年</span>
          <button
            type="button"
            className="year-scrubber__note-toggle"
            aria-expanded={noteOpen}
            aria-controls="territory-note-body"
            onClick={() => setNoteOpen((value) => !value)}
          >
            {noteOpen ? '收起說明 ▴' : '疆域說明 ▾'}
          </button>
        </div>
      </div>

      <ScrubberSparkline
        data={sparkData}
        yearMin={yearMin}
        yearMax={yearMax}
        year={year}
        onSelectYear={setYear}
      />
      <input
        type="range"
        className="year-scrubber__range"
        min={yearMin}
        max={yearMax}
        step={1}
        value={year}
        onChange={(e) => setYear(Number(e.target.value))}
        aria-valuemin={yearMin}
        aria-valuemax={yearMax}
        aria-valuenow={year}
        aria-label="選擇公元年"
      />

      <div ref={ticksRef} className="year-scrubber__ticks">
        {laid.map((t) => (
          <button
            key={t.year}
            type="button"
            className={
              (t.year === territoryYear
                ? 'year-scrubber__tick is-active'
                : 'year-scrubber__tick') +
              (t.pct <= 4
                ? ' year-scrubber__tick--start'
                : t.pct >= 96
                  ? ' year-scrubber__tick--end'
                  : '')
            }
            style={{ left: `${t.pct}%` }}
            onClick={() => setYear(t.year)}
            title={`${t.year}${t.label ? ` ${t.label}` : ''}`}
          >
            <span
              className={
                t.showYear
                  ? 'year-scrubber__tick-year'
                  : 'year-scrubber__tick-dot'
              }
              style={t.faint ? { opacity: 0.25 } : undefined}
            >
              {t.showYear ? t.year : t.showDot ? '·' : ''}
            </span>
            {t.showLabel && t.label ? (
              <span className="year-scrubber__tick-label">{t.label}</span>
            ) : null}
          </button>
        ))}
      </div>

      {monthDense ? (
        <TimelineMonthBar
          year={year}
          events={timelineEvents}
          monthFilter={monthFilter}
          onMonthFilter={setMonthFilter}
          compact
        />
      ) : null}

      {noteOpen ? (
        <p className="year-scrubber__note" id="territory-note-body">
          {TERRITORY_NOTE}
        </p>
      ) : null}
    </div>
  )
}
