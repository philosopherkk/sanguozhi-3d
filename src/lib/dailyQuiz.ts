/**
 * 每日歷史挑戰：純邏輯層（零 React 依賴，可直接以 Node 煙霧測試）。
 *
 * 出題素材全部來自建置時產出的 search-index.json（src/lib/globalSearch.ts）：
 * 只取事件條目（k === 'ev'），年份、國家、時代、摘要一律照實引用，
 * 不合成任何史實。同一 (index, seed) 必產生完全相同的題目與選項順序
 * （線性同餘雜湊 ＋ mulberry32，無任何時間或隨機來源）。
 *
 * 六國時代目錄鏡像 src/state/TopicContext.tsx（該檔為 .tsx，
 * 含 React context，無法在 Node 直接載入，故在此鏡像一份純資料表；
 * scripts/build_seo_pages.ts 亦共用本表，維持單一來源）。
 */
import type { SearchIndex, SearchItem } from './globalSearch'

export type QuizKind = 'event-year' | 'event-country' | 'earliest'

export interface QuizChoice {
  id: string
  label: string
  detail?: string
}

export interface QuizQuestion {
  id: string
  kind: QuizKind
  prompt: string
  /** 線索（事件摘要）；可能洩露答案時不掛。 */
  clue?: string
  choices: QuizChoice[]
  answerId: string
  explanation: string
  /** 出題來源事件（「前往地圖查看」用）。 */
  sourceEvent: SearchItem
}

export interface DailyQuizStats {
  lastCompletedDate: string | null
  lastScore: number | null
  lastResults: boolean[] | null
  streak: number
  bestStreak: number
  totalPlayed: number
}

/* ── 十三國時代目錄（鏡像 src/state/TopicContext.tsx 的槽位表） ── */

export interface CatalogEra {
  id: string
  label: string
  range: string
}

export interface CatalogCountry {
  id: string
  label: string
  eras: CatalogEra[]
}

