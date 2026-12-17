/**
 * 行軍路線幾何工具：向心 Catmull-Rom 樣條、端點精準收口、倒鉤箭頭與方向標記。
 *
 * 所有曲線均嚴格通過每個歷史途經點，且箭頭尖端精準落於終點座標（不再越過目標城邑）。
 */

export type Pt = [number, number]

export interface RouteChevron {
  x: number
  y: number
  ux: number
  uy: number
}

export interface SmoothedRoute {
  /** 主路徑 SVG d（已依箭頭長度於末端平滑收口） */
  d: string
  /** 精準起點 */
  start: Pt
  /** 精準終點（箭頭尖端錨點） */
  end: Pt
  /** 抵達終點之單位切向量 */
  endDir: Pt
  /** 去重後之歷史途經點（不含首尾） */
  waypoints: Pt[]
  /** 沿途方向小箭號（長路線輔助辨向） */
  chevrons: RouteChevron[]
  /** 折線估算總長度（使用者座標單位） */
  totalLen: number
}

function dist(a: Pt, b: Pt): number {
  return Math.hypot(b[0] - a[0], b[1] - a[1])
}

/** 去除連續重複或過近點，避免樣條分母為零。 */
export function dedupePoints(points: Pt[]): Pt[] {
  const out: Pt[] = []
  for (const pt of points) {
    if (out.length === 0 || dist(out[out.length - 1], pt) > 1e-3) {
      out.push(pt)
    }
  }
  return out
}

interface CubicSeg {
  p0: Pt
  c1: Pt
  c2: Pt
  p3: Pt
}

/**
 * 向心 Catmull-Rom 轉三次貝茲段（alpha = 0.5），並限制控制柄長度不超過該段 0.36 倍，
 * 確保曲線流暢通過每個途經點、不產生自交迴圈、亦不向海面或山脈外大幅鼓出。
 */
function buildCubicSegments(pts: Pt[]): CubicSeg[] {
  const n = pts.length
  if (n < 2) return []
  if (n === 2) {
    const [p0, p3] = pts
    const c1: Pt = [p0[0] + (p3[0] - p0[0]) / 3, p0[1] + (p3[1] - p0[1]) / 3]
    const c2: Pt = [p0[0] + ((p3[0] - p0[0]) * 2) / 3, p0[1] + ((p3[1] - p0[1]) * 2) / 3]
    return [{ p0, c1, c2, p3 }]
  }

  const segs: CubicSeg[] = []
  for (let i = 0; i < n - 1; i += 1) {
    const p1 = pts[i]
    const p2 = pts[i + 1]
    const p0: Pt =
      i === 0 ? [2 * p1[0] - p2[0], 2 * p1[1] - p2[1]] : pts[i - 1]
    const p3: Pt =
      i === n - 2 ? [2 * p2[0] - p1[0], 2 * p2[1] - p1[1]] : pts[i + 2]

    const d01 = Math.max(dist(p0, p1), 1e-3)
    const d12 = Math.max(dist(p1, p2), 1e-3)
    const d23 = Math.max(dist(p2, p3), 1e-3)

    const t01 = Math.sqrt(d01)
    const t12 = Math.sqrt(d12)
    const t23 = Math.sqrt(d23)

    // 向心切線（Barry-Goldman / Yuksel 公式）
    const m1x =
      (p1[0] - p0[0]) / t01 - (p2[0] - p0[0]) / (t01 + t12) + (p2[0] - p1[0]) / t12
    const m1y =
      (p1[1] - p0[1]) / t01 - (p2[1] - p0[1]) / (t01 + t12) + (p2[1] - p1[1]) / t12
    const m2x =
      (p2[0] - p1[0]) / t12 - (p3[0] - p1[0]) / (t12 + t23) + (p3[0] - p2[0]) / t23
    const m2y =
      (p2[1] - p1[1]) / t12 - (p3[1] - p1[1]) / (t12 + t23) + (p3[1] - p2[1]) / t23

    let h1x = (m1x * t12) / 3
    let h1y = (m1y * t12) / 3
    let h2x = (m2x * t12) / 3
    let h2y = (m2y * t12) / 3

    // 限制控制柄長度避免尖角處大幅越界
    const maxHandle = d12 * 0.36
    const h1Len = Math.hypot(h1x, h1y)
    if (h1Len > maxHandle) {
      const k = maxHandle / h1Len
      h1x *= k
      h1y *= k
    }
    const h2Len = Math.hypot(h2x, h2y)
    if (h2Len > maxHandle) {
      const k = maxHandle / h2Len
      h2x *= k
      h2y *= k
    }

    segs.push({
      p0: p1,
      c1: [p1[0] + h1x, p1[1] + h1y],
      c2: [p2[0] - h2x, p2[1] - h2y],
      p3: p2,
    })
  }
  return segs
}

