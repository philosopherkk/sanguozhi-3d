import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { announceTimeline, readTimelineFromUrl } from '../lib/timelineUrl'

/** 頂欄三十六國。中國＝三國志深潛；日本＝戰國深潛；其餘三十四國＝時代深潛。 */
export type AppTopic =
  | 'china'
  | 'japan'
  | 'korea'
  | 'thailand'
  | 'vietnam'
  | 'malaysia'
  | 'philippines'
  | 'indonesia'
  | 'india'
  | 'myanmar'
  | 'cambodia'
  | 'singapore'
  | 'mongolia'
  | 'egypt'
  | 'iran'
  | 'iraq'
  | 'turkey'
  | 'germany'
  | 'uk'
  | 'france'
  | 'italy'
  | 'spain'
  | 'russia'
  | 'poland'
  | 'ukraine'
  | 'romania'
  | 'netherlands'
  | 'belgium'
  | 'usa'
  | 'canada'
  | 'mexico'
  | 'brazil'
  | 'colombia'
  | 'argentina'
  | 'peru'
  | 'venezuela'

export interface TopicMeta {
  id: AppTopic
  label: string
  range: string
}

export const TOPIC_META: TopicMeta[] = [
  { id: 'china', label: '中國', range: '夏–當代' },
  { id: 'japan', label: '日本', range: '有史以來–當代' },
  { id: 'korea', label: '韓國', range: '前108–當代' },
  { id: 'thailand', label: '泰國', range: '1238–當代' },
  { id: 'vietnam', label: '越南', range: '前111–當代' },
  { id: 'malaysia', label: '馬來西亞', range: '1400–當代' },
  { id: 'philippines', label: '菲律賓', range: '1565–當代' },
  { id: 'indonesia', label: '印尼', range: '650–當代' },
  { id: 'india', label: '印度', range: '前321–當代' },
  { id: 'myanmar', label: '緬甸', range: '1044–2021' },
  { id: 'cambodia', label: '柬埔寨', range: '100–2000' },
  { id: 'singapore', label: '新加坡', range: '1299–2000' },
  { id: 'mongolia', label: '蒙古', range: '前209–1992' },
  { id: 'egypt', label: '埃及', range: '前3100–2011' },
  { id: 'iran', label: '伊朗', range: '前550–2000' },
  { id: 'iraq', label: '伊拉克', range: '前3000–2003' },
  { id: 'turkey', label: '土耳其', range: '前1600–2000' },
  { id: 'germany', label: '德國', range: '962–2005' },
  { id: 'uk', label: '英國', range: '1066–2005' },
  { id: 'france', label: '法國', range: '843–2005' },
  { id: 'italy', label: '義大利', range: '前509–2005' },
  { id: 'spain', label: '西班牙', range: '711–2005' },
  { id: 'russia', label: '俄羅斯', range: '862–2008' },
  { id: 'poland', label: '波蘭', range: '966–2004' },
  { id: 'ukraine', label: '烏克蘭', range: '882–2014' },
  { id: 'romania', label: '羅馬尼亞', range: '106–2007' },
  { id: 'netherlands', label: '荷蘭', range: '1568–2005' },
  { id: 'belgium', label: '比利時', range: '1302–2005' },
  { id: 'usa', label: '美國', range: '1607–2008' },
  { id: 'canada', label: '加拿大', range: '1608–2005' },
  { id: 'mexico', label: '墨西哥', range: '250–2006' },
  { id: 'brazil', label: '巴西', range: '1500–2005' },
  { id: 'colombia', label: '哥倫比亞', range: '1538–2005' },
  { id: 'argentina', label: '阿根廷', range: '1776–2005' },
  { id: 'peru', label: '秘魯', range: '1200–2005' },
  { id: 'venezuela', label: '委內瑞拉', range: '1527–2005' },
]

export type ChinaEraSlot =
  | 'xia'
  | 'shang'
  | 'xizhou'
  | 'chunqiu'
  | 'zhanguo'
  | 'qin'
  | 'han'
  | 'sanguo'
  | 'jin'
  | 'nanbei'
  | 'sui'
  | 'tang'
  | 'wudai'
  | 'liaosong'
  | 'yuanmingqing'
  | 'minguo'
  | 'civilwar'
  | 'prc'
export type JapanEraSlot =
  | 'kofun'
  | 'asuka'
  | 'nara'
  | 'heian'
  | 'kamakura'
  | 'muromachi'
  | 'sengoku'
  | 'azuchi'
  | 'edo'
  | 'bakumatsu'
  | 'modern'
export type KoreaEraSlot = 'koancient' | 'kogoryeo' | 'kojoseon' | 'komodern'
export type ThailandEraSlot =
  | 'thsukhothai'
  | 'thayutthaya'
  | 'thchakri'
  | 'thmodern'
export type VietnamEraSlot =
  | 'vnnorth'
  | 'vndynasty'
  | 'vnnguyen'
  | 'vnmodern'
export type MalaysiaEraSlot =
  | 'mymalacca'
  | 'mycolonial'
  | 'mymerdeka'
  | 'mymodern'
export type PhilippinesEraSlot =
  | 'phspanish'
  | 'phrevolution'
  | 'phwar'
  | 'phmodern'
export type IndonesiaEraSlot =
  | 'idkingdoms'
  | 'iddutch'
  | 'idindependence'
  | 'idmodern'
export type IndiaEraSlot =
  | 'inancient'
  | 'inmughal'
  | 'inbritish'
  | 'inmodern'
