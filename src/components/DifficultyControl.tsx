import { setLevel, useReadingPrefs } from '../lib/readingPrefs'
import {
  READING_LEVEL_META,
  READING_LEVEL_ORDER,
} from '../lib/readingLevels'

export type DifficultyControlVariant = 'header' | 'bar' | 'modal'

export function DifficultyControl({
  variant = 'header',
}: {
  variant?: DifficultyControlVariant
}) {
  const { level } = useReadingPrefs()
  const activeMeta = READING_LEVEL_META[level]

  return (
    <div
      className={`difficulty-control difficulty-control--${variant}`}
      role="group"
      aria-label="閱讀深度"
    >
      <div className="difficulty-control__seg">
        {READING_LEVEL_ORDER.map((id) => {
          const meta = READING_LEVEL_META[id]
          const active = level === id
          return (
            <button
              key={id}
              type="button"
              className={
                active
                  ? 'difficulty-control__btn is-active'
                  : 'difficulty-control__btn'
              }
              aria-pressed={active}
              title={`${meta.label}：${meta.hint}`}
              onClick={() => setLevel(id)}
            >
              {variant === 'modal' ? meta.label : meta.short}
            </button>
          )
        })}
      </div>
      {variant === 'modal' ? (
        <span className="difficulty-control__hint">{activeMeta.hint}</span>
      ) : null}
    </div>
  )
}
