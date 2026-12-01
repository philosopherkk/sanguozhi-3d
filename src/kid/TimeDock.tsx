/**
 * 時光列：年份軸（可拖曳，圓點標示有故事的年份）＋上一年／年份大字／下一年／自動播放；
 * 年份一律經 `useEraYear()`。
 * 規格見 docs/plans/2026-11-28/ui.md「time-dock」行
 * （驗收：node scripts/audit_kid_ui.mjs --require=time-dock）。
 */
import { useEffect } from 'react'
import { useEraYear } from '../lib/timelineBridge'
import { Icon } from './icons'
import { S } from './strings'
import { TimelineStrip } from './TimelineStrip'

export function TimeDock() {
  const { year, min, max, step, playing, play, stop } = useEraYear()

  /** 桌面鍵盤：←／→ 換年、空白鍵播放或停。焦點位於輸入框時一律放行。 */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null
      if (t && (t.isContentEditable || t.closest('input, textarea, select'))) {
        return
      }
      if (e.key === 'ArrowLeft') {
        e.preventDefault()
        step(-1)
      } else if (e.key === 'ArrowRight') {
        e.preventDefault()
        step(1)
      } else if (e.key === ' ') {
        e.preventDefault()
        if (playing) stop()
        else play()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [step, playing, play, stop])

  return (
    <nav className="kid-dock">
      <TimelineStrip />
      <div className="kid-dock__row">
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
      </div>
    </nav>
  )
}