export type MyanmarEraSlot =
  | 'mmpagan'
  | 'mmtoungoo'
  | 'mmkonbaung'
  | 'mmmodern'
export type CambodiaEraSlot =
  | 'khfunan'
  | 'khangkor'
  | 'khpostangkor'
  | 'khmodern'
export type SingaporeEraSlot =
  | 'sgtemasek'
  | 'sgstraits'
  | 'sgwwii'
  | 'sgrepublic'
export type MongoliaEraSlot =
  | 'mnsteppe'
  | 'mnempire'
  | 'mnnorthern'
  | 'mnmodern'
export type EgyptEraSlot =
  | 'egpharaonic'
  | 'egptolemaic'
  | 'egislamic'
  | 'egmodern'
export type IranEraSlot =
  | 'irpersia'
  | 'irislamic'
  | 'irsafavid'
  | 'irmodern'
export type IraqEraSlot =
  | 'iqmesopotamia'
  | 'iqabbasid'
  | 'iqottoman'
  | 'iqmodern'
export type TurkeyEraSlot =
  | 'trancient'
  | 'trseljuk'
  | 'trottoman'
  | 'trrepublic'
export type GermanyEraSlot =
  | 'dehre'
  | 'deprussia'
  | 'deweimar'
  | 'demodern'
export type UkEraSlot =
  | 'ukmedieval'
  | 'uktudor'
  | 'ukempire'
  | 'ukmodern'
export type FranceEraSlot =
  | 'frmedieval'
  | 'frbourbon'
  | 'frrevolution'
  | 'frmodern'
export type ItalyEraSlot =
  | 'itrome'
  | 'itrenaissance'
  | 'itrisorgimento'
  | 'itmodern'
export type SpainEraSlot =
  | 'esreconquista'
  | 'esempire'
  | 'esbourbon'
  | 'esmodern'
export type RussiaEraSlot =
  | 'rurus'
  | 'ruempire'
  | 'rusoviet'
  | 'rumodern'
export type PolandEraSlot =
  | 'plpiast'
  | 'plcommonwealth'
  | 'plinterwar'
  | 'plmodern'
export type UkraineEraSlot =
  | 'uakyivan'
  | 'uacossack'
  | 'uasoviet'
  | 'uamodern'
export type RomaniaEraSlot =
  | 'rodacia'
  | 'roprincipalities'
  | 'rokingdom'
  | 'romodern'
export type NetherlandsEraSlot =
  | 'nlrevolt'
  | 'nlgolden'
  | 'nlkingdom'
  | 'nlmodern'
export type BelgiumEraSlot =
  | 'beflanders'
  | 'berevolution'
  | 'beworldwars'
  | 'bemodern'
export type UsaEraSlot =
  | 'uscolonial'
  | 'uscivilwar'
  | 'usworldwars'
  | 'usmodern'
export type CanadaEraSlot =
  | 'cacolonial'
  | 'caconfed'
  | 'caworldwars'
  | 'camodern'
export type MexicoEraSlot =
  | 'mxmesoamerica'
  | 'mxnewspain'
  | 'mxrevolution'
  | 'mxmodern'
export type BrazilEraSlot =
  | 'brcolonial'
  | 'brempire'
  | 'brrepublic'
  | 'brmodern'
export type ColombiaEraSlot =
  | 'cocolonial'
  | 'cograncolombia'
  | 'corepublic'
  | 'comodern'
export type ArgentinaEraSlot =
  | 'arindependence'
  | 'arbuilding'
  | 'arperon'
  | 'armodern'
export type PeruEraSlot =
  | 'peinca'
  | 'peviceroyalty'
  | 'perepublic'
  | 'pemodern'
export type VenezuelaEraSlot =
  | 'vecolonial'
  | 'vebolivar'
  | 'veoil'
  | 'vemodern'

export interface EraSlotMeta<T extends string> {
  id: T
  label: string
  range: string
}

export const CHINA_ERA_SLOTS: EraSlotMeta<ChinaEraSlot>[] = [
  { id: 'xia', label: '夏', range: '文獻·有爭議' },
  { id: 'shang', label: '商', range: '前1600–前1046' },
  { id: 'xizhou', label: '西周', range: '前1046–前771' },
  { id: 'chunqiu', label: '春秋', range: '前770–前476' },
  { id: 'zhanguo', label: '戰國', range: '前475–前221' },
  { id: 'qin', label: '秦', range: '前221–前207' },
  { id: 'han', label: '漢', range: '前206–183' },
  { id: 'sanguo', label: '三國', range: '184–280' },
  { id: 'jin', label: '晉', range: '280–316' },
  { id: 'nanbei', label: '十六國南北朝', range: '304–589' },
  { id: 'sui', label: '隋', range: '581–618' },
  { id: 'tang', label: '唐', range: '618–907' },
  { id: 'wudai', label: '五代十國', range: '907–960' },
  { id: 'liaosong', label: '遼宋', range: '960–1279' },
  { id: 'yuanmingqing', label: '元明清', range: '1271–1911' },
  { id: 'minguo', label: '民國軍閥', range: '1912–1949' },
  { id: 'civilwar', label: '國共內戰', range: '1945–1949' },
  { id: 'prc', label: '共和國', range: '1949–2026' },
]

