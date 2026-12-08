/**
 * 時間軸觸發圖（sparkline）的資料層：把各時代的勢力控制快照換算成
 * 堆疊面積圖可用的百分比序列，供 ScrubberSparklineChart 呈現。
 * 純函式、不碰 React。
 */

/** 某一年的勢力佔比原始值（鍵為勢力 id，值可以是區數或面積百分比）。 */
export interface SparklineSnapshot {
  year: number
  shares: Record<string, number>
}

/** 圖例與面積圖共用的一條序列。 */
export interface SparklineSeries {
  key: string
  name: string
  color: string
}

/** 堆疊面積圖的資料：每個點是一年的百分比（鍵為序列 key，另含 year）。 */
export interface SparklineData {
  points: Record<string, number>[]
  series: SparklineSeries[]
}

/** 折疊後的「其他勢力」序列鍵（圖例與 tooltip 共用）。 */
export const SPARKLINE_OTHER_KEY = '__other__'

/** 「其他勢力」的圖例名稱與顏色（對比淺色面板 #fefbf4 已達 3:1）。 */
export const SPARKLINE_OTHER_NAME = '其他勢力'
export const SPARKLINE_OTHER_COLOR = '#6b655c'

/**
 * 把「控制鍵 → 勢力 id」換算成「勢力 id → 控制鍵數」；空字串與
 * undefined 不計。控制鍵的個數近似該勢力佔有的區數。
 */
export function countsFromControl(
  control: Record<string, string | undefined> | undefined,
): Record<string, number> {
  const counts: Record<string, number> = {}
  if (!control) return counts
  for (const faction of Object.values(control)) {
    if (!faction) continue
    counts[faction] = (counts[faction] ?? 0) + 1
  }
  return counts
}

export interface BuildSparklineOptions {
  /** 各年的勢力佔比快照（鍵為勢力 id）。 */
  snapshots: readonly SparklineSnapshot[]
  yearMin: number
  yearMax: number
  /** 勢力 id → 色塊顏色（沿用各時代既有的配色函式）。 */
  colorFor: (id: string) => string
  /** 勢力 id → 圖例名稱。 */
  nameFor: (id: string) => string
  /** 圖例最多列幾條勢力序列；超出者折進「其他勢力」。預設 5。 */
  maxFactions?: number
}

function hasPositiveShare(shares: Record<string, number>): boolean {
  return Object.values(shares).some((value) => value > 0)
}

/** 四捨五入到一位小數。 */
function round1(value: number): number {
  return Math.round(value * 10) / 10
}

/**
 * 把快照序列換算成堆疊面積圖資料：
 * 1. 同年快照以最後一份為準；只保留 [yearMin, yearMax] 範圍內的年份。
 * 2. 範圍起點之前最近的一份快照夾進 yearMin 當錨點（左緣不憑空開始，
 *    亦不超出 [yearMin, yearMax] 座標）；範圍內最後一年不足 yearMax 時，
 *    用最後一份的佔比補收尾錨點。
 * 3. 有意義（至少一個勢力佔比為正）的快照少於兩份、或完全沒有正佔比
 *    時回傳空資料，讓掛載端直接不畫。
 * 4. 依累計佔比排名，保留前 maxFactions 條勢力序列，其餘折成
 *    「其他勢力」；每個點正規化成加總約 100 的百分比（一位小數）。
 */
export function buildControlSparkline(
  opts: BuildSparklineOptions,
): SparklineData {
  const { snapshots, yearMin, yearMax, colorFor, nameFor } = opts
  const maxFactions = opts.maxFactions ?? 5

  // 同年快照以最後一份為準（各時代的 territoryByYear 可能補寫同一年）。
  const byYear = new Map<number, SparklineSnapshot>()
  for (const snap of snapshots) byYear.set(snap.year, snap)
  const years = [...byYear.keys()].sort((a, b) => a - b)
  if (years.length === 0) return { points: [], series: [] }

  const inRange = years.filter((y) => y >= yearMin && y <= yearMax)
  // 左緣錨點：範圍內第一份快照晚於 yearMin 時，把範圍之前最近的一份夾至
  // yearMin 當起點，確保座標嚴格留在 [yearMin, yearMax] 之內。
  const carrySourceYear =
    inRange.length > 0 && inRange[0] > yearMin
      ? years.filter((y) => y < yearMin).pop()
      : undefined
  // 收尾錨點：範圍內最後一年不足 yearMax 時補上。
  const lastYear = inRange[inRange.length - 1]
  const closingYear =
    inRange.length > 0 && lastYear < yearMax ? yearMax : undefined

  const plotEntries: { year: number; shares: Record<string, number> }[] = []
  if (carrySourceYear != null) {
    plotEntries.push({
      year: yearMin,
      shares: byYear.get(carrySourceYear)?.shares ?? {},
    })
  }
  for (const y of inRange) {
    plotEntries.push({ year: y, shares: byYear.get(y)?.shares ?? {} })
  }
  if (closingYear != null) {
    plotEntries.push({
      year: closingYear,
      shares: byYear.get(lastYear)?.shares ?? {},
    })
  }

  // 有意義的快照（至少一個勢力佔比為正）少於兩份就不畫。
  const meaningful = plotEntries.filter((entry) =>
    hasPositiveShare(entry.shares),
  )
  if (meaningful.length < 2) return { points: [], series: [] }

  // 累計佔比排名：含左緣夾點（略去重複的收尾錨點），決定誰進圖例、誰折起來。
  const rankEntries =
    closingYear != null ? plotEntries.slice(0, -1) : plotEntries
  const cumulative = new Map<string, number>()
  for (const entry of rankEntries) {
    const shares = entry.shares
    const total = Object.values(shares).reduce((sum, v) => sum + v, 0)
    if (total <= 0) continue
    for (const [faction, value] of Object.entries(shares)) {
      if (value <= 0) continue
      cumulative.set(faction, (cumulative.get(faction) ?? 0) + (value / total) * 100)
    }
  }
  const ranked = [...cumulative.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([faction]) => faction)
  const kept = ranked.slice(0, maxFactions)
  const folded = ranked.slice(maxFactions)

  const series: SparklineSeries[] = kept.map((faction) => ({
    key: faction,
    name: nameFor(faction),
    color: colorFor(faction),
  }))
  if (folded.length > 0) {
    series.push({
      key: SPARKLINE_OTHER_KEY,
      name: SPARKLINE_OTHER_NAME,
      color: SPARKLINE_OTHER_COLOR,
    })
  }

  const points = plotEntries.map((entry) => {
    const year = entry.year
    const shares = entry.shares
    const total = Object.values(shares).reduce((sum, v) => sum + v, 0)
    const point: Record<string, number> = { year }
    let keptSum = 0
    for (const faction of kept) {
      const value = total > 0 ? (shares[faction] ?? 0) / total * 100 : 0
      point[faction] = round1(value)
      keptSum += value
    }
    if (folded.length > 0) {
      const other = total > 0 ? Math.max(0, 100 - keptSum) : 0
      point[SPARKLINE_OTHER_KEY] = round1(other)
    }
    return point
  })

  return { points, series }
}