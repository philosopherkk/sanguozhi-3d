import type { ReactNode } from 'react'
import { useMemo } from 'react'
import { EraAppHeader } from '../../components/EraAppHeader'
import { layoutTicks } from '../../lib/tickCollisions'
import {
  buildControlSparkline,
  countsFromControl,
} from '../../lib/scrubberSparkline'
import { useTrackWidth } from '../../lib/useTrackWidth'
import { EraBar } from '../../components/EraBar'
import { ScrubberSparkline } from '../../components/ScrubberSparkline'
import {
  BAKUMATSU_KEY_YEARS,
  bakumatsuControlForYear,
} from '../data/territory'
import { BAKUMATSU_FACTIONS } from '../types'
import { useBakumatsuYear } from '../state/BakumatsuYearContext'

function nengo(year: number): string | null {
  if (year === 1853) return '嘉永六年'
  if (year === 1866) return '慶應二年'
  if (year === 1867) return '慶應三年'
  if (year === 1868) return '明治元年'
  if (year === 1869) return '明治二年'
  if (year >= 1854 && year <= 1859) return '安政'
  if (year === 1860) return '萬延'
  if (year >= 1861 && year <= 1863) return '文久'
  if (year === 1864) return '元治'
  if (year === 1865) return '慶應'
  return null
}

const TICK: Record<number, string> = {
  1853: '黑船',
  1866: '長州',
  1867: '奉還',
  1868: '戊辰',
  1869: '箱館',
}

export function BakumatsuHeader() {
  const { year, month, playing, togglePlay, step, yearMin, yearMax } =
    useBakumatsuYear()
  const era = nengo(year)
  const atStart = year <= yearMin && (month == null || month <= 1)
  const atEnd = year >= yearMax && (month == null || month >= 12)
  return (
    <EraAppHeader
      title="幕末"
      subtitle="江戶末年 · 1853–1868"
      yearLabel={String(year)}
      monthLabel={month != null ? `${month}月` : null}
      nengo={era}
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

export function BakumatsuYearScrubber() {
  const { year, month, setYear, setMonth, yearMin, yearMax, territoryYear } =
    useBakumatsuYear()
  const { ref: ticksRef, width: ticksWidth } = useTrackWidth<HTMLDivElement>()
  // 疆域佔比觸發圖：按控制鍵數計各勢力佔比。
  const sparkData = useMemo(
    () =>
      buildControlSparkline({
        snapshots: BAKUMATSU_KEY_YEARS.map((y) => ({
          year: y,
          shares: countsFromControl(bakumatsuControlForYear(y)),
        })),
        yearMin,
        yearMax,
        colorFor: (id) =>
          BAKUMATSU_FACTIONS.find((f) => f.id === id)?.color ?? '#8a8478',
        nameFor: (id) => BAKUMATSU_FACTIONS.find((f) => f.id === id)?.name ?? id,
      }),
    [yearMin, yearMax],
  )
  const laid = layoutTicks(
    BAKUMATSU_KEY_YEARS.filter((y) => y >= yearMin && y <= yearMax).map((y) => ({
      year: y,
      label: TICK[y],
    })),
    yearMin,
    yearMax,
    territoryYear,
    ticksWidth,
  )
  return (
    <div className="year-scrubber year-scrubber--compact" role="group" aria-label="幕末年份">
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
        aria-valuetext={month == null ? `${year} 年` : `${year} 年 ${month} 月`}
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
            style={{
              left: `${t.pct}%`,
              opacity: t.faint ? 0.25 : undefined,
            }}
            onClick={() => setYear(t.year)}
          >
            <span
              className={
                t.showYear ? 'year-scrubber__tick-year' : 'year-scrubber__tick-dot'
              }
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

export function BakumatsuFrame({ children }: { children: ReactNode }) {
  return (
    <>
      <BakumatsuHeader />
      <EraBar />
      <BakumatsuYearScrubber />
      {children}
    </>
  )
}