export const JAPAN_ERA_SLOTS: EraSlotMeta<JapanEraSlot>[] = [
  { id: 'kofun', label: '古墳前期', range: '250–537' },
  { id: 'asuka', label: '飛鳥', range: '538–710' },
  { id: 'nara', label: '奈良', range: '710–794' },
  { id: 'heian', label: '平安', range: '794–1185' },
  { id: 'kamakura', label: '鎌倉', range: '1185–1333' },
  { id: 'muromachi', label: '室町前期', range: '1336–1467' },
  { id: 'sengoku', label: '戰國', range: '1467–1573' },
  { id: 'azuchi', label: '安土桃山', range: '1573–1603' },
  { id: 'edo', label: '德川江戶', range: '1603–1868' },
  { id: 'bakumatsu', label: '幕末', range: '1853–1868' },
  { id: 'modern', label: '明治至當代', range: '1868–2026' },
]

/** 韓國四期：年界與 src/countries/korea/*Pack.ts 的 yearMin／yearMax 一致。 */
export const KOREA_ERA_SLOTS: EraSlotMeta<KoreaEraSlot>[] = [
  { id: 'koancient', label: '古朝鮮與三國', range: '前108–668' },
  { id: 'kogoryeo', label: '統一新羅與高麗', range: '668–1392' },
  { id: 'kojoseon', label: '朝鮮王朝', range: '1392–1897' },
  { id: 'komodern', label: '韓國近現代', range: '1882–2026' },
]

/** 泰國四期：年界與 src/countries/thailand/*Pack.ts 的 yearMin／yearMax 一致。 */
export const THAILAND_ERA_SLOTS: EraSlotMeta<ThailandEraSlot>[] = [
  { id: 'thsukhothai', label: '素可泰與蘭納', range: '1238–1351' },
  { id: 'thayutthaya', label: '阿瑜陀耶與吞武里', range: '1438–1767' },
  { id: 'thchakri', label: '卻克里與條約時代', range: '1782–1909' },
  { id: 'thmodern', label: '立憲與戰後', range: '1932–1997' },
]

/** 越南四期：年界與 src/countries/vietnam/*Pack.ts 的 yearMin／yearMax 一致。 */
export const VIETNAM_ERA_SLOTS: EraSlotMeta<VietnamEraSlot>[] = [
  { id: 'vnnorth', label: '北屬與自主立國', range: '前111–1009' },
  { id: 'vndynasty', label: '李陳後黎與鄭阮', range: '1010–1802' },
  { id: 'vnnguyen', label: '阮朝與法國保護', range: '1802–1945' },
  { id: 'vnmodern', label: '戰爭與統一', range: '1945–1990' },
]

/** 馬來西亞四期：年界與 src/countries/malaysia/*Pack.ts 的 yearMin／yearMax 一致。 */
export const MALAYSIA_ERA_SLOTS: EraSlotMeta<MalaysiaEraSlot>[] = [
  { id: 'mymalacca', label: '馬六甲蘇丹國', range: '1400–1511' },
  { id: 'mycolonial', label: '列強與英屬時期', range: '1511–1941' },
  { id: 'mymerdeka', label: '日佔、獨立與聯邦', range: '1941–1965' },
  { id: 'mymodern', label: '聯邦至當代', range: '1965–2026' },
]

/** 菲律賓四期：年界與 src/countries/philippines/*Pack.ts 的 yearMin／yearMax 一致。 */
export const PHILIPPINES_ERA_SLOTS: EraSlotMeta<PhilippinesEraSlot>[] = [
  { id: 'phspanish', label: '西班牙殖民', range: '1565–1898' },
  { id: 'phrevolution', label: '革命與美屬', range: '1896–1946' },
  { id: 'phwar', label: '日佔與復國', range: '1941–1946' },
  { id: 'phmodern', label: '共和國至當代', range: '1946–2026' },
]

/** 印尼四期：年界與 src/countries/indonesia/*Pack.ts 的 yearMin／yearMax 一致。 */
export const INDONESIA_ERA_SLOTS: EraSlotMeta<IndonesiaEraSlot>[] = [
  { id: 'idkingdoms', label: '群島王國', range: '650–1500' },
  { id: 'iddutch', label: '荷屬東印度', range: '1602–1942' },
  { id: 'idindependence', label: '日佔與獨立', range: '1942–1950' },
  { id: 'idmodern', label: '共和國至當代', range: '1950–2026' },
]

/** 印度四期：年界與 src/countries/india/*Pack.ts 的 yearMin／yearMax 一致。 */
export const INDIA_ERA_SLOTS: EraSlotMeta<IndiaEraSlot>[] = [
  { id: 'inancient', label: '古代帝國', range: '前321–550' },
  { id: 'inmughal', label: '德里蘇丹國與蒙兀兒', range: '1206–1757' },
  { id: 'inbritish', label: '英屬印度', range: '1757–1947' },
  { id: 'inmodern', label: '獨立與當代', range: '1947–2026' },
]

/** 緬甸四期：年界與 src/countries/myanmar/*Pack.ts 的 yearMin／yearMax 一致。 */
export const MYANMAR_ERA_SLOTS: EraSlotMeta<MyanmarEraSlot>[] = [
  { id: 'mmpagan', label: '蒲甘王朝', range: '1044–1287' },
  { id: 'mmtoungoo', label: '東吁王朝', range: '1531–1753' },
  { id: 'mmkonbaung', label: '貢榜王朝', range: '1752–1885' },
  { id: 'mmmodern', label: '現代', range: '1942–2021' },
]

