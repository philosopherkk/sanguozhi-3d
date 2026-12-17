import {
  useEffect,
  useMemo,
  useRef,
  type PointerEvent as ReactPointerEvent,
} from 'react'
import {
  BASEMAP_HEIGHT,
  BASEMAP_WIDTH,
} from '../../data/basemapProvinces'
import { HISTORICAL_BASEMAPS } from '../../data/historicalBasemaps'
import { MapCredit } from '../../components/MapCredit'
import { MapLayerBar } from '../../components/map/MapLayerBar'
import { useMapLayers } from '../../lib/layerUrl'
import { MapRouteLegend } from '../../components/map/MapRouteLegend'
import {
  MARCH_ROUTE_SAME_YEAR,
  RouteOverlay,
} from '../../components/map/RouteOverlay'
import { shapesFromExtensions } from '../../lib/eraShapes'
import { QINHAN_FRONTIER_ZONES } from '../data/frontier'
import { QINHAN_MARCH_ROUTES } from '../data/marchRoutes'
import { QINHAN_PLACES } from '../data/places'
import { QINHAN_TERRITORY_NOTE } from '../data/territoryControl'
import {
  clampMapPan,
  mapZoomStyle,
  useMapPinch,
  useRafView,
  type ViewTransform,
} from '../../lib/mapViewport'
import { qinHanFactionColor, qinHanFactionName } from '../lib/factionColors'
import { formatQinHanYear } from '../lib/formatYear'
import { useQinHanSelection } from '../state/QinHanSelectionContext'
import { useQinHanYear } from '../state/QinHanYearContext'
import type { QinHanFactionId } from '../types'

const BASEMAP = HISTORICAL_BASEMAPS[0]
const MIN_ZOOM = 1
const MAX_ZOOM = 4.5

