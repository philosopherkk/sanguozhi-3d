import { DifficultyControl } from './DifficultyControl'
import { TopicSwitcher } from './TopicSwitcher'

export interface EraAppHeaderProps {
  title: string
  subtitle?: string
  yearLabel: string
  monthLabel?: string | null
  nengo?: string | null
  onStepPrev: () => void
  onStepNext: () => void
  disablePrev?: boolean
  disableNext?: boolean
  prevLabel?: string
  nextLabel?: string
  playing: boolean
  onTogglePlay: () => void
}

/**
 * 全站統一的緊湊頂欄：左側「史」印與斷代標題、中段單行國家切換、
 * 右側整合閱讀深度切換與年份步進控制，減少桌面與手機頂部垂向堆疊。
 */
export function EraAppHeader({
  title,
  subtitle,
  yearLabel,
  monthLabel,
  nengo,
  onStepPrev,
  onStepNext,
  disablePrev = false,
  disableNext = false,
  prevLabel = '上一年',
  nextLabel = '下一年',
  playing,
  onTogglePlay,
}: EraAppHeaderProps) {
  return (
    <header className="app-header">
      <div className="app-header__brand">
        <span className="brand-seal" aria-hidden>
          史
        </span>
        <div className="app-header__brand-text">
          <h1 className="app-header__title">{title}</h1>
          {subtitle ? <p className="app-header__tag">{subtitle}</p> : null}
        </div>
      </div>

      <TopicSwitcher />

      <div className="app-header__controls">
        <div className="app-header__difficulty">
          <DifficultyControl variant="header" />
        </div>

        <div className="app-header__year-block">
          <button
            type="button"
            className="app-header__step"
            aria-label={prevLabel}
            onClick={onStepPrev}
            disabled={disablePrev}
          >
            −
          </button>
          <div className="app-header__year" aria-live="polite">
            <span className="app-header__num">{yearLabel}</span>
            <span className="app-header__era">
              {monthLabel ? `年${monthLabel}` : '年'}
            </span>
            {nengo ? <span className="app-header__nengo">{nengo}</span> : null}
          </div>
          <button
            type="button"
            className="app-header__step"
            aria-label={nextLabel}
            onClick={onStepNext}
            disabled={disableNext}
          >
            +
          </button>
          <button
            type="button"
            className={playing ? 'app-header__play is-active' : 'app-header__play'}
            onClick={onTogglePlay}
            aria-pressed={playing}
          >
            {playing ? '暫停' : '播放'}
          </button>
        </div>
      </div>
    </header>
  )
}
