import { useMemo } from 'react'

export interface TimelineNavItem {
  year: number
  critical?: boolean
}

export function TimelineNavBar({
  items,
  year,
  onJumpYear,
  onlyCritical,
  onToggleCritical,
  formatYear = (y) => String(y),
}: {
  items: readonly TimelineNavItem[]
  year: number
  onJumpYear: (y: number) => void
  onlyCritical: boolean
  onToggleCritical: (next: boolean) => void
  formatYear?: (y: number) => string
}) {
  const totalCount = items.length
  const criticalCount = useMemo(
    () => items.filter((item) => item.critical).length,
    [items],
  )

  const navYears = useMemo(() => {
    const source =
      onlyCritical && criticalCount > 0
        ? items.filter((item) => item.critical)
        : items
    const uniq = Array.from(new Set(source.map((item) => item.year)))
    uniq.sort((a, b) => a - b)
    return uniq
  }, [items, onlyCritical, criticalCount])

  const prevYear = useMemo(() => {
    let best: number | undefined
    for (const y of navYears) {
      if (y < year) best = y
      else break
    }
    return best
  }, [navYears, year])

  const nextYear = useMemo(
    () => navYears.find((y) => y > year),
    [navYears, year],
  )

  return (
    <div className="timeline-nav" role="region" aria-label="年表快速跳轉與篩選">
      <div className="timeline-nav__jump">
        <button
          type="button"
          className="timeline-nav__step"
          disabled={prevYear === undefined}
          title={
            prevYear !== undefined
              ? `跳至上一個有事變年份（${formatYear(prevYear)}）`
              : '已是最早事變年份'
          }
          onClick={() => prevYear !== undefined && onJumpYear(prevYear)}
        >
          ◂ 上一大事
          {prevYear !== undefined ? <small>{formatYear(prevYear)}</small> : null}
        </button>
        <button
          type="button"
          className="timeline-nav__step"
          disabled={nextYear === undefined}
          title={
            nextYear !== undefined
              ? `跳至下一個有事變年份（${formatYear(nextYear)}）`
              : '已是最後事變年份'
          }
          onClick={() => nextYear !== undefined && onJumpYear(nextYear)}
        >
          下一大事 ▸
          {nextYear !== undefined ? <small>{formatYear(nextYear)}</small> : null}
        </button>
      </div>

      {criticalCount > 0 ? (
        <div className="timeline-nav__filter" role="group" aria-label="篩選事件重要度">
          <button
            type="button"
            className={!onlyCritical ? 'is-active' : undefined}
            aria-pressed={!onlyCritical}
            onClick={() => onToggleCritical(false)}
          >
            全部 ({totalCount})
          </button>
          <button
            type="button"
            className={onlyCritical ? 'is-active' : undefined}
            aria-pressed={onlyCritical}
            onClick={() => onToggleCritical(true)}
          >
            關鍵事變 ({criticalCount})
          </button>
        </div>
      ) : null}
    </div>
  )
}
