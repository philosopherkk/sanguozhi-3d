import { useMemo } from 'react'
import { ScrubberSparkline } from '../../components/ScrubberSparkline'
import { buildControlSparkline } from '../../lib/scrubberSparkline'
import { layoutTicks } from '../../lib/tickCollisions'
import { usePersistedOpen } from '../../lib/usePersistedOpen'
import { useTrackWidth } from '../../lib/useTrackWidth'
import {
  QINHAN_SNAPSHOTS,
  qinHanTerritoryStats,
} from '../data/territoryControl'
import { formatQinHanYear } from '../lib/formatYear'
import {
  qinHanFactionColor,
  qinHanFactionName,
} from '../lib/factionColors'
import { useQinHanYear } from '../state/QinHanYearContext'

const TICKS: { year: number; label: string }[] = [
  { year: -221, label: '郡縣' },
  { year: -209, label: '陳勝' },
  { year: -202, label: '垓下' },
  { year: -119, label: '漠北' },
  { year: 23, label: '昆陽' },
  { year: 183, label: '黃巾前' },
]

export function QinHanYearScrubber() {
  const { year, setYear, yearMin, yearMax, territoryYear, snapshot } =
    useQinHanYear()
  const { ref: ticksRef, width: ticksWidth } = useTrackWidth<HTMLDivElement>()
  const [noteOpen, setNoteOpen] = usePersistedOpen('qinhan-territory-note', false)
  // 疆域佔比觸發圖：快照的 control 欄是空的，色塊幾何在 ranges，
  // 故用面積加權統計（qinHanTerritoryStats）換算佔比。
  const sparkData = useMemo(
    () =>
      buildControlSparkline({
        snapshots: QINHAN_SNAPSHOTS.map((s) => ({
          year: s.year,
          shares: Object.fromEntries(
            qinHanTerritoryStats(s.ranges).map((r) => [r.faction, r.percent]),
          ),
        })),
        yearMin,
        yearMax,
        colorFor: (id) => qinHanFactionColor(id),
        nameFor: (id) => qinHanFactionName(id),
      }),
    [yearMin, yearMax],
  )
  const laid = layoutTicks(TICKS, yearMin, yearMax, year, ticksWidth)

  return (
    <div className="year-scrubber" role="group" aria-label="秦漢年份">
      <div className="year-scrubber__meta">
        <span>
          年表 · 疆域採 {formatQinHanYear(territoryYear)}（{snapshot.label}）
        </span>
        <div className="year-scrubber__meta-actions">
          <span className="year-scrubber__hint">拖曳或點刻度跳年</span>
          <button
            type="button"
            className="year-scrubber__note-toggle"
            aria-expanded={noteOpen}
            onClick={() => setNoteOpen((v) => !v)}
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
        formatYear={formatQinHanYear}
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
        aria-label="選擇年份"
      />

      <div ref={ticksRef} className="year-scrubber__ticks">
        {laid.map((t) => (
          <button
            key={t.year}
            type="button"
            className={
              (t.year === year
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
            title={`${formatQinHanYear(t.year)} ${t.label ?? ''}`}
          >
            <span
              className={
                t.showYear
                  ? 'year-scrubber__tick-year'
                  : 'year-scrubber__tick-dot'
              }
              style={t.faint ? { opacity: 0.25 } : undefined}
            >
              {t.showYear ? formatQinHanYear(t.year) : t.showDot ? '·' : ''}
            </span>
            {t.showLabel && t.label ? (
              <span className="year-scrubber__tick-label">{t.label}</span>
            ) : null}
          </button>
        ))}
      </div>

      {noteOpen ? <p className="year-scrubber__note">{snapshot.note}</p> : null}
    </div>
  )
}