export const ERA_CATALOG: CatalogCountry[] = [
  {
    id: 'china',
    label: '中國',
    eras: [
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
    ],
  },
  {
    id: 'japan',
    label: '日本',
    eras: [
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
    ],
  },
  {
    id: 'korea',
    label: '韓國',
    eras: [
      { id: 'koancient', label: '古朝鮮與三國', range: '前108–668' },
      { id: 'kogoryeo', label: '統一新羅與高麗', range: '668–1392' },
      { id: 'kojoseon', label: '朝鮮王朝', range: '1392–1897' },
      { id: 'komodern', label: '韓國近現代', range: '1882–2026' },
    ],
  },
  {
    id: 'thailand',
    label: '泰國',
    eras: [
      { id: 'thsukhothai', label: '素可泰與蘭納', range: '1238–1351' },
      { id: 'thayutthaya', label: '阿瑜陀耶與吞武里', range: '1438–1767' },
      { id: 'thchakri', label: '卻克里與條約時代', range: '1782–1909' },
      { id: 'thmodern', label: '立憲與戰後', range: '1932–1997' },
    ],
  },
  {
    id: 'vietnam',
    label: '越南',
    eras: [
      { id: 'vnnorth', label: '北屬與自主立國', range: '前111–1009' },
      { id: 'vndynasty', label: '李陳後黎與鄭阮', range: '1010–1802' },
      { id: 'vnnguyen', label: '阮朝與法國保護', range: '1802–1945' },
      { id: 'vnmodern', label: '戰爭與統一', range: '1945–1990' },
    ],
  },
  {
    id: 'malaysia',
    label: '馬來西亞',
    eras: [
      { id: 'mymalacca', label: '馬六甲蘇丹國', range: '1400–1511' },
      { id: 'mycolonial', label: '列強與英屬時期', range: '1511–1941' },
      { id: 'mymerdeka', label: '日佔、獨立與聯邦', range: '1941–1965' },
      { id: 'mymodern', label: '聯邦至當代', range: '1965–2026' },
    ],
  },
  {
    id: 'philippines',
    label: '菲律賓',
    eras: [
      { id: 'phspanish', label: '西班牙殖民', range: '1565–1898' },
      { id: 'phrevolution', label: '革命與美屬', range: '1896–1946' },
      { id: 'phwar', label: '日佔與復國', range: '1941–1946' },
      { id: 'phmodern', label: '共和國至當代', range: '1946–2026' },
    ],
  },
  {
    id: 'indonesia',
    label: '印尼',
    eras: [
      { id: 'idkingdoms', label: '群島王國', range: '650–1500' },
      { id: 'iddutch', label: '荷屬東印度', range: '1602–1942' },
      { id: 'idindependence', label: '日佔與獨立', range: '1942–1950' },
      { id: 'idmodern', label: '共和國至當代', range: '1950–2026' },
    ],
  },
  {
    id: 'india',
    label: '印度',
    eras: [
      { id: 'inancient', label: '古代帝國', range: '前321–550' },
      { id: 'inmughal', label: '德里蘇丹國與蒙兀兒', range: '1206–1757' },
      { id: 'inbritish', label: '英屬印度', range: '1757–1947' },
      { id: 'inmodern', label: '獨立與當代', range: '1947–2026' },
    ],
  },
  {
    id: 'myanmar',
    label: '緬甸',
    eras: [
      { id: 'mmpagan', label: '蒲甘王朝', range: '1044–1287' },
      { id: 'mmtoungoo', label: '東吁王朝', range: '1531–1753' },
      { id: 'mmkonbaung', label: '貢榜王朝', range: '1752–1885' },
      { id: 'mmmodern', label: '現代', range: '1942–2021' },
    ],
  },
  {
    id: 'cambodia',
    label: '柬埔寨',
    eras: [
      { id: 'khfunan', label: '扶南與真臘', range: '100–802' },
      { id: 'khangkor', label: '吳哥極盛', range: '1113–1431' },
      { id: 'khpostangkor', label: '洛韋與保護國', range: '1431–1863' },
      { id: 'khmodern', label: '現代', range: '1953–2000' },
    ],
  },
  {
    id: 'singapore',
    label: '新加坡',
    eras: [
      { id: 'sgtemasek', label: '淡馬錫與柔佛', range: '1299–1818' },
      { id: 'sgstraits', label: '開埠與海峽殖民地', range: '1819–1941' },
      { id: 'sgwwii', label: '昭南淪陷與自治', range: '1942–1964' },
      { id: 'sgrepublic', label: '獨立與現代化', range: '1965–2000' },
    ],
  },
  {
    id: 'mongolia',
    label: '蒙古',
    eras: [
      { id: 'mnsteppe', label: '匈奴突厥與草原諸部', range: '前209–1205' },
      { id: 'mnempire', label: '大蒙古國', range: '1206–1368' },
      { id: 'mnnorthern', label: '北元與喀爾喀', range: '1368–1910' },
      { id: 'mnmodern', label: '獨立與民主轉型', range: '1911–1992' },
    ],
  },
  {
    id: 'egypt',
    label: '埃及',
    eras: [
      { id: 'egpharaonic', label: '古王國至新王國', range: '前3100–前1070' },
      { id: 'egptolemaic', label: '托勒密與羅馬埃及', range: '前332–641' },
      { id: 'egislamic', label: '法蒂瑪、馬穆魯克與奧斯曼', range: '641–1798' },
      { id: 'egmodern', label: '現代化與共和國', range: '1798–2011' },
    ],
  },
  {
    id: 'iran',
    label: '伊朗',
    eras: [
      { id: 'irpersia', label: '阿契美尼德與薩珊波斯', range: '前550–651' },
      { id: 'irislamic', label: '伊斯蘭化與伊兒汗時代', range: '651–1501' },
      { id: 'irsafavid', label: '薩非王朝至立憲革命', range: '1501–1925' },
      { id: 'irmodern', label: '巴列維與伊斯蘭共和國', range: '1925–2000' },
    ],
  },
  {
    id: 'iraq',
    label: '伊拉克',
    eras: [
      { id: 'iqmesopotamia', label: '蘇美爾、巴比倫與亞述', range: '前3000–前539' },
      { id: 'iqabbasid', label: '阿拔斯哈里發與巴格達', range: '637–1258' },
      { id: 'iqottoman', label: '伊兒汗至奧斯曼兩河', range: '1258–1918' },
      { id: 'iqmodern', label: '王國獨立與現代共和國', range: '1920–2003' },
    ],
  },
  {
    id: 'turkey',
    label: '土耳其',
    eras: [
      { id: 'trancient', label: '赫梯、安納托利亞與拜占庭', range: '前1600–1071' },
      { id: 'trseljuk', label: '塞爾柱魯姆與奧斯曼崛起', range: '1071–1453' },
      { id: 'trottoman', label: '奧斯曼帝國盛衰', range: '1453–1918' },
      { id: 'trrepublic', label: '土耳其共和國', range: '1919–2000' },
    ],
  },
  {
    id: 'germany',
    label: '德國',
    eras: [
      { id: 'dehre', label: '神聖羅馬帝國', range: '962–1648' },
      { id: 'deprussia', label: '普魯士與德意志帝國', range: '1648–1918' },
      { id: 'deweimar', label: '威瑪與納粹德國', range: '1918–1945' },
      { id: 'demodern', label: '分裂與現代德國', range: '1945–2005' },
    ],
  },
  {
    id: 'uk',
    label: '英國',
    eras: [
      { id: 'ukmedieval', label: '諾曼與中世紀王國', range: '1066–1485' },
      { id: 'uktudor', label: '都鐸與斯圖亞特革命', range: '1485–1707' },
      { id: 'ukempire', label: '大英帝國與工業革命', range: '1707–1914' },
      { id: 'ukmodern', label: '兩次大戰與現代英國', range: '1914–2005' },
    ],
  },
  {
    id: 'france',
    label: '法國',
    eras: [
      { id: 'frmedieval', label: '法蘭克與百年戰爭', range: '843–1589' },
      { id: 'frbourbon', label: '波旁絕對王權', range: '1589–1789' },
      { id: 'frrevolution', label: '大革命與拿破崙時代', range: '1789–1871' },
      { id: 'frmodern', label: '第三共和至現代法國', range: '1871–2005' },
    ],
  },
  {
    id: 'italy',
    label: '義大利',
    eras: [
      { id: 'itrome', label: '古羅馬共和與帝國', range: '前509–476' },
      { id: 'itrenaissance', label: '城邦與文藝復興', range: '1300–1600' },
      { id: 'itrisorgimento', label: '復興運動與義大利王國', range: '1815–1922' },
      { id: 'itmodern', label: '法西斯與現代共和國', range: '1922–2005' },
    ],
  },
  {
    id: 'spain',
    label: '西班牙',
    eras: [
      { id: 'esreconquista', label: '安達盧斯與收復失地', range: '711–1492' },
      { id: 'esempire', label: '哈布斯堡黃金帝國', range: '1492–1700' },
      { id: 'esbourbon', label: '波旁改革與憲政動盪', range: '1700–1931' },
      { id: 'esmodern', label: '內戰、佛朗哥與民主轉型', range: '1931–2005' },
    ],
  },
  {
    id: 'russia',
    label: '俄羅斯',
    eras: [
      { id: 'rurus', label: '基輔羅斯與莫斯科公國', range: '862–1613' },
      { id: 'ruempire', label: '俄羅斯帝國擴張與改革', range: '1613–1917' },
      { id: 'rusoviet', label: '十月革命與蘇聯時代', range: '1917–1991' },
      { id: 'rumodern', label: '蘇聯解體與現代俄羅斯', range: '1991–2008' },
    ],
  },
  {
    id: 'poland',
    label: '波蘭',
    eras: [
      { id: 'plpiast', label: '皮雅斯特與雅蓋隆王朝', range: '966–1569' },
      { id: 'plcommonwealth', label: '波蘭立陶宛聯邦與瓜分', range: '1569–1795' },
      { id: 'plinterwar', label: '復國與二戰抗爭', range: '1918–1945' },
      { id: 'plmodern', label: '團結工聯與現代波蘭', range: '1945–2004' },
    ],
  },
  {
    id: 'ukraine',
    label: '烏克蘭',
    eras: [
      { id: 'uakyivan', label: '基輔羅斯與加利西亞', range: '882–1349' },
      { id: 'uacossack', label: '哥薩克酋長國', range: '1648–1775' },
      { id: 'uasoviet', label: '二十世紀動盪與蘇維埃時期', range: '1917–1991' },
      { id: 'uamodern', label: '獨立建國與現代烏克蘭', range: '1991–2014' },
    ],
  },
  {
    id: 'romania',
    label: '羅馬尼亞',
    eras: [
      { id: 'rodacia', label: '達契亞與羅馬行省', range: '101–1330' },
      { id: 'roprincipalities', label: '瓦拉幾亞與摩爾達維亞公國', range: '1330–1859' },
      { id: 'rokingdom', label: '統一獨立與羅馬尼亞王國', range: '1859–1947' },
      { id: 'romodern', label: '戰後體制與現代羅馬尼亞', range: '1947–2007' },
    ],
  },
  {
    id: 'netherlands',
    label: '荷蘭',
    eras: [
      { id: 'nlrevolt', label: '低地諸省與八十年戰爭', range: '1568–1648' },
      { id: 'nlgolden', label: '荷蘭黃金時代與海上貿易', range: '1602–1795' },
      { id: 'nlkingdom', label: '荷蘭王國與殖民帝國', range: '1815–1945' },
      { id: 'nlmodern', label: '二戰重建與歐洲整合', range: '1945–2005' },
    ],
  },
  {
    id: 'belgium',
    label: '比利時',
    eras: [
      { id: 'beflanders', label: '法蘭德斯與勃艮第低地', range: '1302–1789' },
      { id: 'berevolution', label: '獨立建國與立憲王國', range: '1789–1885' },
      { id: 'beworldwars', label: '兩次大戰與戰後重建', range: '1914–1957' },
      { id: 'bemodern', label: '聯邦轉型與歐盟中樞', range: '1958–2005' },
    ],
  },
  {
    id: 'usa',
    label: '美國',
    eras: [
      { id: 'uscolonial', label: '殖民地與獨立建國', range: '1607–1789' },
      { id: 'uscivilwar', label: '西進運動與南北戰爭', range: '1789–1877' },
      { id: 'usworldwars', label: '鍍金時代與兩次大戰', range: '1877–1945' },
      { id: 'usmodern', label: '冷戰超級大國與當代美國', range: '1945–2008' },
    ],
  },
  {
    id: 'canada',
    label: '加拿大',
    eras: [
      { id: 'cacolonial', label: '新法蘭西與英屬北美', range: '1608–1867' },
      { id: 'caconfed', label: '聯邦成立與橫貫鐵路', range: '1867–1914' },
      { id: 'caworldwars', label: '兩次大戰與主權獨立', range: '1914–1945' },
      { id: 'camodern', label: '多元文化憲政與現代加拿大', range: '1945–2005' },
    ],
  },
  {
    id: 'mexico',
    label: '墨西哥',
    eras: [
      { id: 'mxmesoamerica', label: '馬雅、阿茲特克與中美洲文明', range: '250–1521' },
      { id: 'mxnewspain', label: '西班牙征服與新西班牙', range: '1521–1821' },
      { id: 'mxrevolution', label: '獨立戰爭、改革與墨西哥革命', range: '1821–1920' },
      { id: 'mxmodern', label: '二十世紀建制與現代墨西哥', range: '1920–2006' },
    ],
  },
  {
    id: 'brazil',
    label: '巴西',
    eras: [
      { id: 'brcolonial', label: '葡屬殖民與甘蔗黃金經濟', range: '1500–1822' },
      { id: 'brempire', label: '獨立與巴西帝國', range: '1822–1889' },
      { id: 'brrepublic', label: '舊共和國與瓦加斯時代', range: '1889–1964' },
      { id: 'brmodern', label: '軍政轉型與現代巴西', range: '1964–2005' },
    ],
  },
  {
    id: 'colombia',
    label: '哥倫比亞',
    eras: [
      { id: 'cocolonial', label: '穆伊斯卡與新格拉納達', range: '1538–1810' },
      { id: 'cograncolombia', label: '獨立與大哥倫比亞', range: '1810–1831' },
      { id: 'corepublic', label: '兩黨衝突與咖啡經濟', range: '1831–1958' },
      { id: 'comodern', label: '現代憲政與和平進程', range: '1958–2005' },
    ],
  },
  {
    id: 'argentina',
    label: '阿根廷',
    eras: [
      { id: 'arindependence', label: '拉普拉塔總督轄區與獨立', range: '1776–1853' },
      { id: 'arbuilding', label: '聯邦統一與農牧黃金期', range: '1853–1930' },
      { id: 'arperon', label: '庇隆主義與二十世紀政局', range: '1930–1983' },
      { id: 'armodern', label: '民主重建與現代阿根廷', range: '1983–2005' },
    ],
  },
  {
    id: 'peru',
    label: '秘魯',
    eras: [
      { id: 'peinca', label: '安第斯古文明與印加帝國', range: '1200–1533' },
      { id: 'peviceroyalty', label: '西班牙征服與秘魯總督區', range: '1533–1824' },
      { id: 'perepublic', label: '獨立建國與硝石戰爭', range: '1824–1968' },
      { id: 'pemodern', label: '現代改革與民主轉型', range: '1968–2005' },
    ],
  },
  {
    id: 'venezuela',
    label: '委內瑞拉',
    eras: [
      { id: 'vecolonial', label: '殖民時期與加拉加斯都督府', range: '1527–1810' },
      { id: 'vebolivar', label: '玻利瓦爾獨立戰爭', range: '1810–1830' },
      { id: 'veoil', label: '石油經濟與威權變局', range: '1830–1958' },
      { id: 'vemodern', label: '民主公約與當代委內瑞拉', range: '1958–2005' },
    ],
  },
]

