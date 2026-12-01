/**
 * 未接轉接器的時代（`data-kid-legacy`）：故事卡位置不得留空，
 * 否則讀者以為頁面壞了；即場給一句說明＋一格前往詳細版的出口。
 * 規格見 docs/plans/2026-11-28/ui.md「legacy-note」行
 * （驗收：node scripts/audit_kid_ui.mjs --require=legacy-note）。
 */
import { setUiMode } from './uiMode'
import { Icon } from './icons'
import { S } from './strings'

export function LegacyNote() {
  return (
    <div className="kid-legacy">
      <p className="kid-legacy__text">{S.legacyNote}</p>
      <button type="button" onClick={() => setUiMode('classic')}>
        <Icon name="next" />
        <span>{S.toClassic}</span>
      </button>
    </div>
  )
}