/** 柬埔寨四期：年界與 src/countries/cambodia/*Pack.ts 的 yearMin／yearMax 一致。 */
export const CAMBODIA_ERA_SLOTS: EraSlotMeta<CambodiaEraSlot>[] = [
  { id: 'khfunan', label: '扶南與真臘', range: '100–802' },
  { id: 'khangkor', label: '吳哥極盛', range: '1113–1431' },
  { id: 'khpostangkor', label: '洛韋與保護國', range: '1431–1863' },
  { id: 'khmodern', label: '現代', range: '1953–2000' },
]

/** 新加坡四期：年界與 src/countries/singapore/*Pack.ts 的 yearMin／yearMax 一致。 */
export const SINGAPORE_ERA_SLOTS: EraSlotMeta<SingaporeEraSlot>[] = [
  { id: 'sgtemasek', label: '淡馬錫與柔佛', range: '1299–1818' },
  { id: 'sgstraits', label: '開埠與海峽殖民地', range: '1819–1941' },
  { id: 'sgwwii', label: '昭南淪陷與自治', range: '1942–1964' },
  { id: 'sgrepublic', label: '獨立與現代化', range: '1965–2000' },
]

/** 蒙古四期：年界與 src/countries/mongolia/*Pack.ts 的 yearMin／yearMax 一致。 */
export const MONGOLIA_ERA_SLOTS: EraSlotMeta<MongoliaEraSlot>[] = [
  { id: 'mnsteppe', label: '匈奴突厥與草原諸部', range: '前209–1205' },
  { id: 'mnempire', label: '大蒙古國', range: '1206–1368' },
  { id: 'mnnorthern', label: '北元與喀爾喀', range: '1368–1910' },
  { id: 'mnmodern', label: '獨立與民主轉型', range: '1911–1992' },
]

/** 埃及四期：年界與 src/countries/egypt/*Pack.ts 的 yearMin／yearMax 一致。 */
export const EGYPT_ERA_SLOTS: EraSlotMeta<EgyptEraSlot>[] = [
  { id: 'egpharaonic', label: '古王國至新王國', range: '前3100–前1070' },
  { id: 'egptolemaic', label: '托勒密與羅馬埃及', range: '前332–641' },
  { id: 'egislamic', label: '法蒂瑪、馬穆魯克與奧斯曼', range: '641–1798' },
  { id: 'egmodern', label: '現代化與共和國', range: '1798–2011' },
]

/** 伊朗四期：年界與 src/countries/iran/*Pack.ts 的 yearMin／yearMax 一致。 */
export const IRAN_ERA_SLOTS: EraSlotMeta<IranEraSlot>[] = [
  { id: 'irpersia', label: '阿契美尼德與薩珊波斯', range: '前550–651' },
  { id: 'irislamic', label: '伊斯蘭化與伊兒汗時代', range: '651–1501' },
  { id: 'irsafavid', label: '薩非王朝至立憲革命', range: '1501–1925' },
  { id: 'irmodern', label: '巴列維與伊斯蘭共和國', range: '1925–2000' },
]

/** 伊拉克四期：年界與 src/countries/iraq/*Pack.ts 的 yearMin／yearMax 一致。 */
export const IRAQ_ERA_SLOTS: EraSlotMeta<IraqEraSlot>[] = [
  { id: 'iqmesopotamia', label: '蘇美爾、巴比倫與亞述', range: '前3000–前539' },
  { id: 'iqabbasid', label: '阿拔斯哈里發與巴格達', range: '637–1258' },
  { id: 'iqottoman', label: '伊兒汗至奧斯曼兩河', range: '1258–1918' },
  { id: 'iqmodern', label: '王國獨立與現代共和國', range: '1920–2003' },
]

/** 土耳其四期：年界與 src/countries/turkey/*Pack.ts 的 yearMin／yearMax 一致。 */
export const TURKEY_ERA_SLOTS: EraSlotMeta<TurkeyEraSlot>[] = [
  { id: 'trancient', label: '赫梯、安納托利亞與拜占庭', range: '前1600–1071' },
  { id: 'trseljuk', label: '塞爾柱魯姆與奧斯曼崛起', range: '1071–1453' },
  { id: 'trottoman', label: '奧斯曼帝國盛衰', range: '1453–1918' },
  { id: 'trrepublic', label: '土耳其共和國', range: '1919–2000' },
]

/** 德國四期：年界與 src/countries/germany/*Pack.ts 的 yearMin／yearMax 一致。 */
export const GERMANY_ERA_SLOTS: EraSlotMeta<GermanyEraSlot>[] = [
  { id: 'dehre', label: '神聖羅馬帝國', range: '962–1648' },
  { id: 'deprussia', label: '普魯士與德意志帝國', range: '1648–1918' },
  { id: 'deweimar', label: '威瑪與納粹德國', range: '1918–1945' },
  { id: 'demodern', label: '分裂與現代德國', range: '1945–2005' },
]

/** 英國四期：年界與 src/countries/uk/*Pack.ts 的 yearMin／yearMax 一致。 */
export const UK_ERA_SLOTS: EraSlotMeta<UkEraSlot>[] = [
  { id: 'ukmedieval', label: '諾曼與中世紀王國', range: '1066–1485' },
  { id: 'uktudor', label: '都鐸與斯圖亞特革命', range: '1485–1707' },
  { id: 'ukempire', label: '大英帝國與工業革命', range: '1707–1914' },
  { id: 'ukmodern', label: '兩次大戰與現代英國', range: '1914–2005' },
]