function evalCubic(seg: CubicSeg, t: number): Pt {
  const u = 1 - t
  const b0 = u * u * u
  const b1 = 3 * u * u * t
  const b2 = 3 * u * t * t
  const b3 = t * t * t
  return [
    b0 * seg.p0[0] + b1 * seg.c1[0] + b2 * seg.c2[0] + b3 * seg.p3[0],
    b0 * seg.p0[1] + b1 * seg.c1[1] + b2 * seg.c2[1] + b3 * seg.p3[1],
  ]
}

function evalCubicDeriv(seg: CubicSeg, t: number): Pt {
  const u = 1 - t
  const dx =
    3 * u * u * (seg.c1[0] - seg.p0[0]) +
    6 * u * t * (seg.c2[0] - seg.c1[0]) +
    3 * t * t * (seg.p3[0] - seg.c2[0])
  const dy =
    3 * u * u * (seg.c1[1] - seg.p0[1]) +
    6 * u * t * (seg.c2[1] - seg.c1[1]) +
    3 * t * t * (seg.p3[1] - seg.c2[1])
  return [dx, dy]
}

/** De Casteljau 細分，取 [0, t] 子段，使末端精準退回箭頭頸部。 */
function splitCubicLeft(seg: CubicSeg, t: number): CubicSeg {
  const lerp = (a: Pt, b: Pt): Pt => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
  const q0 = lerp(seg.p0, seg.c1)
  const q1 = lerp(seg.c1, seg.c2)
  const q2 = lerp(seg.c2, seg.p3)
  const r0 = lerp(q0, q1)
  const r1 = lerp(q1, q2)
  const s0 = lerp(r0, r1)
  return { p0: seg.p0, c1: q0, c2: r0, p3: s0 }
}

function segLengthApprox(seg: CubicSeg, steps = 10): number {
  let acc = 0
  let prev = seg.p0
  for (let i = 1; i <= steps; i += 1) {
    const cur = evalCubic(seg, i / steps)
    acc += dist(prev, cur)
    prev = cur
  }
  return acc
}

function fmt(n: number): string {
  return Number.isFinite(n) ? n.toFixed(2) : '0'
}

/**
 * 建構平滑行軍路徑、終點切線與沿途方向標記。
 * trimEndUserLen：末端收口長度（使用者座標），讓箭頭尖端恰好落在終點且不被粗線蓋住。
 */
