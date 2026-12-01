/**
 * 第一次入站：第①屏頂一句提示＋大手指圖示，不用彈窗。
 * 提示只在從未用過時出現；使用者點過任何一張卡（`dismissed`）就把
 * 「已見過」寫進 localStorage，之後不再打擾。
 * 驗收：node scripts/audit_kid_ui.mjs --require=onboarding
 */
import { useEffect, useState } from 'react'
import { Icon } from './icons'
import { S } from './strings'

const SEEN_KEY = 'hf.kid.seen'

export interface FirstVisitProps {
  /** 使用者已經點過任何一張卡（外殼傳入）；為 true 時記住並收起提示 */
  dismissed: boolean
}

function readSeen(): boolean {
  try {
    return localStorage.getItem(SEEN_KEY) === '1'
  } catch {
    /* 無存儲可用當未見過，最多每次重新提示一次 */
    return false
  }
}

export function FirstVisit(props: FirstVisitProps) {
  const [seen, setSeen] = useState(readSeen)

  useEffect(() => {
    if (props.dismissed && !seen) {
      try {
        localStorage.setItem(SEEN_KEY, '1')
      } catch {
        /* 寫不入也照常收起，下次入站再提示一次無傷大雅 */
      }
      setSeen(true)
    }
  }, [props.dismissed, seen])

  if (seen) return null
  return (
    <p className="kid-hint">
      <Icon name="hand" size={48} />
      {S.hintPick}
    </p>
  )
}
