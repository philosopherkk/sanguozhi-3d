/**
 * 人物大頭像格；點一下展開大頭像＋一句簡介，再點收起。
 * 規格見 docs/plans/2026-11-28/ui.md「people-grid」行
 * （驗收：node scripts/audit_kid_ui.mjs --require=people-grid）。
 */
import { useState } from 'react'
import { PersonPortrait } from '../components/PersonPortrait'
import { S } from './strings'
import { useKidStories } from './useKidStories'

export function PeopleGrid() {
  const { people } = useKidStories()
  const [open, setOpen] = useState<string | null>(null)
  return (
    <section className="kid-people">
      {people.length === 0 ? <p>{S.noPeople}</p> : null}
      <div className="kid-people__grid">
        {people.map((p) => (
          <button
            key={p.id}
            type="button"
            aria-expanded={open === p.id}
            onClick={() => setOpen(open === p.id ? null : p.id)}
          >
            <PersonPortrait size="lg" src={p.portrait} name={p.name} />
            <span>{p.name}</span>
            {open === p.id ? <p>{p.line}</p> : null}
            {open === p.id ? <span hidden>{S.close}</span> : null}
          </button>
        ))}
      </div>
    </section>
  )
}