export function buildSmoothedRoute(
  rawPoints: Pt[],
  trimEndUserLen: number,
  chevronSpacingUserLen: number,
): SmoothedRoute | null {
  const pts = dedupePoints(rawPoints)
  if (pts.length < 2) return null

  const segs = buildCubicSegments(pts)
  const segLens = segs.map((s) => segLengthApprox(s))
  const totalLen = segLens.reduce((a, b) => a + b, 0)
  if (totalLen < 1e-3) return null

  // 計算終點切向量（取末端穩定方向，退化時回退末兩點連線）
  const lastSeg = segs[segs.length - 1]
  let [dx, dy] = evalCubicDeriv(lastSeg, 0.98)
  let dLen = Math.hypot(dx, dy)
  if (dLen < 1e-4) {
    dx = lastSeg.p3[0] - lastSeg.p0[0]
    dy = lastSeg.p3[1] - lastSeg.p0[1]
    dLen = Math.hypot(dx, dy) || 1
  }
  const endDir: Pt = [dx / dLen, dy / dLen]

  // 計算修剪後繪製段（最多收掉總長 42%，短路線保持線身可見）
  const trim = Math.min(Math.max(0, trimEndUserLen), totalLen * 0.42)
  let remain = trim
  const drawSegs = segs.slice()
  while (drawSegs.length > 0 && remain > 1e-3) {
    const idx = drawSegs.length - 1
    const len = segLens[idx]
    if (remain >= len && drawSegs.length > 1) {
      remain -= len
      drawSegs.pop()
    } else {
      const keepRatio = Math.max(0.08, 1 - remain / Math.max(len, 1e-3))
      drawSegs[idx] = splitCubicLeft(drawSegs[idx], keepRatio)
      remain = 0
    }
  }

  let d = `M${fmt(pts[0][0])},${fmt(pts[0][1])}`
  for (const s of drawSegs) {
    d += ` C${fmt(s.c1[0])},${fmt(s.c1[1])} ${fmt(s.c2[0])},${fmt(s.c2[1])} ${fmt(s.p3[0])},${fmt(s.p3[1])}`
  }

  // 在長路線中段放 1–3 枚方向小箭號，避開起點與終點箭頭範圍
  const chevrons: RouteChevron[] = []
  if (chevronSpacingUserLen > 0 && totalLen >= chevronSpacingUserLen * 1.45) {
    const count = Math.min(3, Math.max(1, Math.floor(totalLen / chevronSpacingUserLen) - 1))
    const marginStart = Math.max(totalLen * 0.16, trim * 1.4)
    const marginEnd = Math.max(totalLen * 0.18, trim * 2.0)
    const span = totalLen - marginStart - marginEnd
    if (span > chevronSpacingUserLen * 0.35) {
      for (let k = 0; k < count; k += 1) {
        const targetS = marginStart + ((k + 0.5) / count) * span
        let acc = 0
        for (let i = 0; i < segs.length; i += 1) {
          if (acc + segLens[i] >= targetS || i === segs.length - 1) {
            const t = Math.min(1, Math.max(0, (targetS - acc) / Math.max(segLens[i], 1e-3)))
            const p = evalCubic(segs[i], t)
            const [vx, vy] = evalCubicDeriv(segs[i], t)
            const vLen = Math.hypot(vx, vy)
            if (vLen > 1e-4) {
              chevrons.push({ x: p[0], y: p[1], ux: vx / vLen, uy: vy / vLen })
            }
            break
          }
          acc += segLens[i]
        }
      }
    }
  }

  return {
    d,
    start: pts[0],
    end: pts[pts.length - 1],
    endDir,
    waypoints: pts.slice(1, -1),
    chevrons,
    totalLen,
  }
}

/**
 * 倒鉤軍圖箭頭：尖端精準落於 tip（目標城邑／戰場座標），尾翼內凹形成俐落鋒面。
 */
export function barbedArrowPoints(
  tip: Pt,
  dir: Pt,
  length: number,
  width: number,
): string {
  const [ux, uy] = dir
  const px = -uy
  const py = ux
  const bx = tip[0] - ux * length
  const by = tip[1] - uy * length
  const notchX = tip[0] - ux * (length * 0.72)
  const notchY = tip[1] - uy * (length * 0.72)
  const half = width / 2
  const leftX = bx + px * half
  const leftY = by + py * half
  const rightX = bx - px * half
  const rightY = by - py * half
  return `${fmt(tip[0])},${fmt(tip[1])} ${fmt(leftX)},${fmt(leftY)} ${fmt(notchX)},${fmt(notchY)} ${fmt(rightX)},${fmt(rightY)}`
}

/** 沿途方向小箭號（V 形折線路徑）。 */
export function chevronPath(c: RouteChevron, size: number): string {
  const px = -c.uy
  const py = c.ux
  const tipX = c.x + c.ux * (size * 0.55)
  const tipY = c.y + c.uy * (size * 0.55)
  const backX = c.x - c.ux * (size * 0.45)
  const backY = c.y - c.uy * (size * 0.45)
  const wing = size * 0.58
  return `M${fmt(backX + px * wing)},${fmt(backY + py * wing)} L${fmt(tipX)},${fmt(tipY)} L${fmt(backX - px * wing)},${fmt(backY - py * wing)}`
}
