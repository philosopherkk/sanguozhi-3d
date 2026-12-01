/**
 * 頂部三粒點：國家 → 時代 → 時光機。
 * 已到的點用 `data-done` 上顏色，目前一步給讀屏用 `aria-current="step"`，
 * 整條用 `S.stepOf()` 講出「第幾步，共幾步」。
 * 驗收：node scripts/audit_kid_ui.mjs --require=breadcrumb
 */
import { S } from './strings'

export interface BreadcrumbProps {
  /** 目前第幾步（1＝選國家、2＝選時代、3＝時光機） */
  step: 1 | 2 | 3
}

export function Breadcrumb(props: BreadcrumbProps) {
  return (
    <ol
      className="kid-crumbs"
      aria-label={S.stepOf(props.step, S.steps.length)}
    >
      {S.steps.map((label, i) => (
        <li
          key={label}
          aria-current={i + 1 === props.step ? 'step' : undefined}
          data-done={i + 1 <= props.step ? '' : undefined}
        >
          {label}
        </li>
      ))}
    </ol>
  )
}
