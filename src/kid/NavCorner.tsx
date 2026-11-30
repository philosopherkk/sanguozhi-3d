/**
 * 左上角固定：回首頁＋返回。
 * 規格見 docs/plans/2026-11-28/ui.md「nav-escape」行
 * （驗收：node scripts/audit_kid_ui.mjs --require=nav-escape）。
 */
import { Icon } from './icons'
import { S } from './strings'

export interface NavCornerProps {
  /** 第①屏時為 false：不顯示返回，但回首頁按鈕位置不變 */
  showBack: boolean
  onHome: () => void
  onBack: () => void
}

export function NavCorner(props: NavCornerProps) {
  return (
    <nav className="kid-nav">
      <button type="button" onClick={props.onHome}>
        <Icon name="home" />
        <span>{S.home}</span>
      </button>
      {props.showBack ? (
        <button type="button" onClick={props.onBack}>
          <Icon name="back" />
          <span>{S.back}</span>
        </button>
      ) : null}
    </nav>
  )
}
