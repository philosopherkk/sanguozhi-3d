/**
 * 年份軸：一根粗滑桿加「哪一年有故事」的刻度，供簡易版讀者直接拖到有事那年。
 *
 * 年份一律經 `useEraYear()`（它把值橋到各時代自己的年代滑桿），刻度來自
 * `useKidStories()`；尚未接上故事包的 era 沒有刻度，滑桿仍然可用。
 * 規格見 docs/plans/2026-11-28/ui.md「kid-timeline」行
 * （驗收：node scripts/audit_kid_ui.mjs --require=kid-timeline）。
 */
import { useMemo } from 'react'
import { useEraYear } from '../lib/timelineBridge'
import { S } from './strings'
import { useKidStories } from './useKidStories'

/** 刻度最多畫這麼多個；時代太長時均勻抽稀，避免一屏畫幾百個點。 */
const MAX_TICKS = 60

export function TimelineStrip() {
  const { year, min, max, setYear } = useEraYear()
  const { stories } = useKidStories()
  const storyYears = useMemo(() => {
    const years = [...new Set(stories.map((s) => s.year))].sort((a, b) => a - b)
    if (years.length <= MAX_TICKS) return years
    const stride = Math.ceil(years.length / MAX_TICKS)
    return years.filter((_, i) => i % stride === 0)
  }, [stories])

  if (year === null || min === null || max === null || max <= min) {
    return null
  }
  const span = max - min
  const at = (y: number) => `${(((y - min) / span) * 100).toFixed(2)}%`

  return (
    <div className="kid-timeline">
      <div className="kid-timeline__ticks" aria-hidden="true">
        {storyYears.map((y) => (
          <span
            key={y}
            className="kid-timeline__tick"
            data-kid="tick"
            data-year={y}
            data-current={y === year ? '' : undefined}
            style={{ left: at(y) }}
          />
        ))}
      </div>
      <input
        className="kid-timeline__range"
        type="range"
        min={min}
        max={max}
        step={1}
        value={year}
        aria-label={S.timeline}
        onChange={(e) => setYear(Number(e.target.value))}
      />
      <p className="kid-timeline__hint">{S.timelineHint}</p>
    </div>
  )
}
