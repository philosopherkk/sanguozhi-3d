import {
  Area,
  AreaChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { MouseHandlerDataParam, TooltipContentProps } from 'recharts'
import type { SparklineData } from '../lib/scrubberSparkline'

/**
 * 觸發圖本體（recharts 體積大，經 ScrubberSparkline 的 React.lazy 載入，
 * 主包不含 recharts）。堆疊面積圖：每個勢力一層、縱軸固定 0–100、
 * 橫軸為年份；豎線標記目前年份，點圖跳該年。
 */

export interface ScrubberSparklineChartProps {
  data: SparklineData
  yearMin: number
  yearMax: number
  year: number
  /** 年份顯示格式（例如西元前寫成「前100年」）；預設「NNN 年」。 */
  formatYear?: (year: number) => string
  onSelectYear: (year: number) => void
}

function yearText(
  formatYear: ((year: number) => string) | undefined,
  year: number,
): string {
  return formatYear?.(year) ?? `${year} 年`
}

/** 自訂 tooltip：年份＋各勢力佔比（由大到小），並註明色塊比例僅為示意。 */
function makeTooltip(formatYear?: (year: number) => string) {
  // recharts v3 的 content 泛型採默認值（ValueType/NameType），
  // 收窄成 <number, string> 反而不能通過型別檢查。
  return (props: TooltipContentProps) => {
    const { active, payload, label } = props
    if (!active || !payload || payload.length === 0) return null
    const year = Number(label)
    const rows = [...payload]
      .filter((entry) => Number(entry.value) > 0)
      .sort((a, b) => Number(b.value) - Number(a.value))
    return (
      <div className="scrubber-sparkline__tooltip">
        <div className="scrubber-sparkline__tooltip-year">
          {Number.isFinite(year) ? yearText(formatYear, year) : ''}
        </div>
        {rows.map((entry, index) => (
          <div
            key={`${String(entry.dataKey)}-${index}`}
            className="scrubber-sparkline__tooltip-row"
          >
            <span
              className="scrubber-sparkline__dot"
              style={{ background: entry.color }}
            />
            <span className="scrubber-sparkline__tooltip-name">
              {String(entry.name)}
            </span>
            <span className="scrubber-sparkline__tooltip-value">
              {Number(entry.value).toFixed(1)}%
            </span>
          </div>
        ))}
        <div className="scrubber-sparkline__tooltip-note">色塊比例示意</div>
      </div>
    )
  }
}

export function ScrubberSparklineChart({
  data,
  yearMin,
  yearMax,
  year,
  formatYear,
  onSelectYear,
}: ScrubberSparklineChartProps) {
  const handleClick = (state: MouseHandlerDataParam) => {
    const next = Math.round(Number(state.activeLabel))
    if (Number.isFinite(next)) onSelectYear(next)
  }
  return (
    <div className="scrubber-sparkline__chart">
      <ResponsiveContainer width="100%" height={38}>
        <AreaChart
          data={data.points}
          margin={{ top: 2, right: 0, bottom: 0, left: 0 }}
          onClick={handleClick}
        >
          <XAxis dataKey="year" type="number" domain={[yearMin, yearMax]} hide />
          <YAxis domain={[0, 100]} hide />
          {data.series.map((s) => (
            <Area
              key={s.key}
              name={s.name}
              type="stepAfter"
              dataKey={s.key}
              stackId="power"
              stroke={s.color}
              strokeWidth={1}
              fill={s.color}
              fillOpacity={0.55}
              isAnimationActive={false}
            />
          ))}
          <ReferenceLine x={year} stroke="var(--accent)" strokeWidth={1.5} />
          <Tooltip content={makeTooltip(formatYear)} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}