/** 法國四期：年界與 src/countries/france/*Pack.ts 的 yearMin／yearMax 一致。 */
export const FRANCE_ERA_SLOTS: EraSlotMeta<FranceEraSlot>[] = [
  { id: 'frmedieval', label: '法蘭克與百年戰爭', range: '843–1589' },
  { id: 'frbourbon', label: '波旁絕對王權', range: '1589–1789' },
  { id: 'frrevolution', label: '大革命與拿破崙時代', range: '1789–1871' },
  { id: 'frmodern', label: '第三共和至現代法國', range: '1871–2005' },
]

/** 義大利四期：年界與 src/countries/italy/*Pack.ts 的 yearMin／yearMax 一致。 */
export const ITALY_ERA_SLOTS: EraSlotMeta<ItalyEraSlot>[] = [
  { id: 'itrome', label: '古羅馬共和與帝國', range: '前509–476' },
  { id: 'itrenaissance', label: '城邦與文藝復興', range: '1300–1600' },
  { id: 'itrisorgimento', label: '復興運動與義大利王國', range: '1815–1922' },
  { id: 'itmodern', label: '法西斯與現代共和國', range: '1922–2005' },
]

/** 西班牙四期：年界與 src/countries/spain/*Pack.ts 的 yearMin／yearMax 一致。 */
export const SPAIN_ERA_SLOTS: EraSlotMeta<SpainEraSlot>[] = [
  { id: 'esreconquista', label: '安達盧斯與收復失地', range: '711–1492' },
  { id: 'esempire', label: '哈布斯堡黃金帝國', range: '1492–1700' },
  { id: 'esbourbon', label: '波旁改革與憲政動盪', range: '1700–1931' },
  { id: 'esmodern', label: '內戰、佛朗哥與民主轉型', range: '1931–2005' },
]

/** 俄羅斯四期：年界與 src/countries/russia/*Pack.ts 的 yearMin／yearMax 一致。 */
export const RUSSIA_ERA_SLOTS: EraSlotMeta<RussiaEraSlot>[] = [
  { id: 'rurus', label: '基輔羅斯與莫斯科公國', range: '862–1613' },
  { id: 'ruempire', label: '俄羅斯帝國擴張與改革', range: '1613–1917' },
  { id: 'rusoviet', label: '十月革命與蘇聯時代', range: '1917–1991' },
  { id: 'rumodern', label: '蘇聯解體與現代俄羅斯', range: '1991–2008' },
]

/** 波蘭四期：年界與 src/countries/poland/*Pack.ts 的 yearMin／yearMax 一致。 */
export const POLAND_ERA_SLOTS: EraSlotMeta<PolandEraSlot>[] = [
  { id: 'plpiast', label: '皮雅斯特與雅蓋隆王朝', range: '966–1569' },
  { id: 'plcommonwealth', label: '波蘭立陶宛聯邦與瓜分', range: '1569–1795' },
  { id: 'plinterwar', label: '復國與二戰抗爭', range: '1918–1945' },
  { id: 'plmodern', label: '團結工聯與現代波蘭', range: '1945–2004' },
]

/** 烏克蘭四期：年界與 src/countries/ukraine/*Pack.ts 的 yearMin／yearMax 一致。 */
export const UKRAINE_ERA_SLOTS: EraSlotMeta<UkraineEraSlot>[] = [
  { id: 'uakyivan', label: '基輔羅斯與加利西亞', range: '882–1349' },
  { id: 'uacossack', label: '哥薩克酋長國', range: '1648–1775' },
  { id: 'uasoviet', label: '二十世紀動盪與蘇維埃時期', range: '1917–1991' },
  { id: 'uamodern', label: '獨立建國與現代烏克蘭', range: '1991–2014' },
]

/** 羅馬尼亞四期：年界與 src/countries/romania/*Pack.ts 的 yearMin／yearMax 一致。 */
export const ROMANIA_ERA_SLOTS: EraSlotMeta<RomaniaEraSlot>[] = [
  { id: 'rodacia', label: '達契亞與羅馬行省', range: '101–1330' },
  { id: 'roprincipalities', label: '瓦拉幾亞與摩爾達維亞公國', range: '1330–1859' },
  { id: 'rokingdom', label: '統一獨立與羅馬尼亞王國', range: '1859–1947' },
  { id: 'romodern', label: '戰後體制與現代羅馬尼亞', range: '1947–2007' },
]

/** 荷蘭四期：年界與 src/countries/netherlands/*Pack.ts 的 yearMin／yearMax 一致。 */
export const NETHERLANDS_ERA_SLOTS: EraSlotMeta<NetherlandsEraSlot>[] = [
  { id: 'nlrevolt', label: '低地諸省與八十年戰爭', range: '1568–1648' },
  { id: 'nlgolden', label: '荷蘭黃金時代與海上貿易', range: '1602–1795' },
  { id: 'nlkingdom', label: '荷蘭王國與殖民帝國', range: '1815–1945' },
  { id: 'nlmodern', label: '二戰重建與歐洲整合', range: '1945–2005' },
]

/** 比利時四期：年界與 src/countries/belgium/*Pack.ts 的 yearMin／yearMax 一致。 */
export const BELGIUM_ERA_SLOTS: EraSlotMeta<BelgiumEraSlot>[] = [
  { id: 'beflanders', label: '法蘭德斯與勃艮第低地', range: '1302–1789' },
  { id: 'berevolution', label: '獨立建國與立憲王國', range: '1789–1885' },
  { id: 'beworldwars', label: '兩次大戰與戰後重建', range: '1914–1957' },
  { id: 'bemodern', label: '聯邦轉型與歐盟中樞', range: '1958–2005' },
]

