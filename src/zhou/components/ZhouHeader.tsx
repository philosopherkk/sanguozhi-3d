import { EraAppHeader } from '../../components/EraAppHeader'
import { formatZhouMonth } from '../data/lateStages'
import { formatZhouYear, zhouEraLabel } from '../lib/formatYear'
import { useZhouYear } from '../state/ZhouYearContext'

export function ZhouHeader() {
  const { year, month, lateStage, playing, togglePlay, step, yearMin, yearMax, title } =
    useZhouYear()
  const inLate = lateStage != null

  return (
    <EraAppHeader
      title={title}
      subtitle="正史疆域 · 勢力與人物"
      yearLabel={formatZhouYear(year)}
      monthLabel={month != null ? formatZhouMonth(month) : null}
      nengo={lateStage?.label ?? zhouEraLabel(year)}
      onStepPrev={() => step(-1)}
      onStepNext={() => step(1)}
      disablePrev={year <= yearMin && month == null}
      disableNext={year >= yearMax && (lateStage == null || lateStage.id === 'qin-qi')}
      prevLabel={inLate ? '上一段' : '上一年'}
      nextLabel={inLate ? '下一段' : '下一年'}
      playing={playing}
      onTogglePlay={togglePlay}
    />
  )
}
