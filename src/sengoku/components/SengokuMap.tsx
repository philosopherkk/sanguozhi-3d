import { useMemo, useRef } from 'react'
import { MapCredit } from '../../components/MapCredit'
import { MapLayerBar } from '../../components/map/MapLayerBar'
import { useMapLayers } from '../../lib/layerUrl'
import { MapRouteLegend } from '../../components/map/MapRouteLegend'
import { RouteOverlay } from '../../components/map/RouteOverlay'
import { MapZoomControls, useMapViewport } from '../../lib/mapViewport'
import { SENGOKU_DAIMYO_LABELS } from '../data/daimyoLabels'
import { SENGOKU_MARCH_ROUTES } from '../data/marchRoutes'
import { SENGOKU_BASEMAP } from '../data/basemaps'
import { SENGOKU_MAP_H, SENGOKU_MAP_W } from '../data/regions'
import {
  SENGOKU_TERRITORY_GEOMETRY_PROVENANCE,
  SENGOKU_TERRITORY_NOTE,
} from '../data/territoryControl'
import { shadesFromZoneControl } from '../data/japanKokugunPaint'
import { formatGeometryProvenance } from '../../components/TerritoryGeometryProvenanceNote'
import { dissolveDomainsByFaction } from '../../lib/factionDissolve'
import { sengokuFactionColor } from '../lib/factionColors'
import { useSengokuSelection } from '../state/SengokuSelectionContext'
import { useSengokuYear } from '../state/SengokuYearContext'
import type { SengokuFactionId } from '../types'