/** 美國四期：年界與 src/countries/usa/*Pack.ts 的 yearMin／yearMax 一致。 */
export const USA_ERA_SLOTS: EraSlotMeta<UsaEraSlot>[] = [
  { id: 'uscolonial', label: '殖民地與獨立建國', range: '1607–1789' },
  { id: 'uscivilwar', label: '西進運動與南北戰爭', range: '1789–1877' },
  { id: 'usworldwars', label: '鍍金時代與兩次大戰', range: '1877–1945' },
  { id: 'usmodern', label: '冷戰超級大國與當代美國', range: '1945–2008' },
]

/** 加拿大四期：年界與 src/countries/canada/*Pack.ts 的 yearMin／yearMax 一致。 */
export const CANADA_ERA_SLOTS: EraSlotMeta<CanadaEraSlot>[] = [
  { id: 'cacolonial', label: '新法蘭西與英屬北美', range: '1608–1867' },
  { id: 'caconfed', label: '聯邦成立與橫貫鐵路', range: '1867–1914' },
  { id: 'caworldwars', label: '兩次大戰與主權獨立', range: '1914–1945' },
  { id: 'camodern', label: '多元文化憲政與現代加拿大', range: '1945–2005' },
]

/** 墨西哥四期：年界與 src/countries/mexico/*Pack.ts 的 yearMin／yearMax 一致。 */
export const MEXICO_ERA_SLOTS: EraSlotMeta<MexicoEraSlot>[] = [
  { id: 'mxmesoamerica', label: '馬雅、阿茲特克與中美洲文明', range: '250–1521' },
  { id: 'mxnewspain', label: '西班牙征服與新西班牙', range: '1521–1821' },
  { id: 'mxrevolution', label: '獨立戰爭、改革與墨西哥革命', range: '1821–1920' },
  { id: 'mxmodern', label: '二十世紀建制與現代墨西哥', range: '1920–2006' },
]

/** 巴西四期：年界與 src/countries/brazil/*Pack.ts 的 yearMin／yearMax 一致。 */
export const BRAZIL_ERA_SLOTS: EraSlotMeta<BrazilEraSlot>[] = [
  { id: 'brcolonial', label: '葡屬殖民與甘蔗黃金經濟', range: '1500–1822' },
  { id: 'brempire', label: '獨立與巴西帝國', range: '1822–1889' },
  { id: 'brrepublic', label: '舊共和國與瓦加斯時代', range: '1889–1964' },
  { id: 'brmodern', label: '軍政轉型與現代巴西', range: '1964–2005' },
]

/** 哥倫比亞四期：年界與 src/countries/colombia/*Pack.ts 的 yearMin／yearMax 一致。 */
export const COLOMBIA_ERA_SLOTS: EraSlotMeta<ColombiaEraSlot>[] = [
  { id: 'cocolonial', label: '穆伊斯卡與新格拉納達', range: '1538–1810' },
  { id: 'cograncolombia', label: '獨立與大哥倫比亞', range: '1810–1831' },
  { id: 'corepublic', label: '兩黨衝突與咖啡經濟', range: '1831–1958' },
  { id: 'comodern', label: '現代憲政與和平進程', range: '1958–2005' },
]

/** 阿根廷四期：年界與 src/countries/argentina/*Pack.ts 的 yearMin／yearMax 一致。 */
export const ARGENTINA_ERA_SLOTS: EraSlotMeta<ArgentinaEraSlot>[] = [
  { id: 'arindependence', label: '拉普拉塔總督轄區與獨立', range: '1776–1853' },
  { id: 'arbuilding', label: '聯邦統一與農牧黃金期', range: '1853–1930' },
  { id: 'arperon', label: '庇隆主義與二十世紀政局', range: '1930–1983' },
  { id: 'armodern', label: '民主重建與現代阿根廷', range: '1983–2005' },
]

/** 秘魯四期：年界與 src/countries/peru/*Pack.ts 的 yearMin／yearMax 一致。 */
export const PERU_ERA_SLOTS: EraSlotMeta<PeruEraSlot>[] = [
  { id: 'peinca', label: '安第斯古文明與印加帝國', range: '1200–1533' },
  { id: 'peviceroyalty', label: '西班牙征服與秘魯總督區', range: '1533–1824' },
  { id: 'perepublic', label: '獨立建國與硝石戰爭', range: '1824–1968' },
  { id: 'pemodern', label: '現代改革與民主轉型', range: '1968–2005' },
]

/** 委內瑞拉四期：年界與 src/countries/venezuela/*Pack.ts 的 yearMin／yearMax 一致。 */
export const VENEZUELA_ERA_SLOTS: EraSlotMeta<VenezuelaEraSlot>[] = [
  { id: 'vecolonial', label: '殖民時期與加拉加斯都督府', range: '1527–1810' },
  { id: 'vebolivar', label: '玻利瓦爾獨立戰爭', range: '1810–1830' },
  { id: 'veoil', label: '石油經濟與威權變局', range: '1830–1958' },
  { id: 'vemodern', label: '民主公約與當代委內瑞拉', range: '1958–2005' },
]

