import type { AppTopic, TopicMeta } from '../state/TopicContext'

export type CountryRegion =
  | '東亞'
  | '東南亞'
  | '南亞'
  | '西亞與中東'
  | '歐洲'
  | '美洲'
  | '非洲'
  | '其他地區'

/** 地區顯示順序：後續由本機代理新增各國時，只需加入對照表即可自動分區陳列。 */
export const COUNTRY_REGION_ORDER: CountryRegion[] = [
  '東亞',
  '東南亞',
  '南亞',
  '西亞與中東',
  '歐洲',
  '美洲',
  '非洲',
  '其他地區',
]

const COUNTRY_REGION_MAP: Record<string, CountryRegion> = {
  china: '東亞',
  japan: '東亞',
  korea: '東亞',
  thailand: '東南亞',
  vietnam: '東南亞',
  malaysia: '東南亞',
  philippines: '東南亞',
  indonesia: '東南亞',
  india: '南亞',
  myanmar: '東南亞',
  cambodia: '東南亞',
  singapore: '東南亞',
  mongolia: '東亞',
  egypt: '西亞與中東',
  iran: '西亞與中東',
  iraq: '西亞與中東',
  turkey: '西亞與中東',
  germany: '歐洲',
  uk: '歐洲',
  france: '歐洲',
  italy: '歐洲',
  spain: '歐洲',
  russia: '歐洲',
  poland: '歐洲',
  ukraine: '歐洲',
  romania: '歐洲',
  netherlands: '歐洲',
  belgium: '歐洲',
  usa: '美洲',
  canada: '美洲',
  mexico: '美洲',
  brazil: '美洲',
  colombia: '美洲',
  argentina: '美洲',
  peru: '美洲',
  venezuela: '美洲',
}

export function regionForCountry(topicId: AppTopic | string): CountryRegion {
  return COUNTRY_REGION_MAP[topicId] ?? '其他地區'
}

export interface CountryRegionGroup {
  region: CountryRegion
  countries: TopicMeta[]
}

/** 依地理區域整理國家清單，並自動跳過尚無國家的分區。 */
export function groupCountriesByRegion(
  topics: readonly TopicMeta[],
): CountryRegionGroup[] {
  const buckets = new Map<CountryRegion, TopicMeta[]>()
  for (const r of COUNTRY_REGION_ORDER) buckets.set(r, [])
  for (const topic of topics) {
    const r = regionForCountry(topic.id)
    const list = buckets.get(r)
    if (list) list.push(topic)
    else buckets.set(r, [topic])
  }
  return COUNTRY_REGION_ORDER.map((region) => ({
    region,
    countries: buckets.get(region) ?? [],
  })).filter((g) => g.countries.length > 0)
}
