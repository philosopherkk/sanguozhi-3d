/**
 * 同勢力疆域外輪廓融合工具（供 EraMapView 與 SengokuMap 使用）。
 *
 * 將同一勢力轄下相鄰子區塊以 polygon-clipping 求聯集，消除勢力內部的生硬直線接縫；
 * 外疆界以醒目雙層國界線呈現，內部子區分界退為極細虛線供點擊與辨識區域。
 */
import polygonClipping from 'polygon-clipping'

export type RingPt = [number, number]

export interface DissolvableDomain {
  id: string
  faction: string
  ring?: RingPt[]
  extraRings?: RingPt[][]
  d?: string
}

export interface DissolvedFaction {
  faction: string
  /** 融合後的外疆界 SVG path（保留內孔，搭配 fillRule="evenodd"） */
  outerPath: string
}

const parsedPathCache = new Map<string, RingPt[][]>()

/** 將僅含 M/L/Z 的 SVG path 解析為閉合環列。 */
export function parseSimpleSvgRings(d: string): RingPt[][] {
  const hit = parsedPathCache.get(d)
  if (hit) return hit
  const rings: RingPt[][] = []
  let cur: RingPt[] = []
  const re = /([MLZmlz])\s*(?:(-?[\d.]+)[,\s]+(-?[\d.]+))?/g
  let m: RegExpExecArray | null
  while ((m = re.exec(d)) !== null) {
    const cmd = m[1].toUpperCase()
    if (cmd === 'M') {
      if (cur.length >= 3) rings.push(cur)
      cur = []
      if (m[2] !== undefined && m[3] !== undefined) {
        cur.push([parseFloat(m[2]), parseFloat(m[3])])
      }
    } else if (cmd === 'L' && m[2] !== undefined && m[3] !== undefined) {
      cur.push([parseFloat(m[2]), parseFloat(m[3])])
    } else if (cmd === 'Z') {
      if (cur.length >= 3) rings.push(cur)
      cur = []
    }
  }
  if (cur.length >= 3) rings.push(cur)
  parsedPathCache.set(d, rings)
  return rings
}

function closeRing(ring: RingPt[]): RingPt[] {
  if (ring.length < 3) return ring
  const [x0, y0] = ring[0]
  const [xn, yn] = ring[ring.length - 1]
  if (Math.abs(x0 - xn) < 1e-6 && Math.abs(y0 - yn) < 1e-6) return ring
  return [...ring, [x0, y0]]
}

/** 計算帶號面積（用以將相鄰域的微小浮點縫隙交由聯集處理，同時保留真洞）。 */
function ringToPath(ring: RingPt[]): string {
  return (
    ring
      .map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`)
      .join(' ') + ' Z'
  )
}

function geomToPath(geom: polygonClipping.MultiPolygon): string {
  const parts: string[] = []
  for (const poly of geom) {
    for (const ring of poly) {
      if (!ring || ring.length < 4) continue
      const pts: RingPt[] = []
      for (const p of ring) {
        if (Array.isArray(p) && p.length >= 2) {
          pts.push([Number(p[0]), Number(p[1])])
        }
      }
      if (pts.length >= 3) parts.push(ringToPath(pts))
    }
  }
  return parts.join(' ')
}

function ringsForDomain(domain: DissolvableDomain): RingPt[][] {
  if (domain.d) return parseSimpleSvgRings(domain.d)
  const out: RingPt[][] = []
  if (domain.ring && domain.ring.length >= 3) out.push(domain.ring)
  if (domain.extraRings) {
    for (const r of domain.extraRings) {
      if (r.length >= 3) out.push(r)
    }
  }
  return out
}

const dissolveMemo = new Map<string, DissolvedFaction[]>()
const MAX_MEMO = 160

/**
 * 依勢力融合子區塊外輪廓。
 * 對於極高頂點數（如幕末藩 mesh 數十萬點）自動回退直接拼接 path，避免主執行緒卡頓。
 */
export function dissolveDomainsByFaction(
  domains: DissolvableDomain[],
): DissolvedFaction[] {
  const key = domains.map((d) => `${d.id}:${d.faction}`).join('|')
  const cached = dissolveMemo.get(key)
  if (cached) return cached

  const grouped = new Map<string, DissolvableDomain[]>()
  for (const d of domains) {
    if (!d.faction) continue
    const list = grouped.get(d.faction) ?? []
    list.push(d)
    grouped.set(d.faction, list)
  }

  const out: DissolvedFaction[] = []
  for (const [faction, list] of grouped) {
    const allRings: RingPt[][] = []
    let vertexCount = 0
    for (const item of list) {
      const rings = ringsForDomain(item)
      for (const r of rings) {
        allRings.push(r)
        vertexCount += r.length
      }
    }
    if (allRings.length === 0) continue

    // 單一區塊或超大頂點網格（如幕末三百藩細分網格）直接輸出原始輪廓，保持流暢
    if (list.length === 1 || vertexCount > 18000) {
      const outerPath = list
        .map((item) =>
          item.d
            ? item.d
            : ringsForDomain(item).map(ringToPath).join(' '),
        )
        .filter(Boolean)
        .join(' ')
      if (outerPath) out.push({ faction, outerPath })
      continue
    }

    try {
      const pieces: polygonClipping.MultiPolygon[] = allRings
        .filter((r) => r.length >= 3)
        .map((r) => [[closeRing(r)]])
      if (pieces.length === 0) continue
      const united =
        pieces.length === 1
          ? pieces[0]
          : polygonClipping.union(pieces[0], ...pieces.slice(1))
      const outerPath = geomToPath(united)
      if (outerPath) {
        out.push({ faction, outerPath })
        continue
      }
    } catch {
      // 幾何容錯回退：若個別退化環導致聯集拋錯，改以原環拼接確保不空白
    }
    const fallback = allRings.map(ringToPath).join(' ')
    if (fallback) out.push({ faction, outerPath: fallback })
  }

  if (dissolveMemo.size >= MAX_MEMO) dissolveMemo.clear()
  dissolveMemo.set(key, out)
  return out
}