/** 三十六國時代槽位總表：槽位 id 全站唯一，任何一個時代 id 只屬一國。 */
export const COUNTRY_ERA_SLOTS: Record<AppTopic, EraSlotMeta<string>[]> = {
  china: CHINA_ERA_SLOTS,
  japan: JAPAN_ERA_SLOTS,
  korea: KOREA_ERA_SLOTS,
  thailand: THAILAND_ERA_SLOTS,
  vietnam: VIETNAM_ERA_SLOTS,
  malaysia: MALAYSIA_ERA_SLOTS,
  philippines: PHILIPPINES_ERA_SLOTS,
  indonesia: INDONESIA_ERA_SLOTS,
  india: INDIA_ERA_SLOTS,
  myanmar: MYANMAR_ERA_SLOTS,
  cambodia: CAMBODIA_ERA_SLOTS,
  singapore: SINGAPORE_ERA_SLOTS,
  mongolia: MONGOLIA_ERA_SLOTS,
  egypt: EGYPT_ERA_SLOTS,
  iran: IRAN_ERA_SLOTS,
  iraq: IRAQ_ERA_SLOTS,
  turkey: TURKEY_ERA_SLOTS,
  germany: GERMANY_ERA_SLOTS,
  uk: UK_ERA_SLOTS,
  france: FRANCE_ERA_SLOTS,
  italy: ITALY_ERA_SLOTS,
  spain: SPAIN_ERA_SLOTS,
  russia: RUSSIA_ERA_SLOTS,
  poland: POLAND_ERA_SLOTS,
  ukraine: UKRAINE_ERA_SLOTS,
  romania: ROMANIA_ERA_SLOTS,
  netherlands: NETHERLANDS_ERA_SLOTS,
  belgium: BELGIUM_ERA_SLOTS,
  usa: USA_ERA_SLOTS,
  canada: CANADA_ERA_SLOTS,
  mexico: MEXICO_ERA_SLOTS,
  brazil: BRAZIL_ERA_SLOTS,
  colombia: COLOMBIA_ERA_SLOTS,
  argentina: ARGENTINA_ERA_SLOTS,
  peru: PERU_ERA_SLOTS,
  venezuela: VENEZUELA_ERA_SLOTS,
}

export function eraSlotsForTopic(topic: AppTopic): EraSlotMeta<string>[] {
  return COUNTRY_ERA_SLOTS[topic]
}

export function countryLabelForTopic(topic: AppTopic): string {
  return TOPIC_META.find((t) => t.id === topic)?.label ?? topic
}

/** 由時代 id 反查所屬國家；十三國槽位互不重疊，查不到即不認識的鍵。 */
export function topicForEra(eraId: string): AppTopic | null {
  for (const topic of Object.keys(COUNTRY_ERA_SLOTS) as AppTopic[]) {
    if (COUNTRY_ERA_SLOTS[topic].some((s) => s.id === eraId)) return topic
  }
  return null
}

/** 各國預設時代：直接進站或 URL 只寫國家時落在這些時代。 */
const DEFAULT_ERA: Record<AppTopic, string> = {
  china: 'sanguo',
  japan: 'sengoku',
  korea: 'kojoseon',
  thailand: 'thayutthaya',
  vietnam: 'vndynasty',
  malaysia: 'mymalacca',
  philippines: 'phspanish',
  indonesia: 'idkingdoms',
  india: 'inancient',
  myanmar: 'mmpagan',
  cambodia: 'khfunan',
  singapore: 'sgtemasek',
  mongolia: 'mnsteppe',
  egypt: 'egpharaonic',
  iran: 'irpersia',
  iraq: 'iqmesopotamia',
  turkey: 'trancient',
  germany: 'dehre',
  uk: 'ukmedieval',
  france: 'frmedieval',
  italy: 'itrome',
  spain: 'esreconquista',
  russia: 'rurus',
  poland: 'plpiast',
  ukraine: 'uakyivan',
  romania: 'rodacia',
  netherlands: 'nlrevolt',
  belgium: 'beflanders',
  usa: 'uscolonial',
  canada: 'cacolonial',
  mexico: 'mxmesoamerica',
  brazil: 'brcolonial',
  colombia: 'cocolonial',
  argentina: 'arindependence',
  peru: 'peinca',
  venezuela: 'vecolonial',
}

interface TopicContextValue {
  topic: AppTopic
  setTopic: (t: AppTopic) => void
  chinaEra: ChinaEraSlot
  setChinaEra: (e: ChinaEraSlot) => void
  japanEra: JapanEraSlot
  setJapanEra: (e: JapanEraSlot) => void
  /** 目前國家的目前時代（十三國通用）。 */
  activeEra: string
  /** 換某個國家的時代；時代 id 不屬該國時不生效，避免畫面整頁空白。 */
  setEraForTopic: (topic: AppTopic, era: string) => void
  /** 由 URL 讀上來的年份（無則 null）；比年代屏用作初始年。 */
  urlYear: number | null
}

interface UrlSnapshot {
  topic: AppTopic | null
  /** URL 的 `?e=` 原文（可能是不認識的鍵） */
  era: string | null
  /** `?e=` 所屬國家（由槽位反查）；null 代表不認識 */
  eraTopic: AppTopic | null
  year: number | null
}

const TOPIC_IDS = new Set<string>(TOPIC_META.map((t) => t.id))

/**
 * 讀 URL：`?c=<國家>`（或 country）、`?e=<時代槽位>`（或 era）、`?y=<年份>`（或 year）。
 * 此處只係初始值；之後寫回 URL 由下面的 effect 負責。
 */
