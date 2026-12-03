import { useEffect, useState, type ReactNode } from 'react'
import { usePersistedOpenResponsive } from '../lib/usePersistedOpen'
import { usesDocumentScroll } from '../lib/scrollRoot'
import { ContentDock, type ContentDockTab } from './ContentDock'

type AppSideRailProps = {
  year: number
  events: ReactNode
  people: ReactNode
  chengyu?: ReactNode
  /** localStorage 鍵（不含前綴）；各專題請分開 */
  storageKey?: string
}

/**
 * 側欄文字框：桌面預設展開並可一鍵收起為細條分頁軌（快捷鍵 [ 或 ]）；
 * 手機預設展開以維持整頁捲動可及性，並提供一鍵「收起／展開」文字區與「回地圖」鈕。
 */
export function AppSideRail({
  year,
  events,
  people,
  chengyu,
  storageKey = 'side-rail',
}: AppSideRailProps) {
  const [open, setOpen] = usePersistedOpenResponsive(storageKey, {
    desktop: true,
    mobile: true,
  })
  const [mobileBodyOpen, setMobileBodyOpen] = useState(true)
  const [tab, setTab] = useState<ContentDockTab>('events')

  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      if (ev.metaKey || ev.ctrlKey || ev.altKey) return
      const target = ev.target as HTMLElement | null
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return
      }
      if (ev.key === '[' || ev.key === ']') {
        ev.preventDefault()
        setOpen((cur) => !cur)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [setOpen])

  const expand = (next: ContentDockTab) => {
    setTab(next)
    setOpen(true)
    setMobileBodyOpen(true)
  }

  const handleTabChange = (next: ContentDockTab) => {
    setTab(next)
    setMobileBodyOpen(true)
  }

  const scrollBackToMap = () => {
    if (usesDocumentScroll()) {
      window.scrollTo({ top: 0, behavior: 'smooth' })
      return
    }
    const scroller = document.querySelector<HTMLElement>('.app-shell__main')
    if (scroller) scroller.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <div
      className={`side-rail${open ? '' : ' side-rail--collapsed'}`}
      data-collapsed={open ? undefined : ''}
    >
      {open ? (
        <div className="app-shell__side app-shell__side--tabs">
          <ContentDock
            dockId={storageKey}
            year={year}
            events={events}
            people={people}
            chengyu={chengyu}
            tab={tab}
            onTabChange={handleTabChange}
            bodyOpen={mobileBodyOpen}
            trailing={
              <>
                <button
                  type="button"
                  className="side-rail__map-first side-rail__map-first--mobile"
                  aria-expanded={mobileBodyOpen}
                  title={mobileBodyOpen ? '收起文字內容區' : '展開文字內容區'}
                  onClick={() => setMobileBodyOpen((cur) => !cur)}
                >
                  {mobileBodyOpen ? '收起 ▴' : '展開 ▾'}
                </button>
                <button
                  type="button"
                  className="side-rail__map-first side-rail__map-first--mobile"
                  aria-label="回到地圖"
                  onClick={scrollBackToMap}
                >
                  回地圖
                </button>
                <button
                  type="button"
                  className="side-rail__map-first side-rail__map-first--desktop"
                  aria-expanded={open}
                  title="收起右側文字欄（快捷鍵 [ 或 ]）"
                  onClick={() => setOpen(false)}
                >
                  收起文字欄 ▸
                </button>
              </>
            }
          />
        </div>
      ) : (
        <div className="side-rail__chips" role="group" aria-label="展開右側文字欄">
          <button
            type="button"
            className="side-rail__chip side-rail__chip--expand"
            aria-label="展開文字欄"
            title="展開文字欄（快捷鍵 [ 或 ]）"
            aria-expanded={false}
            onClick={() => expand(tab)}
          >
            ◂ 展開
          </button>
          <button
            type="button"
            className="side-rail__chip"
            aria-expanded={false}
            onClick={() => expand('events')}
          >
            大事
          </button>
          <button
            type="button"
            className="side-rail__chip"
            aria-expanded={false}
            onClick={() => expand('people')}
          >
            人物
          </button>
          {chengyu != null ? (
            <button
              type="button"
              className="side-rail__chip"
              aria-expanded={false}
              onClick={() => expand('chengyu')}
            >
              成語
            </button>
          ) : null}
        </div>
      )}
    </div>
  )
}
