import { EraAppHeader } from '../../components/EraAppHeader'
import { formatQinHanYear, qinHanEraLabel } from '../lib/formatYear'
import { useQinHanYear } from '../state/QinHanYearContext'

export function QinHanHeader() {
  const { year, playing, togglePlay, setYear, yearMin, yearMax, title } =
    useQinHanYear()

  return (
    <EraAppHeader
      title={title}
      subtitle="正史疆域 · 勢力與人物"
      yearLabel={formatQinHanYear(year)}
      nengo={qinHanEraLabel(year)}
      onStepPrev={() => setYear(year - 1)}
      onStepNext={() => setYear(year + 1)}
      disablePrev={year <= yearMin}
      disableNext={year >= yearMax}
      playing={playing}
      onTogglePlay={togglePlay}
    />
  )
}