/** 依時代 id 反查所屬國家與時代資料；查不到回 null。 */
export function findCatalogEra(
  eraId: string,
): { country: CatalogCountry; era: CatalogEra } | null {
  for (const country of ERA_CATALOG) {
    const era = country.eras.find((e) => e.id === eraId)
    if (era) return { country, era }
  }
  return null
}

/** 年份顯示：西元前寫成「前100年」，與站內年份顯示一致。 */
export function formatYear(year: number): string {
  return year < 0 ? `前${-year}年` : `${year}年`
}

/* ── 日期與確定性亂數 ── */

/** 本地時區的日期鍵（YYYY-MM-DD）。 */
export function localDateKey(date: Date = new Date()): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

/** 日期鍵加減天數（本地時區）；delta = -1 即昨天。 */
export function shiftDateKey(dateKey: string, delta: number): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey)
  if (!m) return dateKey
  const d = new Date(
    Number(m[1]),
    Number(m[2]) - 1,
    Number(m[3]) + delta,
  )
  return localDateKey(d)
}

/** 字串雜湊（FNV-1a 32 位元）。 */
export function hashSeed(seed: string): number {
  let h = 2166136261 >>> 0
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

/** mulberry32：種子萬用亂數產生器（回傳 [0,1)）。 */
export function mulberry32(seedNum: number): () => number {
  let a = seedNum >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Fisher–Yates 洗牌（回傳新陣列，不改原陣列）。 */
function shuffle<T>(items: T[], rng: () => number): T[] {
  const out = items.slice()
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    const tmp = out[i]
    out[i] = out[j]
    out[j] = tmp
  }
  return out
}

/* ── 出題 ── */

/** 可出題的事件池：只取帶 id 的事件條目（深層連結與詳情卡都需要 id）。 */
function eventPool(index: SearchIndex): SearchItem[] {
  return index.items.filter((it) => it.k === 'ev' && typeof it.id === 'string' && it.id)
}

/** 從池抽出 n 個未被使用的事件；不夠時回傳盡可能多的不重複事件。 */
function drawEvents(
  pool: SearchItem[],
  used: Set<string>,
  n: number,
  rng: () => number,
): SearchItem[] {
  const candidates = shuffle(
    pool.filter((it) => !used.has(it.id as string)),
    rng,
  )
  return candidates.slice(0, n)
}

interface RoundState {
  pool: SearchItem[]
  used: Set<string>
  rng: () => number
}

/** 史事年份題：正確年份 ＋ 三個相距至少 5 年的真實事件年份。 */
function makeEventYearQuestion(
  state: RoundState,
  ev: SearchItem,
): QuizQuestion | null {
  const answerYear = ev.y
  const answerKey = String(Math.abs(answerYear))
  const usedYears = new Set<number>([answerYear])

  // 干擾年份：優先同國事件，不足時退回全部事件；彼此相距至少 5 年。
  const sameCountry = state.pool.filter(
    (it) => it.t === ev.t && it.id !== ev.id && !state.used.has(it.id as string),
  )
  const others = state.pool.filter(
    (it) => it.id !== ev.id && !state.used.has(it.id as string),
  )
  const ordered = [
    ...shuffle(sameCountry, state.rng),
    ...shuffle(others, state.rng),
  ]
  const distractorYears: number[] = []
  for (const gap of [5, 2, 1]) {
    for (const it of ordered) {
      if (distractorYears.length >= 3) break
      const y = it.y
      if (usedYears.has(y)) continue
      if (usedYears.has(answerYear) && Math.abs(y - answerYear) < gap) continue
      if (distractorYears.some((d) => Math.abs(d - y) < gap)) continue
      usedYears.add(y)
      distractorYears.push(y)
    }
    if (distractorYears.length >= 3) break
  }
  if (distractorYears.length < 3) return null

  const clue =
    ev.s && !ev.s.includes(answerKey) ? ev.s : undefined
  const eraRef = findCatalogEra(ev.e)
  const choices: QuizChoice[] = [
    { id: `year:${answerYear}`, label: formatYear(answerYear) },
    ...distractorYears.map((y) => ({
      id: `year:${y}`,
      label: formatYear(y),
    })),
  ]
  const explanation = eraRef
    ? `「${ev.n}」發生於 ${formatYear(answerYear)}，屬${eraRef.country.label}·${eraRef.era.label}。`
    : `「${ev.n}」發生於 ${formatYear(answerYear)}。`
  return {
    id: `event-year:${ev.id}`,
    kind: 'event-year',
    prompt: `「${ev.n}」發生於哪一年？`,
    clue,
    choices: shuffle(choices, state.rng),
    answerId: `year:${answerYear}`,
    explanation,
    sourceEvent: ev,
  }
}

/** 跨國歸屬題：正確國家·時代 ＋ 三個其他真實時代。 */
function makeEventCountryQuestion(
  state: RoundState,
  ev: SearchItem,
): QuizQuestion | null {
  const ref = findCatalogEra(ev.e)
  if (!ref) return null
  const correctLabel = `${ref.country.label}·${ref.era.label}`
  // 線索：摘要若直接點名該國，會變成送分題，不掛。
  const clue = ev.s && !ev.s.includes(ref.country.label) ? ev.s : undefined

  const otherEras = ERA_CATALOG.flatMap((country) =>
    country.eras
      .filter((era) => era.id !== ev.e)
      .map((era) => ({
        id: era.id,
        label: `${country.label}·${era.label}`,
      })),
  )
  const distractors = shuffle(otherEras, state.rng).slice(0, 3)
  if (distractors.length < 3) return null

  const choices: QuizChoice[] = [
    { id: ref.era.id, label: correctLabel },
    ...distractors.map((d) => ({ id: d.id, label: d.label })),
  ]
  const explanation = `「${ev.n}」（${formatYear(ev.y)}）屬於${correctLabel}（${ref.era.range}）。`
  return {
    id: `event-country:${ev.id}`,
    kind: 'event-country',
    prompt: `「${ev.n}」（${formatYear(ev.y)}）屬於哪一個國家與時代？`,
    clue,
    choices: shuffle(choices, state.rng),
    answerId: ref.era.id,
    explanation,
    sourceEvent: ev,
  }
}

/** 先後順序題：四件年份互異且相距至少 20 年的史事，問哪一件最早。 */
function makeEarliestQuestion(state: RoundState): QuizQuestion | null {
  const picked: SearchItem[] = []
  const ordered = shuffle(
    state.pool.filter((it) => !state.used.has(it.id as string)),
    state.rng,
  )
  for (const it of ordered) {
    if (picked.length >= 4) break
    const ok = picked.every((p) => Math.abs(p.y - it.y) >= 20)
    if (!ok) continue
    // 盡量橫跨兩個國家：前三件同國時，第四件優先取他國。
    if (picked.length === 3 && picked.every((p) => p.t === it.t)) {
      const crossCountry = ordered.find(
        (x) =>
          !picked.includes(x) &&
          x.t !== it.t &&
          picked.every((p) => Math.abs(p.y - x.y) >= 20),
      )
      if (crossCountry) {
        picked.push(crossCountry)
        continue
      }
    }
    picked.push(it)
  }
  if (picked.length < 4) return null

  const chronological = picked
    .slice()
    .sort((a, b) => a.y - b.y)
  const earliest = chronological[0]
  const choices: QuizChoice[] = shuffle(
    picked.map((it) => ({
      id: it.id as string,
      label: it.n,
    })),
    state.rng,
  )
  const order = chronological
    .map((it) => `${formatYear(it.y)}「${it.n}」`)
    .join('；')
  const explanation = `依時間排序：${order}。最早的是「${earliest.n}」（${formatYear(earliest.y)}）。`
  for (const it of picked) state.used.add(it.id as string)
  return {
    id: `earliest:${earliest.id}`,
    kind: 'earliest',
    prompt: '以下哪一件史事發生時間最早？',
    choices,
    answerId: earliest.id as string,
    explanation,
    sourceEvent: earliest,
  }
}

/**
 * 產生一輪測驗：count 題、三種題型均衡混合（5 題＝年份 2＋歸屬 2＋順序 1，
 * 次序由種子決定）。同一 (index, seed) 必產生完全相同的結果。
 */
export function generateQuizRound(
  index: SearchIndex,
  seed: string,
  count = 5,
): QuizQuestion[] {
  const pool = eventPool(index)
  if (pool.length < 12) return []
  const state: RoundState = {
    pool,
    used: new Set<string>(),
    rng: mulberry32(hashSeed(seed)),
  }

  // 題型配置：三種各至少一題（count ≥ 3 時），其餘循環補齊，再洗牌。
  const pattern: QuizKind[] = ['event-year', 'event-country', 'earliest']
  const kinds: QuizKind[] = []
  for (let i = 0; i < count; i++) {
    kinds.push(pattern[i % pattern.length])
  }
  const orderedKinds = shuffle(kinds, state.rng)

  const questions: QuizQuestion[] = []
  for (const kind of orderedKinds) {
    if (kind === 'earliest') {
      const q = makeEarliestQuestion(state)
      if (q) questions.push(q)
      continue
    }
    const drawn = drawEvents(state.pool, state.used, 1, state.rng)
    const ev = drawn[0]
    if (!ev) continue
    state.used.add(ev.id as string)
    const q =
      kind === 'event-year'
        ? makeEventYearQuestion(state, ev)
        : makeEventCountryQuestion(state, ev)
    if (q) questions.push(q)
  }
  return questions
}

/* ── 戰績分享文字 ── */

export function formatQuizShareText(opts: {
  dateKey: string
  isDaily: boolean
  results: boolean[]
  streak: number
  shareUrl: string
}): string {
  const correct = opts.results.filter(Boolean).length
  const strip = opts.results.map((ok) => (ok ? '🟩' : '🟥')).join('')
  const lines: string[] = []
  lines.push(
    opts.isDaily
      ? `歷史回顧 每日挑戰 ${opts.dateKey}`
      : '歷史回顧 隨機練習',
  )
  lines.push(`${strip} ${correct}/${opts.results.length}`)
  if (opts.isDaily) lines.push(`連續挑戰 ${opts.streak} 天`)
  if (opts.shareUrl) lines.push(opts.shareUrl)
  return lines.join('\n')
}

/* ── localStorage 存續（一律 try/catch 包住，無 localStorage 時退回預設值） ── */

const STORAGE_KEY = 'hf-daily-quiz-v1'

function defaultStats(): DailyQuizStats {
  return {
    lastCompletedDate: null,
    lastScore: null,
    lastResults: null,
    streak: 0,
    bestStreak: 0,
    totalPlayed: 0,
  }
}

export function readDailyQuizStats(): DailyQuizStats {
  if (typeof localStorage === 'undefined') return defaultStats()
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return defaultStats()
    const parsed = JSON.parse(raw) as Partial<DailyQuizStats> | null
    if (!parsed || typeof parsed !== 'object') return defaultStats()
    return {
      lastCompletedDate:
        typeof parsed.lastCompletedDate === 'string'
          ? parsed.lastCompletedDate
          : null,
      lastScore:
        typeof parsed.lastScore === 'number' ? parsed.lastScore : null,
      lastResults: Array.isArray(parsed.lastResults)
        ? parsed.lastResults.filter((r) => typeof r === 'boolean')
        : null,
      streak: Number.isFinite(parsed.streak) ? Number(parsed.streak) : 0,
      bestStreak: Number.isFinite(parsed.bestStreak)
        ? Number(parsed.bestStreak)
        : 0,
      totalPlayed: Number.isFinite(parsed.totalPlayed)
        ? Number(parsed.totalPlayed)
        : 0,
    }
  } catch {
    return defaultStats()
  }
}

