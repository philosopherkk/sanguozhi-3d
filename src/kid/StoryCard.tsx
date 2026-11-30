/**
 * 故事卡：一次只講一件事；空年顯示「這一年沒有故事」。
 * 規格見 docs/plans/2026-11-28/ui.md「story-card」行
 * （驗收：node scripts/audit_kid_ui.mjs --require=story-card）。
 */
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
