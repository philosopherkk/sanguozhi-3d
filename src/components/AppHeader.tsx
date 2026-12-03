import { chineseEraLabel } from '../lib/chineseEraLabel'
import { useYear } from '../state/YearContext'
import { EraAppHeader } from './EraAppHeader'

export function AppHeader() {
  const { year, playing, togglePlay, setYear, yearMin, yearMax } = useYear()
  const era = chineseEraLabel(year)

  return (
    <EraAppHeader
      title="三國志"
      subtitle="正史疆域 · 勢力與人物 · 184–280"
      yearLabel={String(year)}
      nengo={era}
      onStepPrev={() => setYear(year - 1)}
      onStepNext={() => setYear(year + 1)}
      disablePrev={year <= yearMin}
      disableNext={year >= yearMax}
      playing={playing}
      onTogglePlay={togglePlay}
    />
  )
}
