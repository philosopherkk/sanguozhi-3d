/**
 * 故事卡：一次只講一件事；空年顯示「這一年沒有故事」。
 * 規格見 docs/plans/2026-11-28/ui.md「story-card」行
 * （驗收：node scripts/audit_kid_ui.mjs --require=story-card）。
 */
import { useMemo } from 'react'
import { PersonPortrait } from '../components/PersonPortrait'
import { useEraYear } from '../lib/timelineBridge'
import { Icon } from './icons'
import { S } from './strings'
import { nextStoryYear, prevStoryYear, storiesAt, useKidStories } from './useKidStories'

export function StoryCard() {
  const { stories } = useKidStories()
  const { year, setYear } = useEraYear()
  const now = year === null ? [] : storiesAt(stories, year)
  const story = now[0]
  const prev = year === null ? null : prevStoryYear(stories, year)
  const next = year === null ? null : nextStoryYear(stories, year)
  /**
   * 空年不再只說一句「沒有故事」：許多年份本來就沒有記載，讀者需要的是
   * 一眼看到附近哪些年份有事，並能一步跳過去。
   */
  const soon = useMemo(() => {
    if (year === null) return []
    const out: typeof stories = []
    const used = new Set<number>()
    for (const s of stories) {
      if (s.year <= year || used.has(s.year)) continue
      used.add(s.year)
      out.push(s)
      if (out.length === 3) break
    }
    return out
  }, [stories, year])
  if (!story) {
    return (
      <article className="kid-story">
        <div className="kid-story__empty">
          <p>{S.noStory}</p>
          <button
            type="button"
            disabled={next === null}
            onClick={() => {
              if (next !== null) setYear(next)
            }}
          >
            <span>{S.nextStory}</span>
            <Icon name="next" />
          </button>
          {soon.length > 0 ? (
            <div className="kid-story__soon">
              <p>{S.upcoming}</p>
              <ul>
                {soon.map((s) => (
                  <li key={s.id}>
                    <button type="button" onClick={() => setYear(s.year)}>
                      <span className="kid-story__soon-year">{S.yearNumber(s.year)}</span>
                      <span>{s.title}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      </article>
    )
  }
  return (
    <article className="kid-story">
      {story.portrait ? <PersonPortrait size="lg" src={story.portrait} name={story.title} /> : null}
      <h2>{story.title}</h2>
      <p>{story.text}</p>
      <div className="kid-story__nav">
        <button
          type="button"
          disabled={prev === null}
          onClick={() => {
            if (prev !== null) setYear(prev)
          }}
        >
          <Icon name="prev" />
          <span>{S.prevStory}</span>
        </button>
        <button
          type="button"
          disabled={next === null}
          onClick={() => {
            if (next !== null) setYear(next)
          }}
        >
          <span>{S.nextStory}</span>
          <Icon name="next" />
        </button>
      </div>
    </article>
  )
}
