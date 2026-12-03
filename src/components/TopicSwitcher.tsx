import { useEffect, useRef } from 'react'
import { TOPIC_META, useTopic } from '../state/TopicContext'
import { openAtlasNavigator } from '../lib/uiEvents'

/**
 * 頂欄國家切換列：採單行橫向捲動軌道設計，即使日後擴充至數十個國家仍維持單行緊湊，
 * 並於右側常駐「全部國家」入口以開啟分區總覽抽屜。
 */
export function TopicSwitcher() {
  const { topic, setTopic } = useTopic()
  const btnRefs = useRef(new Map<string, HTMLButtonElement | null>())

  useEffect(() => {
    const el = btnRefs.current.get(topic)
    if (!el) return
    el.scrollIntoView({ inline: 'center', block: 'nearest' })
  }, [topic])

  return (
    <div className="topic-switch-wrap">
      <nav className="topic-switch" aria-label="專題切換">
        {TOPIC_META.map((t) => {
          const active = topic === t.id
          return (
            <button
              key={t.id}
              type="button"
              ref={(node) => {
                btnRefs.current.set(t.id, node)
              }}
              className={active ? 'is-active' : undefined}
              aria-current={active ? 'page' : undefined}
              title={`${t.label}（${t.range}）`}
              onClick={() => setTopic(t.id)}
            >
              <span className="topic-switch__label">{t.label}</span>
              <span className="topic-switch__range">{t.range}</span>
            </button>
          )
        })}
      </nav>
      <button
        type="button"
        className="topic-switch__atlas-btn"
        aria-label="開啟國家與時代總覽"
        title="開啟國家與時代總覽（快捷鍵 G）"
        onClick={openAtlasNavigator}
      >
        <span>全部國家</span>
        <span aria-hidden>▾</span>
      </button>
    </div>
  )
}
