import { EraAppHeader } from '../../components/EraAppHeader'
import { japaneseEraLabel } from '../../lib/japaneseEraLabel'
import { useSengokuYear } from '../state/SengokuYearContext'

export function SengokuHeader() {
  const { year, playing, togglePlay, setYear, yearMin, yearMax } =
    useSengokuYear()
  const era = japaneseEraLabel(year)

  return (
    <EraAppHeader
      title="日本戰國"
      subtitle="大名疆域 · 戰史與人物"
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
