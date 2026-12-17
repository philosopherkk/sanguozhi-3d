import { memo, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { MarchRoute } from '../../data/marchRoutes'
import {
  barbedArrowPoints,
  buildSmoothedRoute,
  chevronPath,
} from '../../lib/routeGeometry'

/**
 * 預設由該年起再留十五年。
 * 春秋戰國、秦漢、十六國南北朝、隋唐傳 0：只顯示標示那一年，不向後延伸。
 */
export const MARCH_ROUTE_VISIBLE_YEARS = 15
export const MARCH_ROUTE_SAME_YEAR = 0

export function isMarchRouteVisible(
  routeYear: number,
  selectedYear: number,
  extraYears = MARCH_ROUTE_VISIBLE_YEARS,
): boolean {
  return selectedYear >= routeYear && selectedYear <= routeYear + extraYears
}

/**
 * 軍圖箭頭螢幕尺寸：精巧俐落，尖端精準落於目標城邑／戰場座標，不再越界吞沒地名。
 * 不隨地圖縮放變大。
 */
const ARROW_LENGTH_PX = { hot: 15, rest: 12.5 }
const ARROW_WIDTH_PX = { hot: 14, rest: 11.5 }
const CHEVRON_SPACING_PX = 135

interface LabelAnchor {
  x: number
  y: number
  anchor: 'start' | 'end'
  tipX: number
  tipY: number
}

interface LabelShift {
  dx: number
  dy: number
}

interface LabelBox {
  id: string
  x: number
  y: number
  w: number
  h: number
}

/** 終點附近先錯開，再按實際字框把仍然相交的說明推開。 */
function labelAnchors(routes: MarchRoute[], markerScale: number): Map<string, LabelAnchor> {
  const placed: { x: number; y: number }[] = []
  const out = new Map<string, LabelAnchor>()
  for (const route of routes) {
    const pts = route.points
    if (pts.length === 0) continue
    const last = pts[pts.length - 1]
    const prev = pts[pts.length - 2] ?? last
    const dx = last[0] - prev[0]
    const dy = last[1] - prev[1]
    const len = Math.hypot(dx, dy) || 1
    const ux = dx / len
    const uy = dy / len
    const px = -uy
    const py = ux
    let slot = 0
    for (const earlier of placed) {
      if (Math.hypot(last[0] - earlier.x, last[1] - earlier.y) < 90 * markerScale) slot += 1
    }
    placed.push({ x: last[0], y: last[1] })
    const side = slot % 2 === 0 ? 1 : -1
    const ring = Math.floor(slot / 2)
    out.set(route.id, {
      x: last[0] + ux * (18 * markerScale) + px * side * (24 * markerScale),
      y: last[1] + uy * (8 * markerScale) + py * side * ((30 + ring * 38) * markerScale),
      anchor: side > 0 ? 'start' : 'end',
      tipX: last[0],
      tipY: last[1],
    })
  }
  return out
}

function boxesOverlap(a: LabelBox, b: LabelBox, pad: number): boolean {
  return a.x < b.x + b.w + pad && a.x + a.w + pad > b.x && a.y < b.y + b.h + pad && a.y + a.h + pad > b.y
}

function pushApart(placed: LabelBox[], pad: number) {
  const order = placed.map((box, index) => ({ index, y: box.y, x: box.x }))
  order.sort((a, b) => a.y - b.y || a.x - b.x)
  for (const item of order) {
    let guard = 0
    while (guard < 24) {
      const hit = placed.find(
        (other, index) => index !== item.index && boxesOverlap(placed[item.index], other, pad),
      )
      if (!hit) break
      const overlapY =
        Math.min(placed[item.index].y + placed[item.index].h, hit.y + hit.h) -
        Math.max(placed[item.index].y, hit.y)
      placed[item.index].y += overlapY + pad
      guard += 1
    }
  }
}

function keepInside(
  box: LabelBox,
  bounds: { width: number; height: number; margin: number },
) {
  const maxX = Math.max(bounds.margin, bounds.width - bounds.margin - box.w)
  const maxY = Math.max(bounds.margin, bounds.height - bounds.margin - box.h)
  box.x = Math.min(Math.max(box.x, bounds.margin), maxX)
  box.y = Math.min(Math.max(box.y, bounds.margin), maxY)
}

/** 由上至下推開相交說明，並把字框留在底圖裡面。 */
function separateLabels(
  boxes: LabelBox[],
  pad: number,
  bounds?: { width: number; height: number; margin: number },
): Record<string, LabelShift> {
  const placed = boxes.map((box) => ({ ...box }))
  pushApart(placed, pad)
  if (bounds) {
    for (const box of placed) keepInside(box, bounds)
    pushApart(placed, pad)
  }
  const shifts: Record<string, LabelShift> = {}
  for (let i = 0; i < boxes.length; i += 1) {
    shifts[boxes[i].id] = {
      dx: placed[i].x - boxes[i].x,
      dy: placed[i].y - boxes[i].y,
    }
  }
  return shifts
}

function sameShifts(a: Record<string, LabelShift>, b: Record<string, LabelShift>): boolean {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)])
  for (const key of keys) {
    const left = a[key]
    const right = b[key]
    if (!left || !right) return false
    if (Math.abs(left.dx - right.dx) > 0.5 || Math.abs(left.dy - right.dy) > 0.5) return false
  }
  return true
}

