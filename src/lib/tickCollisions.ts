/**
 * 年代滑桿刻度防撞：依容器實際像素寬度計算年份文字與事件標籤寬度，
 * 確保任何視口寬度皆不重疊；過密年份收作圓點或半透明點擊位。
 */

export type TickItem = { year: number; label?: string }
export type TickView = {
  year: number
  pct: number
  label?: string
  showYear: boolean
  showLabel: boolean
  /** 圓點能就位先畫；無法就位就留空（不要壓住鄰近的標籤） */
  showDot: boolean
  /** 年、標籤、圓點都放不下：先收作半透明的點擊位 */
  faint: boolean
}

export function layoutTicks(
  items: TickItem[],
  yearMin: number,
  yearMax: number,
  activeYear?: number,
  widthPx = 1280,
): TickView[] {
  const span = yearMax - yearMin || 1
  const safeWidth = Math.max(widthPx, 240)
  // 依實寬換算像素為百分比：保證寬窄視口都不會低估中文與數字寬度。
  const pxToPct = (px: number) => (px / safeWidth) * 100
  const gapPct = pxToPct(8)
  const DOT_HALF = pxToPct(8)

  const inRange = items.filter((t) => t.year >= yearMin && t.year <= yearMax)
  const laid = inRange.map((t) => {
    const yearChars = t.year < 0 ? String(-t.year).length + 1 : String(t.year).length
    const yearHalf = pxToPct(yearChars * 8 + 10) * 0.5
    const labelLen = (t.label || '').length
    const labelHalf = labelLen > 0 ? pxToPct(labelLen * 13 + 12) * 0.5 : 0
    const pct = Math.min(100, Math.max(0, ((t.year - yearMin) / span) * 100))
    return { ...t, pct, yearHalf, labelHalf }
  })

  const placed: [number, number][] = []
  const free = (l: number, r: number) =>
    placed.every(([pl, pr]) => l >= pr + gapPct || r <= pl - gapPct)
  const claim = (l: number, r: number) => placed.push([l, r])

  // 貼邊：接近 0% 與 100% 的標籤會溢出滑桿，改採單邊靠齊
  const box = (pct: number, half: number): [number, number] => {
    if (pct <= 4 || pct <= half) return [0, 2 * half]
    if (pct >= 96 || pct >= 100 - half) return [100 - 2 * half, 100]
    return [pct - half, pct + half]
  }

  const shown = laid.map(() => ({ okLabel: false, okYear: false, okDot: false }))
  laid.forEach((t, i) => {
    const full = Math.max(t.labelHalf, t.yearHalf)
    if (t.labelHalf > 0 && free(...box(t.pct, full))) {
      shown[i].okLabel = true
      shown[i].okYear = true
      claim(...box(t.pct, full))
      return
    }
    if (free(...box(t.pct, t.yearHalf))) {
      shown[i].okYear = true
      claim(...box(t.pct, t.yearHalf))
      return
    }
    if (t.labelHalf > 0 && free(...box(t.pct, t.labelHalf))) {
      shown[i].okLabel = true
      claim(...box(t.pct, t.labelHalf))
      return
    }
    if (free(...box(t.pct, DOT_HALF))) {
      shown[i].okDot = true
      claim(...box(t.pct, DOT_HALF))
    }
  })

  const ai = activeYear === undefined ? -1 : laid.findIndex((t) => t.year === activeYear)
  if (ai >= 0) {
    // 當前年必須清晰可見：移除與其重疊的鄰近刻度
    const t = laid[ai]
    const [lo, hi] = box(t.pct, Math.max(t.labelHalf, t.yearHalf))
    for (let j = 0; j < laid.length; j++) {
      if (j === ai) continue
      const s = shown[j]
      const half = Math.max(
        s.okLabel ? laid[j].labelHalf : 0,
        s.okYear ? laid[j].yearHalf : 0,
        s.okDot ? DOT_HALF : 0,
      )
      if (half <= 0) continue
      const [l, r] = box(laid[j].pct, half)
      if (!(l >= hi + gapPct || r <= lo - gapPct)) {
        shown[j] = { okLabel: false, okYear: false, okDot: false }
      }
    }
    if (t.labelHalf > 0) shown[ai].okLabel = true
    shown[ai].okYear = true
  }

  return laid.map((t, i) => ({
    year: t.year,
    pct: t.pct,
    label: t.label,
    showYear: shown[i].okYear,
    showLabel: shown[i].okLabel,
    showDot: shown[i].okDot,
    faint: !shown[i].okYear && !shown[i].okLabel && !shown[i].okDot,
  }))
}
