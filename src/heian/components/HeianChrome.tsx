import type { ReactNode } from 'react'
import { useMemo } from 'react'
import { EraAppHeader } from '../../components/EraAppHeader'
import { EraBar } from '../../components/EraBar'
import { ScrubberSparkline } from '../../components/ScrubberSparkline'
import { layoutTicks } from '../../lib/tickCollisions'
import {
  buildControlSparkline,
  countsFromControl,
} from '../../lib/scrubberSparkline'
import { useTrackWidth } from '../../lib/useTrackWidth'
import { HEIAN_KEY_YEARS, heianControlForYear } from '../data/territory'
import { HEIAN_FACTIONS } from '../types'
import { useHeianYear } from '../state/HeianYearContext'

function nengo(year: number): string | null {
  if (year === 1156) return '保元元年'
  if (year === 1159) return '平治元年'
  if (year === 1180) return '治承四年'
  if (year === 1183) return '壽永二年'
  if (year === 1184) return '元曆元年'
  if (year === 1185) return '元曆二年'
  if (year >= 1150 && year <= 1153) return '仁平'
  if (year >= 1154 && year <= 1155) return '久壽'
  if (year >= 1157 && year <= 1158) return '保元'
  if (year >= 1160 && year <= 1160) return '永曆'
  if (year >= 1161 && year <= 1162) return '應保'
  if (year >= 1163 && year <= 1164) return '長寬'
  if (year === 1165) return '永萬'
  if (year >= 1166 && year <= 1168) return '仁安'
  if (year >= 1169 && year <= 1170) return '嘉應'
  if (year >= 1171 && year <= 1174) return '承安'
  if (year >= 1175 && year <= 1176) return '安元'
  if (year >= 1177 && year <= 1179) return '治承'
  if (year === 1181) return '養和'
  if (year === 1182) return '壽永'
  return null
}

const TICK: Record<number, string> = {
  1156: '保元',
  1159: '平治',
  1180: '石橋山',
  1183: '俱利伽羅',
  1184: '一之谷',
  1185: '壇之浦',
}

export function HeianHeader() {
  const { year, month, playing, togglePlay, step, yearMin, yearMax } = useHeianYear()
  const era = nengo(year)
  const atStart = year <= yearMin && (month == null || month <= 1)
  const atEnd = year >= yearMax && (month == null || month >= 12)
  return (
    <EraAppHeader
      title="平安"
      subtitle="794–1185 · 前中期據六國史大事，末期以源平為重"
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

export function HeianYearScrubber() {
  const { year, month, setYear, setMonth, yearMin, yearMax, territoryYear } =
    useHeianYear()
  const { ref: ticksRef, width: ticksWidth } = useTrackWidth<HTMLDivElement>()
  // 疆域佔比觸發圖：按控制鍵數計各勢力佔比。
  const sparkData = useMemo(
    () =>
      buildControlSparkline({
        snapshots: HEIAN_KEY_YEARS.map((y) => ({
          year: y,
          shares: countsFromControl(heianControlForYear(y)),
        })),
        yearMin,
        yearMax,
        colorFor: (id) =>
          HEIAN_FACTIONS.find((f) => f.id === id)?.color ?? '#8a8478',
        nameFor: (id) => HEIAN_FACTIONS.find((f) => f.id === id)?.name ?? id,
      }),
    [yearMin, yearMax],
  )
  const laid = layoutTicks(
    HEIAN_KEY_YEARS.map((y) => ({ year: y, label: TICK[y] })),
    yearMin,
    yearMax,
    territoryYear,
    ticksWidth,
  )
  return (
    <div className="year-scrubber year-scrubber--compact" role="group" aria-label="平安年份">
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
            style={{ left: `${t.pct}%` }}
            title={t.label ? `${t.year} ${t.label}` : String(t.year)}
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
            {t.showLabel && t.label ? (
              <span className="year-scrubber__tick-label">{t.label}</span>
            ) : null}
          </button>
        ))}
      </div>
    </div>
  )
}

export function HeianFrame({ children }: { children: ReactNode }) {
  return (
    <>
      <HeianHeader />
      <EraBar />
      <HeianYearScrubber />
      {children}
    </>
  )
}