function readUrlState(): UrlSnapshot {
  const empty: UrlSnapshot = {
    topic: null,
    era: null,
    eraTopic: null,
    year: null,
  }
  if (typeof window === 'undefined') return empty
  const q = new URLSearchParams(window.location.search)
  const c = (q.get('c') ?? q.get('country') ?? '').toLowerCase()
  const topic: AppTopic | null = TOPIC_IDS.has(c) ? (c as AppTopic) : null
  const e = (q.get('e') ?? q.get('era') ?? '').trim()
  const eraTopic = e ? topicForEra(e) : null
  const yRaw = q.get('y') ?? q.get('year')
  const year = yRaw && /^-?\d{1,4}$/.test(yRaw.trim()) ? Number(yRaw.trim()) : null
  return { topic, era: e || null, eraTopic, year }
}

const TopicContext = createContext<TopicContextValue | null>(null)

export function TopicProvider({ children }: { children: ReactNode }) {
  const initial = readUrlState()
  // URL 只寫了時代（未寫國家）也足以判斷落在哪國；例如 ?e=edo 應該落日本。
  const initialTopic: AppTopic = initial.topic ?? initial.eraTopic ?? 'china'
  const [topic, setTopicState] = useState<AppTopic>(initialTopic)
  const [eraByTopic, setEraByTopic] = useState<Record<AppTopic, string>>(() => {
    const eras: Record<AppTopic, string> = { ...DEFAULT_ERA }
    if (initial.era && initial.eraTopic) eras[initial.eraTopic] = initial.era
    return eras
  })
  const urlYear = initial.year
  const setTopic = useCallback((t: AppTopic) => setTopicState(t), [])
  const setEraForTopic = useCallback((t: AppTopic, era: string) => {
    if (!COUNTRY_ERA_SLOTS[t].some((s) => s.id === era)) return
    setEraByTopic((cur) => (cur[t] === era ? cur : { ...cur, [t]: era }))
  }, [])
  const setChinaEra = useCallback(
    (e: ChinaEraSlot) => setEraForTopic('china', e),
    [setEraForTopic],
  )
  const setJapanEra = useCallback(
    (e: JapanEraSlot) => setEraForTopic('japan', e),
    [setEraForTopic],
  )
  /** 把 URL 里的時代（附帶其反查出的國家）併入狀態；不認識的鍵忽略。 */
  const applyUrlEra = useCallback((next: UrlSnapshot) => {
    if (!next.era || !next.eraTopic) return
    const eraTopic = next.eraTopic
    const era = next.era
    setEraByTopic((cur) =>
      cur[eraTopic] === era ? cur : { ...cur, [eraTopic]: era },
    )
  }, [])

  const chinaEra = eraByTopic.china as ChinaEraSlot
  const japanEra = eraByTopic.japan as JapanEraSlot
  const activeEra = eraByTopic[topic]

  // 國家／時代變更 → 寫回 URL（用 replaceState，不要污染返回歷史）。
  useEffect(() => {
    if (typeof window === 'undefined') return
    const q = new URLSearchParams(window.location.search)
    q.set('c', topic)
    q.set('e', eraByTopic[topic])
    const qs = q.toString()
    window.history.replaceState(null, '', `${window.location.pathname}${qs ? `?${qs}` : ''}`)
  }, [topic, eraByTopic])

  /**
   * 瀏覽器前／後退，或同一份文件內切換 query 時，以 URL 為權威來源。
   * 此處重讀 URL 更新國家與時代，並將年份、月份廣播給各時代的年代
   * context（context 自行透過 onTimelineChange 訂閱）。
   */
  useEffect(() => {
    if (typeof window === 'undefined') return
    const onPop = () => {
      const next = readUrlState()
      if (next.topic) setTopicState(next.topic)
      applyUrlEra(next)
      announceTimeline(readTimelineFromUrl())
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [applyUrlEra])

  /**
   * 兜底校對：某些導航情境（同一份文件內 query 被改寫、歷史導覽未派送
   * popstate）不會觸發上面的監聽。此處以極輕量的定時比對（只比較字串，
   * 不重複解析大資料）確保 URL 與狀態一致，分享連結永遠落在正確的時代。
   */
  useEffect(() => {
    if (typeof window === 'undefined') return
    const id = window.setInterval(() => {
      const next = readUrlState()
      const targetTopic = next.topic
      if (targetTopic) setTopicState((cur) => (cur === targetTopic ? cur : targetTopic))
      applyUrlEra(next)
      // 年份／月份同樣跟隨 URL（各時代 context 會跟隨 tk:timeline 廣播）
      announceTimeline(readTimelineFromUrl())
    }, 1000)
    return () => window.clearInterval(id)
  }, [applyUrlEra])

  const value = useMemo(
    () => ({
      topic,
      setTopic,
      chinaEra,
      setChinaEra,
      japanEra,
      setJapanEra,
      activeEra,
      setEraForTopic,
      urlYear,
    }),
    [
      topic,
      setTopic,
      chinaEra,
      setChinaEra,
      japanEra,
      setJapanEra,
      activeEra,
      setEraForTopic,
      urlYear,
    ],
  )
  return (
    <TopicContext.Provider value={value}>{children}</TopicContext.Provider>
  )
}

export function useTopic() {
  const ctx = useContext(TopicContext)
  if (!ctx) throw new Error('useTopic must be used within TopicProvider')
  return ctx
}