function RouteOverlayInner({
  routes,
  year,
  colorFor,
  formatYear = (y) => String(y),
  markerScale = 1,
  visibleYears = MARCH_ROUTE_VISIBLE_YEARS,
}: {
  routes: MarchRoute[]
  year: number
  colorFor: (faction: string) => string
  /** 預設直接顯示數字。春秋戰國傳入「前632」這類標示，不改三國既有呼叫。 */
  formatYear?: (year: number) => string
  /** 底圖像素變大時放大箭頭與地名偏移，筆畫仍用 non-scaling-stroke。 */
  markerScale?: number
  /** 向後再顯示幾年。0 表示只顯示路線標示的那一年。 */
  visibleYears?: number
}) {
  const visible = routes.filter((r) =>
    isMarchRouteVisible(r.year, year, visibleYears),
  )
  const anchors = useMemo(
    () => labelAnchors(visible, markerScale),
    [visible, markerScale],
  )
  const [shifts, setShifts] = useState<Record<string, LabelShift>>({})
  const [pxPerUnit, setPxPerUnit] = useState(0.45)
  const [hoveredId, setHoveredId] = useState<string | null>(null)
  const groupRef = useRef<SVGGElement>(null)
  const textRefs = useRef(new Map<string, SVGTextElement>())
  const signature = visible.map((route) => route.id).join('|')

  useLayoutEffect(() => {
    const group = groupRef.current
    if (!group) return

    let cancelled = false
    const svg = group.ownerSVGElement
    const layout = () => {
      if (cancelled) return
      const scaleCtm = group.getScreenCTM()
      const nextPx = scaleCtm ? Math.hypot(scaleCtm.a, scaleCtm.b) || 0.45 : 0.45
      setPxPerUnit((prev) => (Math.abs(prev - nextPx) < 0.02 ? prev : nextPx))
      const nodes: { id: string; el: SVGTextElement }[] = []
      for (const route of visible) {
        const el = textRefs.current.get(route.id)
        if (el) nodes.push({ id: route.id, el })
      }
      if (nodes.length === 0) {
        setShifts((prev) => (Object.keys(prev).length === 0 ? prev : {}))
        return
      }
      const ctm = nodes[0].el.getScreenCTM()
      const currentPx = ctm ? Math.hypot(ctm.a, ctm.b) || 1 : 1
      const pad = 10 / currentPx
      const boxes: LabelBox[] = nodes.map(({ id, el }) => {
        const box = el.getBBox()
        return { id, x: box.x, y: box.y, w: box.width, h: box.height }
      })
      const view = svg?.viewBox.baseVal
      const bounds =
        view && view.width > 0 && view.height > 0
          ? { width: view.width, height: view.height, margin: 12 / currentPx }
          : undefined
      const next = separateLabels(boxes, pad, bounds)
      setShifts((prev) => (sameShifts(prev, next) ? prev : next))
    }

    layout()
    const observer = svg ? new ResizeObserver(layout) : null
    if (svg && observer) observer.observe(svg)
    const fonts = document.fonts
    if (fonts?.ready) void fonts.ready.then(layout)
    return () => {
      cancelled = true
      observer?.disconnect()
    }
    // signature 已涵蓋可見路線；visible 每次 render 都是新陣列，不能放進依賴。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature])

  // 懸停之路線置頂繪製，避免被相鄰路線遮擋
  const ordered = useMemo(() => {
    if (!hoveredId) return visible
    const rest = visible.filter((r) => r.id !== hoveredId)
    const focused = visible.find((r) => r.id === hoveredId)
    return focused ? [...rest, focused] : visible
  }, [visible, hoveredId])

  return (
    <g className="map-routes" ref={groupRef} pointerEvents="none">
      {ordered.map((r) => {
        const hot = Math.abs(r.year - year) <= 8
        const isSea = r.kind === 'sea'
        const isHovered = hoveredId === r.id
        const dimmed = hoveredId !== null && !isHovered

        const arrowLenPx = isHovered
          ? ARROW_LENGTH_PX.hot + 2
          : hot
            ? ARROW_LENGTH_PX.hot
            : ARROW_LENGTH_PX.rest
        const arrowWidPx = isHovered
          ? ARROW_WIDTH_PX.hot + 2
          : hot
            ? ARROW_WIDTH_PX.hot
            : ARROW_WIDTH_PX.rest
        const safePx = Math.max(pxPerUnit, 0.08)
        const arrowLen = arrowLenPx / safePx
        const arrowWid = arrowWidPx / safePx
        const trimEnd = arrowLen * 0.68
        const chevronSpacing = CHEVRON_SPACING_PX / safePx

        const geom = buildSmoothedRoute(r.points, trimEnd, chevronSpacing)
        if (!geom) return null

        const head = barbedArrowPoints(geom.end, geom.endDir, arrowLen, arrowWid)
        const originRadius = (isHovered ? 4.8 : hot ? 4.1 : 3.4) / safePx
        const originInnerRadius = originRadius * 0.44
        const waypointRadius = (isHovered ? 2.4 : 1.9) / safePx
        const targetRingRadius = (isHovered ? 4.6 : 3.5) / safePx
        const chevronSize = (isHovered ? 8.5 : 7.0) / safePx

        const anchor = anchors.get(r.id)
        const shift = shifts[r.id] ?? { dx: 0, dy: 0 }
        const color = colorFor(r.faction)
        const label = `${formatYear(r.year)} ${r.name}${isSea ? '（海路）' : ''}`

        const labelX = anchor ? anchor.x + shift.dx : 0
        const labelY = anchor ? anchor.y + shift.dy : 0
        const labelDistPx = anchor
          ? Math.hypot(labelX - anchor.tipX, labelY - anchor.tipY) * safePx
          : 0
        const showLeader = anchor && (isHovered || labelDistPx > 46)

        const haloW = isHovered ? 9.2 : hot ? 7.4 : 5.6
        const casingW = isHovered ? 6.0 : hot ? 4.8 : 3.6
        const coreW = isHovered ? 3.5 : hot ? 2.8 : 2.1
        const seaDash = hot ? '10 6' : '8 5'

        return (
          <g
            key={r.id}
            style={{
              opacity: dimmed ? 0.28 : 1,
              transition: 'opacity 0.16s ease',
            }}
          >
            {/* 柔和羊皮紙底暈：提升地形底圖上的可讀性，同時避免過寬遮蔽河谷與海岸 */}
            <path
              d={geom.d}
              fill="none"
              stroke={isSea ? '#e8f4fa' : '#fff6df'}
              strokeOpacity={isHovered ? 0.88 : 0.72}
              strokeWidth={haloW}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray={isSea ? seaDash : undefined}
              vectorEffect="non-scaling-stroke"
            />
            {/* 深墨外廓：在亮暗地形上皆維持銳利邊界 */}
            <path
              d={geom.d}
              fill="none"
              stroke="#18150f"
              strokeOpacity={0.92}
              strokeWidth={casingW}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray={isSea ? seaDash : undefined}
              vectorEffect="non-scaling-stroke"
            />
            {/* 勢力主色線身 */}
            <path
              d={geom.d}
              fill="none"
              stroke={color}
              strokeOpacity={1}
              strokeWidth={coreW}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray={isSea ? seaDash : undefined}
              vectorEffect="non-scaling-stroke"
            />
            {/* 沿途方向小箭號（長距離進軍一目了然） */}
            {geom.chevrons.map((c, idx) => (
              <g key={`ch-${idx}`}>
                <path
                  d={chevronPath(c, chevronSize)}
                  fill="none"
                  stroke="#18150f"
                  strokeWidth={isHovered ? 3.4 : 2.8}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  vectorEffect="non-scaling-stroke"
                />
                <path
                  d={chevronPath(c, chevronSize)}
                  fill="none"
                  stroke="#fff8e8"
                  strokeWidth={isHovered ? 1.8 : 1.4}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  vectorEffect="non-scaling-stroke"
                />
              </g>
            ))}
            {/* 歷史途經城邑／關隘節點 */}
            {geom.waypoints.map((wp, idx) => (
              <circle
                key={`wp-${idx}`}
                cx={wp[0]}
                cy={wp[1]}
                r={waypointRadius}
                fill="#fff6df"
                stroke="#18150f"
                strokeWidth={1.1}
                vectorEffect="non-scaling-stroke"
              />
            ))}
            {/* 起點集結環（精準落於出發地） */}
            <circle
              cx={geom.start[0]}
              cy={geom.start[1]}
              r={originRadius}
              fill={color}
              stroke="#18150f"
              strokeWidth={1.4}
              vectorEffect="non-scaling-stroke"
            />
            <circle
              cx={geom.start[0]}
              cy={geom.start[1]}
              r={originInnerRadius}
              fill="#fff8e8"
            />
            {/* 目標定位細環（於懸停或重點年份標明精準落點） */}
            {isHovered ? (
              <circle
                cx={geom.end[0]}
                cy={geom.end[1]}
                r={targetRingRadius}
                fill="none"
                stroke="#fff6df"
                strokeWidth={1.6}
                vectorEffect="non-scaling-stroke"
              />
            ) : null}
            {/* 倒鉤箭頭（尖端精準錨定於終點座標） */}
            <polygon
              points={head}
              fill={color}
              fillOpacity={0.98}
              stroke="#18150f"
              strokeWidth={1.2}
              vectorEffect="non-scaling-stroke"
              strokeLinejoin="round"
            />
            {/* 透明寬觸控熱區：支援游標懸停聚焦單一路線而不干擾地圖拖曳 */}
            <path
              d={geom.d}
              fill="none"
              stroke="transparent"
              strokeWidth={14}
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
              pointerEvents="stroke"
              style={{ cursor: 'pointer' }}
              onPointerEnter={() => setHoveredId(r.id)}
              onPointerLeave={() => setHoveredId((cur) => (cur === r.id ? null : cur))}
            >
              <title>
                {r.name}（{formatYear(r.year)}）· {r.source}
              </title>
            </path>
            {/* 推開過遠或懸停時以細引線連回終點，避免多路交會時誤判歸屬 */}
            {showLeader ? (
              <line
                x1={anchor.tipX}
                y1={anchor.tipY}
                x2={labelX}
                y2={labelY}
                stroke={isHovered ? '#fff6df' : '#d8ccb0'}
                strokeOpacity={isHovered ? 0.85 : 0.45}
                strokeWidth={isHovered ? 1.2 : 0.8}
                strokeDasharray="3 3"
                vectorEffect="non-scaling-stroke"
              />
            ) : null}
            {anchor ? (
              <text
                ref={(el) => {
                  if (el) textRefs.current.set(r.id, el)
                  else textRefs.current.delete(r.id)
                }}
                x={anchor.x}
                y={anchor.y}
                transform={`translate(${shift.dx} ${shift.dy})`}
                textAnchor={anchor.anchor}
                className="map-route-label"
                fill={isHovered ? '#ffffff' : '#f7edd6'}
                stroke="#18150f"
                strokeWidth={3}
                style={{
                  strokeWidth: 'var(--map-label-stroke, 3)',
                  cursor: 'pointer',
                }}
                paintOrder="stroke"
                pointerEvents="visiblePainted"
                onPointerEnter={() => setHoveredId(r.id)}
                onPointerLeave={() => setHoveredId((cur) => (cur === r.id ? null : cur))}
              >
                {label}
                <title>
                  {r.name}（{formatYear(r.year)}）· {r.source}
                </title>
              </text>
            ) : null}
          </g>
        )
      })}
    </g>
  )
}

export const RouteOverlay = memo(RouteOverlayInner)