function ringsToPath(rings: [number, number][][]): string {
  return rings
    .map((ring) => {
      return (
        ring
          .map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`)
          .join(' ') + ' Z'
      )
    })
    .join(' ')
}

function darken(hex: string, amount = 0.35): string {
  const h = hex.replace('#', '')
  if (h.length !== 6) return hex
  const r = Math.round(parseInt(h.slice(0, 2), 16) * (1 - amount))
  const g = Math.round(parseInt(h.slice(2, 4), 16) * (1 - amount))
  const b = Math.round(parseInt(h.slice(4, 6), 16) * (1 - amount))
  return `rgb(${r},${g},${b})`
}

function clampPan(v: ViewTransform, cw: number, ch: number): ViewTransform {
  return clampMapPan(v, cw, ch, BASEMAP_WIDTH, BASEMAP_HEIGHT, 'contain')
}

function ringCentroid(ring: [number, number][]): [number, number] {
  let x = 0
  let y = 0
  for (const [a, b] of ring) {
    x += a
    y += b
  }
  return [x / ring.length, y / ring.length]
}

export function QinHanMap() {
  const { year, territoryYear, snapshot } = useQinHanYear()
  const { selectedFaction, selectFaction } = useQinHanSelection()
  const shapes = useMemo(
    () => shapesFromExtensions(snapshot.ranges),
    [snapshot],
  )

  const wrapRef = useRef<HTMLDivElement>(null)
  const { view, viewRef, setView } = useRafView()
  const {
    layers: {
      territory: showTerritory,
      routes: showRoutes,
      frontier: showFrontier,
    },
    toggleLayer,
  } = useMapLayers({
    territory: { defaultOpen: true },
    routes: { defaultOpen: true },
    frontier: { defaultOpen: false },
  })
  const dragRef = useRef<{
    active: boolean
    x0: number
    y0: number
    tx0: number
    ty0: number
    moved: boolean
  } | null>(null)
  const suppressClickRef = useRef(false)

  // 雙指捏合縮放：縮放層 touch-action:none 已停用瀏覽器原生捏合，由手勢接管
  const pinch = useMapPinch({
    viewRef,
    setView,
    getBox: () => wrapRef.current?.getBoundingClientRect() ?? null,
    mapWidth: BASEMAP_WIDTH,
    mapHeight: BASEMAP_HEIGHT,
    fit: 'contain',
    cancelDrag: () => {
      dragRef.current = null
      suppressClickRef.current = true
    },
    resumeDrag: (x, y) => {
      dragRef.current = {
        active: true,
        x0: x,
        y0: y,
        tx0: viewRef.current.tx,
        ty0: viewRef.current.ty,
        moved: true,
      }
    },
  })

  useEffect(() => {
    const el = wrapRef.current
    if (!el) return

    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const rect = el.getBoundingClientRect()
      const cx = e.clientX - rect.left
      const cy = e.clientY - rect.top
      const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12

      setView((prev) => {
        const nextScale = Math.min(
          MAX_ZOOM,
          Math.max(MIN_ZOOM, prev.scale * factor),
        )
        if (nextScale === prev.scale) return prev
        const k = nextScale / prev.scale
        const tx = cx - k * (cx - prev.tx)
        const ty = cy - k * (cy - prev.ty)
        return clampPan({ scale: nextScale, tx, ty }, rect.width, rect.height)
      })
    }

    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [])

  const onPointerDown = (e: ReactPointerEvent) => {
    if (e.button !== 0) return
    const el = wrapRef.current
    if (!el) return
    if (pinch.onPointerDown(e)) return
    el.setPointerCapture(e.pointerId)
    suppressClickRef.current = false
    dragRef.current = {
      active: true,
      x0: e.clientX,
      y0: e.clientY,
      tx0: viewRef.current.tx,
      ty0: viewRef.current.ty,
      moved: false,
    }
  }

  const onPointerMove = (e: ReactPointerEvent) => {
    if (pinch.onPointerMove(e)) return
    const d = dragRef.current
    if (!d?.active) return
    const dx = e.clientX - d.x0
    const dy = e.clientY - d.y0
    if (Math.hypot(dx, dy) > 3) d.moved = true
    if (viewRef.current.scale <= 1.001) return
    const el = wrapRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    setView(
      clampPan(
        { scale: viewRef.current.scale, tx: d.tx0 + dx, ty: d.ty0 + dy },
        rect.width,
        rect.height,
      ),
    )
  }

  const onPointerUp = (e: ReactPointerEvent) => {
    // 捏合期間的 pointerup 由 pinch 統一處理（其內部已負責 releasePointerCapture）
    if (pinch.onPointerUp(e)) return
    const d = dragRef.current
    if (d?.moved) suppressClickRef.current = true
    dragRef.current = null
    try {
      wrapRef.current?.releasePointerCapture(e.pointerId)
    } catch {
      /* ignore */
    }
  }

  const resetView = () => setView({ scale: 1, tx: 0, ty: 0 })
  const layerStyle = mapZoomStyle(view.scale, view.tx, view.ty)
  const frontiers = QINHAN_FRONTIER_ZONES.filter(
    (z) => year >= z.from && year <= z.to,
  )

  return (
    <div className="map-2d">
      <div
        className={`map-2d__basemap-wrap${view.scale > 1.01 ? ' map-2d__basemap-wrap--zoomed' : ''}`}
        ref={wrapRef}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <div className="map-2d__zoom-layer" style={layerStyle}>
          <img
            className="map-2d__basemap"
            src={BASEMAP.src}
            alt="現代東亞地勢，標秦漢都邑"
            draggable={false}
          />
          <svg
            className="map-2d__overlay"
            viewBox={`0 0 ${BASEMAP_WIDTH} ${BASEMAP_HEIGHT}`}
            role="img"
            aria-label="秦漢勢力示意，點選可篩選人物；滾輪縮放，拖曳平移"
            preserveAspectRatio="xMidYMid meet"
          >
            {showTerritory
              ? shapes.map(({ faction, rings, labelAt }) => {
                  const id = faction as QinHanFactionId
                  const active = selectedFaction === id
                  const color = qinHanFactionColor(id)
                  const d = ringsToPath(rings)
                  const [lx, ly] = labelAt
                  return (
                    <g key={faction} className="map-2d__faction">
                      <path
                        d={d}
                        fill={color}
                        fillRule="evenodd"
                        fillOpacity={active ? 0.74 : 0.56}
                        stroke="#191610"
                        strokeOpacity={active ? 0.88 : 0.62}
                        strokeWidth={active ? 3.8 : 2.4}
                        strokeLinejoin="round"
                        vectorEffect="non-scaling-stroke"
                        className="map-2d__province"
                        onClick={(ev) => {
                          if (suppressClickRef.current) {
                            suppressClickRef.current = false
                            return
                          }
                          ev.stopPropagation()
                          selectFaction(selectedFaction === id ? null : id)
                        }}
                      >
                        <title>
                          {qinHanFactionName(id)} · {formatQinHanYear(territoryYear)}
                          {snapshot.label}
                        </title>
                      </path>
                      <path
                        d={d}
                        fill="none"
                        stroke={active ? '#fff8ea' : darken(color, 0.2)}
                        strokeOpacity={active ? 0.98 : 0.92}
                        strokeWidth={active ? 1.8 : 1.2}
                        strokeLinejoin="round"
                        vectorEffect="non-scaling-stroke"
                        pointerEvents="none"
                      />
                      <text
                        x={lx}
                        y={ly}
                        className="map-2d__faction-label"
                        fill={active ? '#fff8e8' : '#f0e6d0'}
                        stroke="#1a1810"
                        strokeWidth={2.5}
                        paintOrder="stroke"
                        textAnchor="middle"
                        dominantBaseline="middle"
                        pointerEvents="none"
                      >
                        {qinHanFactionName(id)}
                      </text>
                    </g>
                  )
                })
              : null}
            {showFrontier
              ? frontiers.map((z) => (
                  <polygon
                    key={z.id}
                    points={z.ring.map(([x, y]) => `${x},${y}`).join(' ')}
                    fill="rgba(120, 96, 64, 0.28)"
                    stroke="#e6d2a8"
                    strokeWidth={1.2}
                    strokeDasharray="4 3"
                    pointerEvents="none"
                  >
                    <title>
                      {z.name} · {z.source}
                    </title>
                  </polygon>
                ))
              : null}
            {showFrontier
              ? frontiers.map((z) => {
                  const [x, y] = ringCentroid(z.ring)
                  return (
                    <text
                      key={`${z.id}-label`}
                      x={x}
                      y={y}
                      className="map-route-label"
                      fill="#f0e0c0"
                      stroke="#1a1810"
                      strokeWidth={2.5}
                      paintOrder="stroke"
                      textAnchor="middle"
                      pointerEvents="none"
                    >
                      {z.name}
                    </text>
                  )
                })
              : null}
            {QINHAN_PLACES.map((place) => (
              <g key={place.id} pointerEvents="none">
                <circle
                  cx={place.x}
                  cy={place.y}
                  r={7}
                  fill="#f7edd6"
                  stroke="#1a1810"
                  strokeWidth={1}
                />
                <text
                  x={place.x + 14}
                  y={place.y - 10}
                  className="zhou-place-label"
                  fill="#fff8e8"
                  stroke="#1a1810"
                  strokeWidth={3}
                  paintOrder="stroke"
                >
                  {place.name}
                </text>
                <title>
                  {place.name} · {place.note} · {place.source}
                </title>
              </g>
            ))}
            {showRoutes ? (
              <RouteOverlay
                routes={QINHAN_MARCH_ROUTES}
                year={year}
                colorFor={qinHanFactionColor}
                formatYear={formatQinHanYear}
                markerScale={2}
                visibleYears={MARCH_ROUTE_SAME_YEAR}
              />
            ) : null}
          </svg>
        </div>

        <MapLayerBar
          showTerritory={showTerritory}
          showRoutes={showRoutes}
          onToggleTerritory={() => toggleLayer('territory')}
          onToggleRoutes={() => toggleLayer('routes')}
          showFrontier={showFrontier}
          onToggleFrontier={() => toggleLayer('frontier')}
        />
        {showRoutes ? (
          <div className="map-2d__route-legend">
            <MapRouteLegend
              routes={QINHAN_MARCH_ROUTES}
              year={year}
              formatYear={formatQinHanYear}
              visibleYears={MARCH_ROUTE_SAME_YEAR}
            />
          </div>
        ) : null}
        <div className="map-2d__zoom-ui">
          <button
            type="button"
            className="map-2d__zoom-btn"
            aria-label="放大"
            onClick={() => {
              const el = wrapRef.current
              if (!el) return
              const rect = el.getBoundingClientRect()
              const cx = rect.width / 2
              const cy = rect.height / 2
              setView((prev) => {
                const nextScale = Math.min(MAX_ZOOM, prev.scale * 1.25)
                const k = nextScale / prev.scale
                return clampPan(
                  {
                    scale: nextScale,
                    tx: cx - k * (cx - prev.tx),
                    ty: cy - k * (cy - prev.ty),
                  },
                  rect.width,
                  rect.height,
                )
              })
            }}
          >
            ＋
          </button>
          <button
            type="button"
            className="map-2d__zoom-btn"
            aria-label="縮小"
            onClick={() => {
              const el = wrapRef.current
              if (!el) return
              const rect = el.getBoundingClientRect()
              const cx = rect.width / 2
              const cy = rect.height / 2
              setView((prev) => {
                const nextScale = Math.max(MIN_ZOOM, prev.scale / 1.25)
                const k = nextScale / prev.scale
                return clampPan(
                  {
                    scale: nextScale,
                    tx: cx - k * (cx - prev.tx),
                    ty: cy - k * (cy - prev.ty),
                  },
                  rect.width,
                  rect.height,
                )
              })
            }}
          >
            －
          </button>
          {view.scale > 1.01 ? (
            <button
              type="button"
              className="map-2d__zoom-btn map-2d__zoom-btn--reset"
              aria-label="重設視野"
              onClick={resetView}
            >
              重設
            </button>
          ) : null}
        </div>

        <p className="map-2d__basemap-title">
          <span className="map-2d__basemap-name">秦漢勢力示意</span>
          <span className="map-2d__basemap-meta">
             · 快照 {formatQinHanYear(territoryYear)}（{snapshot.label}） ·{' '}
            <span className="map-2d__hint-desktop">滾輪縮放</span>
            <span className="map-2d__hint-touch">雙指縮放</span>
          </span>
        </p>
      </div>

      <MapCredit>
        底圖借用
        <a href={BASEMAP.commonsUrl} target="_blank" rel="noreferrer">
          {BASEMAP.credit}
        </a>
        {BASEMAP.license ? `（${BASEMAP.license}）` : ''}
        。現代東亞地勢，與春秋戰國、東漢三國共用，不按時代換古圖。都邑用秦漢名（咸陽、長安、洛陽、彭城、滎陽）。海岸沿底圖陸地收回；內陸界順著黃河、長江、秦嶺、太行、南嶺的大勢，未能逐郡處為示意。行軍沿河谷、崤函、鴻溝與塞外，不穿秦嶺。{QINHAN_TERRITORY_NOTE}
      </MapCredit>
    </div>
  )
}