function writeDailyQuizStats(stats: DailyQuizStats): void {
  if (typeof localStorage === 'undefined') return
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(stats))
  } catch {
    /* 存儲失敗（例如隱私模式）不影響遊玩，只是不留紀錄。 */
  }
}

/**
 * 記錄一輪完成的戰績。連續天數規則：
 * - 上次完成日為昨天 → 連續天數加 1；
 * - 今日已完成（重玩今日題目）→ 維持原天數，且不重複計局數；
 * - 其他 → 重新起算為 1。
 */
export function recordDailyQuizResult(
  dateKey: string,
  results: boolean[],
): DailyQuizStats {
  const prev = readDailyQuizStats()
  const score = results.filter(Boolean).length
  let streak: number
  let totalPlayed = prev.totalPlayed
  if (prev.lastCompletedDate === dateKey) {
    streak = prev.streak
  } else if (prev.lastCompletedDate === shiftDateKey(dateKey, -1)) {
    streak = prev.streak + 1
    totalPlayed += 1
  } else {
    streak = 1
    totalPlayed += 1
  }
  const next: DailyQuizStats = {
    lastCompletedDate: dateKey,
    lastScore: score,
    lastResults: results,
    streak,
    bestStreak: Math.max(prev.bestStreak, streak),
    totalPlayed,
  }
  writeDailyQuizStats(next)
  return next
}