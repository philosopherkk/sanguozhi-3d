import { useSengokuYear } from '../state/SengokuYearContext'
import { SENGOKU_KEY_YEARS } from '../data/territoryControl'
import timelineData from '../data/timeline.json'
import { TimelineMonthBar } from '../../components/TimelineMonthBar'
import { yearHasMonthDensity } from '../../lib/timelineDate'
import { layoutTicks } from '../../lib/tickCollisions'
import { useTrackWidth } from '../../lib/useTrackWidth'
import type { SengokuTimelineEvent } from '../types'

const timelineEvents = timelineData as SengokuTimelineEvent[]

const ERA: Record<number, string> = {
  1467: '應仁',
  1550: '天文',
  1560: '桶狹間',
  1573: '室町終',
}

const SCRUB_YEARS = SENGOKU_KEY_YEARS.filter((y) => y <= 1572)

export function SengokuYearScrubber() {
  const { year, setYear, yearMin, yearMax, territoryYear, monthFilter, setMonthFilter } =
    useSengokuYear()
  const monthDense = yearHasMonthDensity(timelineEvents, year)
  const { ref: ticksRef, width: ticksWidth } = useTrackWidth<HTMLDivElement>()
  const laid = layoutTicks(
    SCRUB_YEARS.map((y) => ({ year: y, label: ERA[y] })),
    yearMin,
    yearMax,
    territoryYear,
    ticksWidth,
  )

  return (
    <div className="year-scrubber year-scrubber--compact" role="group" aria-label="戰國年份">
      <input
        type="range"
        className="year-scrubber__range"
        min={yearMin}
        max={yearMax}
        step={1}
        value={year}
        onChange={(e) => setYear(Number(e.target.value))}
        aria-valuetext={`${year} 年`}
      />
      {monthDense ? (
        <TimelineMonthBar
          year={year}
          events={timelineEvents}
          monthFilter={monthFilter}
          onMonthFilter={setMonthFilter}
          compact
        />
      ) : null}
      <div ref={ticksRef} className="year-scrubber__ticks">
        {laid.map((t) => (
          <button
            key={t.year}
            type="button"
            className={
              (territoryYear === t.year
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
    </div>
  )
}
