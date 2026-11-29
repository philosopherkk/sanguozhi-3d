/**
 * 三個大分頁：故事／人物／地圖。
 * 規格見 docs/plans/2026-11-28/ui.md「tabs」行
 * （驗收：node scripts/audit_kid_ui.mjs --require=tabs）。
 */
import type { KidTab } from './types'
import { Icon } from './icons'
import { S } from './strings'

const TABS = [
  { id: 'story', label: S.tabStory },
  { id: 'people', label: S.tabPeople },
  { id: 'map', label: S.tabMap },
] as const

export interface KidTabsProps {
  value: KidTab
  onChange: (tab: KidTab) => void
}

export function KidTabs(props: KidTabsProps) {
  return (
    <div className="kid-tabs" role="tablist">
      {TABS.map((t) => (
        <button
          key={t.id}
          type="button"
          role="tab"
          aria-selected={props.value === t.id}
          onClick={() => props.onChange(t.id)}
        >
          <Icon name={t.id} />
          <span>{t.label}</span>
        </button>
      ))}
    </div>
  )
}