function ringPath(ring: [number, number][]): string {
  return (
    ring
      .map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`)
      .join(' ') + ' Z'
  )
}

function darken(hex: string, amount = 0.35): string {
  const h = hex.replace('#', '')
  if (h.length !== 6) return hex
  const r = Math.round(parseInt(h.slice(0, 2), 16) * (1 - amount))
  const g = Math.round(parseInt(h.slice(2, 4), 16) * (1 - amount))
  const b = Math.round(parseInt(h.slice(4, 6), 16) * (1 - amount))
  return `rgb(${r},${g},${b})`
}

export function SengokuMap() {
  const { year, control, territoryYear } = useSengokuYear()
  const { selectedFaction, selectFaction } = useSengokuSelection()
  const rootRef = useRef<HTMLDivElement>(null)
  // 行軍層預設開啟（2026-11-16 使用者指定三國如此，本槽跟隨）：SENGOKU_MARCH_ROUTES
  // 已有 22 條路線（1546–1615、19 個年份），預設關閉會像三國一樣令新進使用者看不到。
  // 其餘有開關的地圖（周、秦漢、9 個中國槽、9 個日本槽）本來就是預設開啟，本槽是唯一
  // 預設關閉的一個。年份窗口沿用 RouteOverlay 預設（15 年），不另設 SAME_YEAR。
  const {
    layers: {
      territory: showTerritory,
      routes: showRoutes,
      places: showPlaces,
    },
    toggleLayer,
  } = useMapLayers({
    territory: { defaultOpen: true },
    routes: { defaultOpen: true },
    places: { defaultOpen: false },
  })
  const view = useMapViewport(SENGOKU_MAP_W, SENGOKU_MAP_H)
  const basemap = SENGOKU_BASEMAP
  const domains = useMemo(
    () =>
      shadesFromZoneControl(control).map((d) => ({
        ...d,
        faction: d.faction,
      })),
    [control],
  )
  const dissolvedFactions = useMemo(
    () => dissolveDomainsByFaction(domains),
    [domains],
  )
  const daimyoLabels =
    showPlaces || showTerritory
      ? SENGOKU_DAIMYO_LABELS
      : SENGOKU_DAIMYO_LABELS.filter((label) => label.gap)

  return (
    <div className="map-2d" ref={rootRef}>
      <div
        className={`map-2d__basemap-wrap${view.view.scale > 1.01 ? ' map-2d__basemap-wrap--zoomed' : ''}`}
        ref={view.wrapRef}
        onPointerDown={view.onPointerDown}
        onPointerMove={view.onPointerMove}
        onPointerUp={view.onPointerUp}
        onPointerCancel={view.onPointerUp}
      >
        <div className="map-2d__zoom-layer" style={view.layerStyle}>
        {basemap.srcWebp ? (
          <picture>
            <source type="image/webp" srcSet={basemap.srcWebp} />
            <img
              className="map-2d__basemap"
              src={basemap.src}
              alt={basemap.title}
              draggable={false}
            />
          </picture>
        ) : (
          <img
            className="map-2d__basemap"
            src={basemap.src}
            alt={basemap.title}
            draggable={false}
          />
        )}
        <svg
          className="map-2d__overlay"
          viewBox={`0 0 ${SENGOKU_MAP_W} ${SENGOKU_MAP_H}`}
          role="img"
          aria-label="戰國大名勢力示意，點選可篩選人物；滾輪縮放，拖曳平移"
          preserveAspectRatio="xMidYMid meet"
        >
          {showTerritory
            ? domains.map((d) => {
                const active = selectedFaction === d.faction
                const color = sengokuFactionColor(d.faction)
                return (
                  <g key={d.id} className="map-2d__faction">
                    {(d.extraRings ? [d.ring, ...d.extraRings] : [d.ring]).map(
                      (ring, index) => (
                        <path
                          key={index}
                          d={ringPath(ring)}
                          fill={color}
                          fillRule="evenodd"
                          fillOpacity={active ? 0.74 : 0.58}
                          stroke={darken(color, 0.35)}
                          strokeOpacity={0.28}
                          strokeWidth={0.6}
                          strokeDasharray="3 3"
                          strokeLinejoin="round"
                          vectorEffect="non-scaling-stroke"
                          className="map-2d__province"
                          onClick={() => {
                            if (view.suppressClickRef.current) {
                              view.suppressClickRef.current = false
                              return
                            }
                            selectFaction(d.faction as SengokuFactionId)
                          }}
                        >
                          <title>{d.name}</title>
                        </path>
                      ),
                    )}
                  </g>
                )
              })
            : null}
          {showTerritory
            ? dissolvedFactions.map((f) => {
                const active = selectedFaction === f.faction
                const color = sengokuFactionColor(f.faction as SengokuFactionId)
                return (
                  <g key={`frontier-${f.faction}`} pointerEvents="none">
                    <path
                      d={f.outerPath}
                      fill="none"
                      stroke="#1b1710"
                      strokeOpacity={active ? 0.88 : 0.62}
                      strokeWidth={active ? 3.8 : 2.3}
                      strokeLinejoin="round"
                      vectorEffect="non-scaling-stroke"
                    />
                    <path
                      d={f.outerPath}
                      fill="none"
                      stroke={active ? '#fff8ea' : darken(color, 0.22)}
                      strokeOpacity={active ? 0.98 : 0.92}
                      strokeWidth={active ? 1.8 : 1.15}
                      strokeLinejoin="round"
                      vectorEffect="non-scaling-stroke"
                    />
                  </g>
                )
              })
            : null}
          {daimyoLabels.map((label) => (
            <text
              key={`${label.name}-${label.x}-${label.y}`}
              x={label.x}
              y={label.y}
              className="map-place-label"
              fill="#241c14"
              stroke="#fffaf0"
              strokeWidth={3}
              paintOrder="stroke"
              textAnchor="middle"
              dominantBaseline="middle"
              pointerEvents="none"
            >
              {label.name}
            </text>
          ))}
          {showRoutes ? (
            <RouteOverlay
              routes={SENGOKU_MARCH_ROUTES}
              year={year}
              colorFor={sengokuFactionColor}
            />
          ) : null}
        </svg>
        </div>
        <MapZoomControls
          onZoomIn={view.zoomIn}
          onZoomOut={view.zoomOut}
          onReset={view.resetView}
        />
        <MapLayerBar
          showTerritory={showTerritory}
          showRoutes={showRoutes}
          showPlaces={showPlaces}
          onToggleTerritory={() => toggleLayer('territory')}
          onToggleRoutes={() => toggleLayer('routes')}
          onTogglePlaces={() => toggleLayer('places')}
        />
        {showRoutes ? (
          <div className="map-2d__route-legend">
            <MapRouteLegend routes={SENGOKU_MARCH_ROUTES} year={year} />
          </div>
        ) : null}
        <p className="map-2d__basemap-title">
          <span className="map-2d__basemap-name">{basemap.title}</span>
          <span className="map-2d__basemap-meta">
             · 勢力示意採 {territoryYear} 年快照 ·{' '}
            <span className="map-2d__hint-desktop">滾輪縮放，拖曳平移</span>
            <span className="map-2d__hint-touch">雙指縮放</span>
          </span>
        </p>
      </div>
      <MapCredit>
        底圖：
        <a href={basemap.commonsUrl} target="_blank" rel="noreferrer">
          {basemap.credit}
        </a>
        {basemap.license ? `（${basemap.license}）` : ''}
        。現代列島地勢，平安、戰國、幕末、江戶共用，不按時代換古圖。域界為 CODH 舊國境界資料（CC BY-NC 4.0）。{SENGOKU_TERRITORY_NOTE}{' '}
        {formatGeometryProvenance(SENGOKU_TERRITORY_GEOMETRY_PROVENANCE)}大名用漢字。渡海只標文祿。
      </MapCredit>
    </div>
  )
}
