import { useMemo } from 'react'
import { ChengyuPanel } from '../chengyu/components/ChengyuPanel'
import { localesForChinaTrack } from '../chengyu/lib/filterByYear'
import { AppSideRail } from '../components/AppSideRail'
import { CollapsibleAppFooter } from '../components/CollapsibleAppFooter'
import { EraAppHeader } from '../components/EraAppHeader'
import { EraBar } from '../components/EraBar'
import { ScrubberSparkline } from '../components/ScrubberSparkline'
import { buildControlSparkline, countsFromControl } from '../lib/scrubberSparkline'
import { imperialFactionColor, imperialFactionName } from './lib/factionColor'
import { layoutTicks } from '../lib/tickCollisions'
import { useTrackWidth } from '../lib/useTrackWidth'
import { ImperialMapStage } from './components/ImperialMapStage'
import { ImperialPeople } from './components/ImperialPeople'
import { ImperialTimeline } from './components/ImperialTimeline'
import { ImperialSelectionProvider } from './state/ImperialSelectionContext'
import { ImperialYearProvider, useImperialYear } from './state/ImperialYearContext'
import type { ImperialPack } from './types'

function ImperialScrubber() {
  const { pack, year, month, setYear, setMonth, yearMin, yearMax } = useImperialYear()
  const { ref: ticksRef, width: ticksWidth } = useTrackWidth<HTMLDivElement>()
  const sparkData = useMemo(
    () =>
      buildControlSparkline({
        snapshots: pack.snapshots.map((s) => ({
          year: s.year,
          shares: countsFromControl(s.control),
        })),
        yearMin,
        yearMax,
        colorFor: (id) => imperialFactionColor(pack, id),
        nameFor: (id) => imperialFactionName(pack, id),
      }),
    [pack, yearMin, yearMax],
  )
  const ticks = layoutTicks(
    pack.ticks.map((t) => ({ year: t.year, label: t.label })),
    yearMin,
    yearMax,
    year,
    ticksWidth,
  )
  return (
    <div
      className="year-scrubber year-scrubber--compact"
      role="group"
      aria-label="年份滑桿"
    >
      <div className="year-scrubber__meta">
        <span>年表 · {pack.title}</span>
        <span className="year-scrubber__hint">拖曳或點刻度跳年</span>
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
        value={year}
        onChange={(e) => setYear(Number(e.target.value))}
      />
      {month != null ? (
        <div className="year-scrubber__months">
          <span>逐月</span>
          <input
            type="range"
            min={1}
            max={12}
            step={1}
            value={month}
            aria-label="選擇月份"
            aria-valuetext={`${month} 月`}
            onChange={(e) => setMonth(Number(e.target.value))}
          />
          <span>{month}月</span>
        </div>
      ) : null}
      <div ref={ticksRef} className="year-scrubber__ticks">
        {ticks.map((t) => (
          <button
            key={t.year}
            type="button"
            className={
              (year === t.year ? 'year-scrubber__tick is-active' : 'year-scrubber__tick') +
              (t.pct <= 4
                ? ' year-scrubber__tick--start'
                : t.pct >= 96
                  ? ' year-scrubber__tick--end'
                  : '')
            }
            style={{ left: `${t.pct}%` }}
            title={`${t.year} ${t.label}`}
            onClick={() => setYear(t.year)}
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
            {t.showLabel ? (
              <span className="year-scrubber__tick-label">{t.label}</span>
            ) : null}
          </button>
        ))}
      </div>
    </div>
  )
}

function ImperialHeader() {
  const { pack, year, month, step, playing, togglePlay, yearMin, yearMax } =
    useImperialYear()
  const atStart = year <= yearMin && (month == null || month <= 1)
  const atEnd = year >= yearMax && (month == null || month >= 12)
  return (
    <EraAppHeader
      title={pack.title}
      subtitle={pack.tag}
      yearLabel={String(year)}
      monthLabel={month != null ? `${month}月` : null}
      onStepPrev={() => step(-1)}
      onStepNext={() => step(1)}
      disablePrev={atStart}
      disableNext={atEnd}
      prevLabel={month == null ? '上一年' : '上一月'}
      nextLabel={month == null ? '下一年' : '下一月'}
      playing={playing}
      onTogglePlay={togglePlay}
    />
  )
}

function ImperialMain() {
  const { year, setYear, yearMin, yearMax } = useImperialYear()
  return (
    <div className="app-shell__main app-shell__main--map-side">
      <ImperialMapStage />
      {/* 本殼層承十個時代 pack（隋唐至新中國），全部屬中國軌，故成語取 zh＋shared。 */}
      <AppSideRail
        storageKey="imperial-side-rail"
        year={year}
        events={<ImperialTimeline />}
        people={<ImperialPeople />}
        chengyu={
          <ChengyuPanel
            year={year}
            yearMin={yearMin}
            yearMax={yearMax}
            locales={localesForChinaTrack()}
            onJumpYear={setYear}
          />
        }
      />
    </div>
  )
}

function ImperialBody() {
  const { pack } = useImperialYear()
  return (
    <div className="app-shell app-shell--imperial">
      <ImperialHeader />
      <EraBar />
      <ImperialScrubber />
      <ImperialMain />
      <CollapsibleAppFooter>
        <p>{pack.footer}</p>
      </CollapsibleAppFooter>
    </div>
  )
}

export function ImperialApp({ pack }: { pack: ImperialPack }) {
  return (
    <ImperialYearProvider pack={pack}>
      <ImperialSelectionProvider>
        <ImperialBody />
      </ImperialSelectionProvider>
    </ImperialYearProvider>
  )
}
