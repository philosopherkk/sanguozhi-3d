import { useMemo } from 'react'
import { ScrubberSparkline } from '../../components/ScrubberSparkline'
import { buildControlSparkline } from '../../lib/scrubberSparkline'
import { layoutTicks } from '../../lib/tickCollisions'
import { usePersistedOpen } from '../../lib/usePersistedOpen'
import { useTrackWidth } from '../../lib/useTrackWidth'
import {
  formatZhouMonth,
  LATE_FROM,
  LATE_STAGES,
  lateStageIndex,
} from '../data/lateStages'
import { ZHOU_SNAPSHOTS, zhouTerritoryStats } from '../data/territoryControl'
import { formatZhouYear } from '../lib/formatYear'
import { zhouFactionColor, zhouFactionName } from '../lib/factionColors'
import { useZhouYear } from '../state/ZhouYearContext'

const TICKS: { year: number; label: string }[] = [
  { year: -770, label: '東遷' },
  { year: -632, label: '城濮' },
  { year: -453, label: '分晉' },
  { year: -341, label: '馬陵' },
  { year: -260, label: '長平' },
  { year: -221, label: '統一' },
]

export function ZhouYearScrubber() {
  const {
    year,
    month,
    setYear,
    setLateStage,
    yearMin,
    yearMax,
    territoryYear,
    snapshot,
    lateStage,
  } = useZhouYear()
  const stageIndex =
    year >= LATE_FROM ? lateStageIndex(year, month) : 0
  const stage = LATE_STAGES[stageIndex]
  const onStage =
    lateStage != null && lateStage.year === year && lateStage.month === month
  const { ref: ticksRef, width: ticksWidth } = useTrackWidth<HTMLDivElement>()
  const [noteOpen, setNoteOpen] = usePersistedOpen('zhou-territory-note', false)
  // 疆域佔比觸發圖：快照的 control 欄是空的，色塊幾何在 ranges，
  // 故用面積加權統計（zhouTerritoryStats）換算佔比。
  const sparkData = useMemo(
    () =>
      buildControlSparkline({
        snapshots: ZHOU_SNAPSHOTS.map((s) => ({
          year: s.year,
          shares: Object.fromEntries(
            zhouTerritoryStats(s.ranges).map((r) => [r.faction, r.percent]),
          ),
        })),
        yearMin,
        yearMax,
        colorFor: (id) => zhouFactionColor(id),
        nameFor: (id) => zhouFactionName(id),
      }),
    [yearMin, yearMax],
  )
  const laid = layoutTicks(TICKS, yearMin, yearMax, year, ticksWidth)

  return (
    <div className="year-scrubber" role="group" aria-label="春秋戰國年份">
      <div className="year-scrubber__meta">
        <span>
          年表 · 疆域採 {formatZhouYear(territoryYear)}（{snapshot.label}）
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
        formatYear={formatZhouYear}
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
            title={`${formatZhouYear(t.year)} ${t.label ?? ''}`}
          >
            <span
              className={
                t.showYear
                  ? 'year-scrubber__tick-year'
                  : 'year-scrubber__tick-dot'
              }
              style={t.faint ? { opacity: 0.25 } : undefined}
            >
              {t.showYear ? formatZhouYear(t.year) : t.showDot ? '·' : ''}
            </span>
            {t.showLabel && t.label ? (
              <span className="year-scrubber__tick-label">{t.label}</span>
            ) : null}
          </button>
        ))}
      </div>

      {noteOpen ? <p className="year-scrubber__note">{snapshot.note}</p> : null}

      {year >= LATE_FROM ? (
        <div className="late-stage-bar" aria-label="戰國尾逐段">
          <div className="late-stage-bar__meta">
            <span>
              戰國尾逐段 · {formatZhouYear(stage.year)}
              {formatZhouMonth(stage.month)} · {stage.label}
              {stage.monthDisputed ? '（月份未載於史）' : '（九月見《白起列傳》）'}
            </span>
          </div>
          <input
            type="range"
            className="year-scrubber__range"
            min={0}
            max={LATE_STAGES.length - 1}
            step={1}
            value={stageIndex}
            onChange={(event) => setLateStage(Number(event.target.value))}
            aria-label="戰國尾月份階段"
          />
          <div className="late-stage-bar__row">
            {LATE_STAGES.map((item, index) => (
              <button
                key={item.id}
                type="button"
                className={index === stageIndex ? 'is-active' : undefined}
                onClick={() => setLateStage(index)}
              >
                {formatZhouMonth(item.month)}
                <small>{item.label}</small>
              </button>
            ))}
          </div>
          <p className="year-scrubber__note">
            {onStage
              ? stage.note
              : `色塊沿用${formatZhouYear(stage.year)}${formatZhouMonth(stage.month)}。這一年沒有另開行軍，點上方月份才顯示該段路線。`}
            {' '}
            出處：{stage.source}
          </p>
        </div>
      ) : (
        <p className="late-stage-bar__jump">
          <button type="button" onClick={() => setYear(LATE_FROM)}>
            打開戰國尾逐段（前284起）
          </button>
        </p>
      )}
    </div>
  )
}
