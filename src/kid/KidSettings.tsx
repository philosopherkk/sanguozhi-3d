/**
 * 右上角設定：字的大小、白天／晚上、難易、切換到詳細版。
 * 規格見 docs/plans/2026-11-28/ui.md「settings」行
 * （驗收：node scripts/audit_kid_ui.mjs --require=settings）。
 */
import { useState } from 'react'
import { setFontStep, setLevel, setTheme, useReadingPrefs } from '../lib/readingPrefs'
import { setUiMode } from './uiMode'
import { Icon } from './icons'
import { S } from './strings'

export function KidSettings() {
  const [open, setOpen] = useState(false)
  const prefs = useReadingPrefs()
  return (
    <div className="kid-settings">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Icon name="settings" />
        <span>{S.settings}</span>
      </button>
      {open ? (
        <div className="kid-settings__panel">
          <p>{S.fontSize}</p>
          <button
            type="button"
            aria-pressed={prefs.fontStep === 1}
            onClick={() => setFontStep(1)}
          >
            <Icon name="text-size" />
            <span>{S.fontSmall}</span>
          </button>
          <button
            type="button"
            aria-pressed={prefs.fontStep === 3}
            onClick={() => setFontStep(3)}
          >
            <Icon name="text-size" />
            <span>{S.fontMid}</span>
          </button>
          <button
            type="button"
            aria-pressed={prefs.fontStep === 4}
            onClick={() => setFontStep(4)}
          >
            <Icon name="text-size" />
            <span>{S.fontBig}</span>
          </button>
          <p>{S.dayNight}</p>
          <button
            type="button"
            aria-pressed={prefs.theme === 'light'}
            onClick={() => setTheme('light')}
          >
            <Icon name="sun" />
            <span>{S.day}</span>
          </button>
          <button
            type="button"
            aria-pressed={prefs.theme === 'dark'}
            onClick={() => setTheme('dark')}
          >
            <Icon name="moon" />
            <span>{S.night}</span>
          </button>
          <p>{S.level}</p>
          <button
            type="button"
            aria-pressed={prefs.level === 'elementary'}
            onClick={() => setLevel('elementary')}
          >
            <span>{S.levelEasy}</span>
          </button>
          <button
            type="button"
            aria-pressed={prefs.level === 'secondary'}
            onClick={() => setLevel('secondary')}
          >
            <span>{S.levelMid}</span>
          </button>
          <button
            type="button"
            aria-pressed={prefs.level === 'university'}
            onClick={() => setLevel('university')}
          >
            <span>{S.levelDeep}</span>
          </button>
          <button type="button" onClick={() => setUiMode('classic')}>
            <span>{S.toClassic}</span>
          </button>
        </div>
      ) : null}
    </div>
  )
}
