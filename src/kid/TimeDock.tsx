/**
 * 時光列：上一年／年份大字／下一年／自動播放；年份一律經 `useEraYear()`。
 * 規格見 docs/plans/2026-11-28/ui.md「time-dock」行
 * （驗收：node scripts/audit_kid_ui.mjs --require=time-dock）。
 */
import { useEraYear } from '../lib/timelineBridge'
import { Icon } from './icons'
import { S } from './strings'

export function TimeDock() {
  const { year, min, max, step, playing, play, stop } = useEraYear()
  return (
    <nav className="kid-dock">
      <button
        type="button"
        aria-label={S.prevYear}
        disabled={year === null || year <= (min ?? year)}
        onClick={() => step(-1)}
      >
        <Icon name="prev" />
      </button>
      <output className="kid-dock__year" aria-live="polite">
        {year === null ? '' : S.yearNumber(year)}
        <small>{S.yearUnit}</small>
      </output>
      <button
        type="button"
        aria-label={S.nextYear}
        disabled={year === null || year >= (max ?? year)}
        onClick={() => step(1)}
      >
        <Icon name="next" />
      </button>
      <button type="button" onClick={playing ? stop : play}>
        {playing ? <Icon name="stop" /> : <Icon name="play" />}
        <span>{playing ? S.stop : S.play}</span>
      </button>
    </nav>
  )
}
