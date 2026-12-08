import { lazy, Suspense } from 'react'
import type { SparklineData } from '../lib/scrubberSparkline'

/**
 * 觸發圖的掛載外殼：recharts 本體經 React.lazy 載入（vendor-charts 分塊），
 * 載入前以 38px 骨架佔位，版面不跳動。資料不足（少於兩站或沒有序列）時
 * 回傳 null，完全不佔位。
 */

const ScrubberSparklineChart = lazy(() =>
  import('./ScrubberSparklineChart').then((m) => ({
    default: m.ScrubberSparklineChart,
  })),
)

export interface ScrubberSparklineProps {
  data: SparklineData
  yearMin: number
  yearMax: number
  year: number
  /** 年份顯示格式（例如西元前寫成「前100年」）；預設「NNN 年」。 */
  formatYear?: (year: number) => string
  onSelectYear: (year: number) => void
}

export function ScrubberSparkline({
  data,
  yearMin,
  yearMax,
  year,
  formatYear,
  onSelectYear,
}: ScrubberSparklineProps) {
  if (data.points.length < 2 || data.series.length === 0) return null
  return (
    <div className="scrubber-sparkline" aria-label="勢力疆域佔比趨勢">
      <Suspense
        fallback={
          <div className="scrubber-sparkline__skeleton" aria-hidden="true" />
        }
      >
        <ScrubberSparklineChart
          data={data}
          yearMin={yearMin}
          yearMax={yearMax}
          year={year}
          formatYear={formatYear}
          onSelectYear={onSelectYear}
        />
      </Suspense>
      <div className="scrubber-sparkline__legend">
        {data.series.map((s) => (
          <span key={s.key} className="scrubber-sparkline__legend-item">
            <span
              className="scrubber-sparkline__dot"
              style={{ background: s.color }}
            />
            {s.name}
          </span>
        ))}
      </div>
    </div>
  )
}