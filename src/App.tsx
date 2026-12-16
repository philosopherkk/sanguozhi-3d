import { lazy, Suspense, useEffect, type ComponentType } from 'react'
import { PortraitGallery } from './components/PortraitGallery'
import { AtlasNavigator } from './components/AtlasNavigator'
import { GlobalSearchModal } from './components/GlobalSearchModal'
import { DocumentaryPlayer } from './components/DocumentaryPlayer'
import { SameYearAsiaModal } from './components/SameYearAsiaModal'
import { PersonDossierDrawer } from './components/PersonDossierDrawer'
import { StoryTourPlayer } from './components/StoryTourPlayer'
import { AtlasExportModal } from './components/AtlasExportModal'
import { DailyQuizModal } from './components/DailyQuizModal'
import {
  countryLabelForTopic,
  eraSlotsForTopic,
  TopicProvider,
  useTopic,
  type ArgentinaEraSlot,
  type BelgiumEraSlot,
  type BrazilEraSlot,
  type CambodiaEraSlot,
  type CanadaEraSlot,
  type ColombiaEraSlot,
  type EgyptEraSlot,
  type FranceEraSlot,
  type GermanyEraSlot,
  type IndonesiaEraSlot,
  type IndiaEraSlot,
  type IranEraSlot,
  type IraqEraSlot,
  type ItalyEraSlot,
  type KoreaEraSlot,
  type MalaysiaEraSlot,
  type MexicoEraSlot,
  type MongoliaEraSlot,
  type MyanmarEraSlot,
  type NetherlandsEraSlot,
  type PeruEraSlot,
  type PhilippinesEraSlot,
  type PolandEraSlot,
  type RomaniaEraSlot,
  type RussiaEraSlot,
  type SingaporeEraSlot,
  type SpainEraSlot,
  type ThailandEraSlot,
  type TurkeyEraSlot,
  type UkEraSlot,
  type UkraineEraSlot,
  type UsaEraSlot,
  type VenezuelaEraSlot,
  type VietnamEraSlot,
} from './state/TopicContext'
import type { JapanDeepDivePack } from './japanEras/deepDiveTypes'
import { ASIA_COUNTRY_GEOMETRY_PROVENANCE } from './geo/asiaCountryDomains'
import {
  onTimelineChange,
  readTimelineFromUrl,
  writeTimelineToUrl,
} from './lib/timelineUrl'
import { BottomBar } from './components/BottomBar'
import './App.css'
import './mobile.css'

const ZhouApp = lazy(() =>
  import('./zhou/ZhouApp').then((m) => ({ default: m.ZhouApp })),
)
const QinHanApp = lazy(() =>
  import('./qinhan/QinHanApp').then((m) => ({ default: m.QinHanApp })),
)
const SanguozhiApp = lazy(() =>
  import('./SanguozhiApp').then((m) => ({ default: m.SanguozhiApp })),
)
const ModernJapanApp = lazy(() =>
  import('./modernJapan/ModernJapanApp').then((m) => ({
    default: m.ModernJapanApp,
  })),
)
const HeianApp = lazy(() =>
  import('./heian/HeianApp').then((m) => ({ default: m.HeianApp })),
)
const SengokuApp = lazy(() =>
  import('./sengoku/SengokuApp').then((m) => ({ default: m.SengokuApp })),
)
const BakumatsuApp = lazy(() =>
  import('./bakumatsu/BakumatsuApp').then((m) => ({ default: m.BakumatsuApp })),
)
const KofunApp = lazy(() =>
  import('./kofun/KofunApp').then((m) => ({ default: m.KofunApp })),
)
const AsukaApp = lazy(() =>
  import('./asuka/AsukaApp').then((m) => ({ default: m.AsukaApp })),
)
const NaraApp = lazy(() =>
  import('./nara/NaraApp').then((m) => ({ default: m.NaraApp })),
)
const KamakuraApp = lazy(() =>
  import('./kamakura/KamakuraApp').then((m) => ({ default: m.KamakuraApp })),
)
const MuromachiApp = lazy(() =>
  import('./muromachi/MuromachiApp').then((m) => ({ default: m.MuromachiApp })),
)
const AzuchiApp = lazy(() =>
  import('./azuchi/AzuchiApp').then((m) => ({ default: m.AzuchiApp })),
)
const EdoJapanApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./japanEras/packs/edoPack'),
  ]).then(([app, data]) => ({
    default: function EdoEra() {
      return <app.DeepDiveApp pack={data.EDO_PACK} />
    },
  })),
)

function lazyPack(
  loadPack: () => Promise<{ default: ComponentType }>,
) {
  return lazy(loadPack)
}

const JinApp = lazyPack(() =>
  Promise.all([
    import('./imperial/ImperialApp'),
    import('./imperial/data/jinPack'),
  ]).then(([app, data]) => ({
    default: function JinEra() {
      return <app.ImperialApp pack={data.JIN_PACK} />
    },
  })),
)
const NanbeiApp = lazyPack(() =>
  Promise.all([
    import('./imperial/ImperialApp'),
    import('./imperial/data/nanbeiPack'),
  ]).then(([app, data]) => ({
    default: function NanbeiEra() {
      return <app.ImperialApp pack={data.NANBEI_PACK} />
    },
  })),
)
const SuiApp = lazyPack(() =>
  Promise.all([
    import('./imperial/ImperialApp'),
    import('./imperial/data/suiPack'),
  ]).then(([app, data]) => ({
    default: function SuiEra() {
      return <app.ImperialApp pack={data.SUI_PACK} />
    },
  })),
)
const TangApp = lazyPack(() =>
  Promise.all([
    import('./imperial/ImperialApp'),
    import('./imperial/data/tangPack'),
  ]).then(([app, data]) => ({
    default: function TangEra() {
      return <app.ImperialApp pack={data.TANG_PACK} />
    },
  })),
)
const WudaiApp = lazyPack(() =>
  Promise.all([
    import('./imperial/ImperialApp'),
    import('./imperial/data/wudaiPack'),
  ]).then(([app, data]) => ({
    default: function WudaiEra() {
      return <app.ImperialApp pack={data.WUDAI_PACK} />
    },
  })),
)
const LiaoSongApp = lazyPack(() =>
  Promise.all([
    import('./imperial/ImperialApp'),
    import('./imperial/data/liaosongPack'),
  ]).then(([app, data]) => ({
    default: function LiaoSongEra() {
      return <app.ImperialApp pack={data.LIAOSONG_PACK} />
    },
  })),
)
const YuanMingQingApp = lazyPack(() =>
  Promise.all([
    import('./imperial/ImperialApp'),
    import('./imperial/data/yuanMingQingPack'),
  ]).then(([app, data]) => ({
    default: function YuanMingQingEra() {
      return <app.ImperialApp pack={data.YUAN_MING_QING_PACK} />
    },
  })),
)
const MinguoApp = lazyPack(() =>
  Promise.all([
    import('./imperial/ImperialApp'),
    import('./imperial/data/minguoPack'),
  ]).then(([app, data]) => ({
    default: function MinguoEra() {
      return <app.ImperialApp pack={data.MINGUO_PACK} />
    },
  })),
)
const CivilWarApp = lazyPack(() =>
  Promise.all([
    import('./imperial/ImperialApp'),
    import('./imperial/data/civilWarPack'),
  ]).then(([app, data]) => ({
    default: function CivilWarEra() {
      return <app.ImperialApp pack={data.CIVIL_WAR_PACK} />
    },
  })),
)
const PrcApp = lazyPack(() =>
  Promise.all([
    import('./imperial/ImperialApp'),
    import('./imperial/data/prcPack'),
  ]).then(([app, data]) => ({
    default: function PrcEra() {
      return <app.ImperialApp pack={data.PRC_PACK} />
    },
  })),
)

/**
 * 韓國、泰國、越南、馬來西亞、菲律賓、印尼、印度、緬甸、柬埔寨、新加坡、蒙古
 * 十一國四十四包的共同補充欄。
 * pack 檔本身不動：維基總覽連結、成語語域與領土口徑都在這裡補上，
 * 免得把「亞洲—太平洋戰區」的戰區口徑誤掛到馬六甲或素可泰的地圖上。
 */
const COUNTRY_WIKI_URL: Record<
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
  | 'venezuela',
  string
> = {
  korea: 'https://zh.wikipedia.org/wiki/韓國歷史',
  thailand: 'https://zh.wikipedia.org/wiki/泰國歷史',
  vietnam: 'https://zh.wikipedia.org/wiki/越南歷史',
  malaysia: 'https://zh.wikipedia.org/wiki/馬來西亞歷史',
  philippines: 'https://zh.wikipedia.org/wiki/菲律賓歷史',
  indonesia: 'https://zh.wikipedia.org/wiki/印尼歷史',
  india: 'https://zh.wikipedia.org/wiki/印度歷史',
  myanmar: 'https://zh.wikipedia.org/wiki/緬甸歷史',
  cambodia: 'https://zh.wikipedia.org/wiki/柬埔寨',
  singapore: 'https://zh.wikipedia.org/wiki/新加坡歷史',
  mongolia: 'https://zh.wikipedia.org/wiki/蒙古歷史',
  egypt: 'https://zh.wikipedia.org/wiki/埃及歷史',
  iran: 'https://zh.wikipedia.org/wiki/伊朗歷史',
  iraq: 'https://zh.wikipedia.org/wiki/伊拉克',
  turkey: 'https://zh.wikipedia.org/wiki/土耳其',
  germany: 'https://zh.wikipedia.org/wiki/德國歷史',
  uk: 'https://zh.wikipedia.org/wiki/英國歷史',
  france: 'https://zh.wikipedia.org/wiki/法國歷史',
  italy: 'https://zh.wikipedia.org/wiki/義大利歷史',
  spain: 'https://zh.wikipedia.org/wiki/西班牙歷史',
  russia: 'https://zh.wikipedia.org/wiki/俄羅斯歷史',
  poland: 'https://zh.wikipedia.org/wiki/波蘭歷史',
  ukraine: 'https://zh.wikipedia.org/wiki/烏克蘭歷史',
  romania: 'https://zh.wikipedia.org/wiki/羅馬尼亞歷史',
  netherlands: 'https://zh.wikipedia.org/wiki/荷蘭歷史',
  belgium: 'https://zh.wikipedia.org/wiki/比利時',
  usa: 'https://zh.wikipedia.org/wiki/美國歷史',
  canada: 'https://zh.wikipedia.org/wiki/加拿大歷史',
  mexico: 'https://zh.wikipedia.org/wiki/墨西哥',
  brazil: 'https://zh.wikipedia.org/wiki/巴西歷史',
  colombia: 'https://zh.wikipedia.org/wiki/哥倫比亞',
  argentina: 'https://zh.wikipedia.org/wiki/阿根廷歷史',
  peru: 'https://zh.wikipedia.org/wiki/秘魯歷史',
  venezuela: 'https://zh.wikipedia.org/wiki/委內瑞拉',
}

const COUNTRY_TERRITORY_NOTE_ZH =
  '色塊為通說控制範圍示意：頂點以經緯度定位後手繪，海岸線採 Natural Earth 公有領域底圖，未經剪裁或測量，故邊界僅供區域對照。非行政區界，亦不表示實效支配無爭議；界線隨年代變動，爭議見對應事件之起因／經過／結果。'

type CountryKey = keyof typeof COUNTRY_WIKI_URL

function countryPack(
  pack: JapanDeepDivePack,
  country: CountryKey,
): JapanDeepDivePack {
  return {
    ...pack,
    countryWikiUrl: COUNTRY_WIKI_URL[country],
    territoryNote: COUNTRY_TERRITORY_NOTE_ZH,
    geometryNote: ASIA_COUNTRY_GEOMETRY_PROVENANCE,
    chengyuLocales: ['shared'],
  }
}

const KoAncientApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/korea/koancientPack'),
  ]).then(([app, data]) => ({
    default: function KoAncientEra() {
      return (
        <app.DeepDiveApp pack={countryPack(data.KOANCIENT_PACK, 'korea')} />
      )
    },
  })),
)
const KoGoryeoApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/korea/kogoryeoPack'),
  ]).then(([app, data]) => ({
    default: function KoGoryeoEra() {
      return (
        <app.DeepDiveApp pack={countryPack(data.KOGORYEO_PACK, 'korea')} />
      )
    },
  })),
)
const KoJoseonApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/korea/kojoseonPack'),
  ]).then(([app, data]) => ({
    default: function KoJoseonEra() {
      return (
        <app.DeepDiveApp pack={countryPack(data.KOJOSEON_PACK, 'korea')} />
      )
    },
  })),
)
const KoModernApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/korea/komodernPack'),
  ]).then(([app, data]) => ({
    default: function KoModernEra() {
      return <app.DeepDiveApp pack={countryPack(data.KOMODERN_PACK, 'korea')} />
    },
  })),
)
const ThSukhothaiApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/thailand/thsukhothaiPack'),
  ]).then(([app, data]) => ({
    default: function ThSukhothaiEra() {
      return (
        <app.DeepDiveApp
          pack={countryPack(data.THSUKHOTHAI_PACK, 'thailand')}
        />
      )
    },
  })),
)
const ThAyutthayaApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/thailand/thayutthayaPack'),
  ]).then(([app, data]) => ({
    default: function ThAyutthayaEra() {
      return (
        <app.DeepDiveApp
          pack={countryPack(data.THAYUTTHAYA_PACK, 'thailand')}
        />
      )
    },
  })),
)
const ThChakriApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/thailand/thchakriPack'),
  ]).then(([app, data]) => ({
    default: function ThChakriEra() {
      return (
        <app.DeepDiveApp pack={countryPack(data.THCHAKRI_PACK, 'thailand')} />
      )
    },
  })),
)
const ThModernApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/thailand/thmodernPack'),
  ]).then(([app, data]) => ({
    default: function ThModernEra() {
      return (
        <app.DeepDiveApp pack={countryPack(data.THMODERN_PACK, 'thailand')} />
      )
    },
  })),
)
const VnNorthApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/vietnam/vnnorthPack'),
  ]).then(([app, data]) => ({
    default: function VnNorthEra() {
      return <app.DeepDiveApp pack={countryPack(data.VNNORTH_PACK, 'vietnam')} />
    },
  })),
)
const VnDynastyApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/vietnam/vndynastyPack'),
  ]).then(([app, data]) => ({
    default: function VnDynastyEra() {
      return (
        <app.DeepDiveApp pack={countryPack(data.VNDYNASTY_PACK, 'vietnam')} />
      )
    },
  })),
)
const VnNguyenApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/vietnam/vnnguyenPack'),
  ]).then(([app, data]) => ({
    default: function VnNguyenEra() {
      return (
        <app.DeepDiveApp pack={countryPack(data.VNNGUYEN_PACK, 'vietnam')} />
      )
    },
  })),
)
const VnModernApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/vietnam/vnmodernPack'),
  ]).then(([app, data]) => ({
    default: function VnModernEra() {
      return <app.DeepDiveApp pack={countryPack(data.VNMODERN_PACK, 'vietnam')} />
    },
  })),
)
const MyMalaccaApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/malaysia/mymalaccaPack'),
  ]).then(([app, data]) => ({
    default: function MyMalaccaEra() {
      return (
        <app.DeepDiveApp pack={countryPack(data.MYMALACCA_PACK, 'malaysia')} />
      )
    },
  })),
)
const MyColonialApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/malaysia/mycolonialPack'),
  ]).then(([app, data]) => ({
    default: function MyColonialEra() {
      return (
        <app.DeepDiveApp pack={countryPack(data.MYCOLONIAL_PACK, 'malaysia')} />
      )
    },
  })),
)
const MyMerdekaApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/malaysia/mymerdekaPack'),
  ]).then(([app, data]) => ({
    default: function MyMerdekaEra() {
      return (
        <app.DeepDiveApp pack={countryPack(data.MYMERDEKA_PACK, 'malaysia')} />
      )
    },
  })),
)
const MyModernApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/malaysia/mymodernPack'),
  ]).then(([app, data]) => ({
    default: function MyModernEra() {
      return <app.DeepDiveApp pack={countryPack(data.MYMODERN_PACK, 'malaysia')} />
    },
  })),
)
const PhSpanishApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/philippines/phspanishPack'),
  ]).then(([app, data]) => ({
    default: function PhSpanishEra() {
      return <app.DeepDiveApp pack={countryPack(data.PHSPANISH_PACK, 'philippines')} />
    },
  })),
)
const PhRevolutionApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/philippines/phrevolutionPack'),
  ]).then(([app, data]) => ({
    default: function PhRevolutionEra() {
      return <app.DeepDiveApp pack={countryPack(data.PHREVOLUTION_PACK, 'philippines')} />
    },
  })),
)
const PhWarApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/philippines/phwarPack'),
  ]).then(([app, data]) => ({
    default: function PhWarEra() {
      return <app.DeepDiveApp pack={countryPack(data.PHWAR_PACK, 'philippines')} />
    },
  })),
)
const PhModernApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/philippines/phmodernPack'),
  ]).then(([app, data]) => ({
    default: function PhModernEra() {
      return <app.DeepDiveApp pack={countryPack(data.PHMODERN_PACK, 'philippines')} />
    },
  })),
)
const IdKingdomsApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/indonesia/idkingdomsPack'),
  ]).then(([app, data]) => ({
    default: function IdKingdomsEra() {
      return <app.DeepDiveApp pack={countryPack(data.IDKINGDOMS_PACK, 'indonesia')} />
    },
  })),
)
const IdDutchApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/indonesia/iddutchPack'),
  ]).then(([app, data]) => ({
    default: function IdDutchEra() {
      return <app.DeepDiveApp pack={countryPack(data.IDDUTCH_PACK, 'indonesia')} />
    },
  })),
)
const IdIndependenceApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/indonesia/idindependencePack'),
  ]).then(([app, data]) => ({
    default: function IdIndependenceEra() {
      return <app.DeepDiveApp pack={countryPack(data.IDINDEPENDENCE_PACK, 'indonesia')} />
    },
  })),
)
const IdModernApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/indonesia/idmodernPack'),
  ]).then(([app, data]) => ({
    default: function IdModernEra() {
      return <app.DeepDiveApp pack={countryPack(data.IDMODERN_PACK, 'indonesia')} />
    },
  })),
)
const InAncientApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/india/inancientPack'),
  ]).then(([app, data]) => ({
    default: function InAncientEra() {
      return <app.DeepDiveApp pack={countryPack(data.INANCIENT_PACK, 'india')} />
    },
  })),
)
const InMughalApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/india/inmughalPack'),
  ]).then(([app, data]) => ({
    default: function InMughalEra() {
      return <app.DeepDiveApp pack={countryPack(data.INMUGHAL_PACK, 'india')} />
    },
  })),
)
const InBritishApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/india/inbritishPack'),
  ]).then(([app, data]) => ({
    default: function InBritishEra() {
      return <app.DeepDiveApp pack={countryPack(data.INBRITISH_PACK, 'india')} />
    },
  })),
)
const InModernApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/india/inmodernPack'),
  ]).then(([app, data]) => ({
    default: function InModernEra() {
      return <app.DeepDiveApp pack={countryPack(data.INMODERN_PACK, 'india')} />
    },
  })),
)
const MmPaganApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/myanmar/mmpaganPack'),
  ]).then(([app, data]) => ({
    default: function MmPaganEra() {
      return <app.DeepDiveApp pack={countryPack(data.MM_PAGAN_PACK, 'myanmar')} />
    },
  })),
)
const MmToungooApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/myanmar/mmtoungooPack'),
  ]).then(([app, data]) => ({
    default: function MmToungooEra() {
      return <app.DeepDiveApp pack={countryPack(data.MM_TOUNGOO_PACK, 'myanmar')} />
    },
  })),
)
const MmKonbaungApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/myanmar/mmkonbaungPack'),
  ]).then(([app, data]) => ({
    default: function MmKonbaungEra() {
      return <app.DeepDiveApp pack={countryPack(data.MM_KONBAUNG_PACK, 'myanmar')} />
    },
  })),
)
const MmModernApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/myanmar/mmmodernPack'),
  ]).then(([app, data]) => ({
    default: function MmModernEra() {
      return <app.DeepDiveApp pack={countryPack(data.MM_MODERN_PACK, 'myanmar')} />
    },
  })),
)
const KhFunanApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/cambodia/khfunanPack'),
  ]).then(([app, data]) => ({
    default: function KhFunanEra() {
      return <app.DeepDiveApp pack={countryPack(data.KH_FUNAN_PACK, 'cambodia')} />
    },
  })),
)
const KhAngkorApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/cambodia/khangkorPack'),
  ]).then(([app, data]) => ({
    default: function KhAngkorEra() {
      return <app.DeepDiveApp pack={countryPack(data.KH_ANGKOR_PACK, 'cambodia')} />
    },
  })),
)
const KhPostAngkorApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/cambodia/khpostangkorPack'),
  ]).then(([app, data]) => ({
    default: function KhPostAngkorEra() {
      return <app.DeepDiveApp pack={countryPack(data.KH_POSTANGKOR_PACK, 'cambodia')} />
    },
  })),
)
const KhModernApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/cambodia/khmodernPack'),
  ]).then(([app, data]) => ({
    default: function KhModernEra() {
      return <app.DeepDiveApp pack={countryPack(data.KH_MODERN_PACK, 'cambodia')} />
    },
  })),
)
const SgTemasekApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/singapore/sgtemasekPack'),
  ]).then(([app, data]) => ({
    default: function SgTemasekEra() {
      return <app.DeepDiveApp pack={countryPack(data.SG_TEMASEK_PACK, 'singapore')} />
    },
  })),
)
const SgStraitsApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/singapore/sgstraitsPack'),
  ]).then(([app, data]) => ({
    default: function SgStraitsEra() {
      return <app.DeepDiveApp pack={countryPack(data.SG_STRAITS_PACK, 'singapore')} />
    },
  })),
)
const SgWw2App = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/singapore/sgww2Pack'),
  ]).then(([app, data]) => ({
    default: function SgWw2Era() {
      return <app.DeepDiveApp pack={countryPack(data.SG_WW2_PACK, 'singapore')} />
    },
  })),
)
const SgRepublicApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/singapore/sgrepublicPack'),
  ]).then(([app, data]) => ({
    default: function SgRepublicEra() {
      return <app.DeepDiveApp pack={countryPack(data.SG_REPUBLIC_PACK, 'singapore')} />
    },
  })),
)
const MnSteppeApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/mongolia/mnsteppePack'),
  ]).then(([app, data]) => ({
    default: function MnSteppeEra() {
      return <app.DeepDiveApp pack={countryPack(data.MN_STEPPE_PACK, 'mongolia')} />
    },
  })),
)
const MnEmpireApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/mongolia/mnempirePack'),
  ]).then(([app, data]) => ({
    default: function MnEmpireEra() {
      return <app.DeepDiveApp pack={countryPack(data.MN_EMPIRE_PACK, 'mongolia')} />
    },
  })),
)
const MnNorthernApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/mongolia/mnnorthernPack'),
  ]).then(([app, data]) => ({
    default: function MnNorthernEra() {
      return <app.DeepDiveApp pack={countryPack(data.MN_NORTHERN_PACK, 'mongolia')} />
    },
  })),
)
const MnModernApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/mongolia/mnmodernPack'),
  ]).then(([app, data]) => ({
    default: function MnModernEra() {
      return <app.DeepDiveApp pack={countryPack(data.MN_MODERN_PACK, 'mongolia')} />
    },
  })),
)
const EgPharaonicApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/egypt/egpharaonicPack'),
  ]).then(([app, data]) => ({
    default: function EgPharaonicEra() {
      return <app.DeepDiveApp pack={countryPack(data.EG_PHARAONIC_PACK, 'egypt')} />
    },
  })),
)
const EgPtolemaicApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/egypt/egptolemaicPack'),
  ]).then(([app, data]) => ({
    default: function EgPtolemaicEra() {
      return <app.DeepDiveApp pack={countryPack(data.EG_PTOLEMAIC_PACK, 'egypt')} />
    },
  })),
)
const EgIslamicApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/egypt/egislamicPack'),
  ]).then(([app, data]) => ({
    default: function EgIslamicEra() {
      return <app.DeepDiveApp pack={countryPack(data.EG_ISLAMIC_PACK, 'egypt')} />
    },
  })),
)
const EgModernApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/egypt/egmodernPack'),
  ]).then(([app, data]) => ({
    default: function EgModernEra() {
      return <app.DeepDiveApp pack={countryPack(data.EG_MODERN_PACK, 'egypt')} />
    },
  })),
)
const IrPersiaApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/iran/irpersiaPack'),
  ]).then(([app, data]) => ({
    default: function IrPersiaEra() {
      return <app.DeepDiveApp pack={countryPack(data.IR_PERSIA_PACK, 'iran')} />
    },
  })),
)
const IrIslamicApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/iran/irislamicPack'),
  ]).then(([app, data]) => ({
    default: function IrIslamicEra() {
      return <app.DeepDiveApp pack={countryPack(data.IR_ISLAMIC_PACK, 'iran')} />
    },
  })),
)
const IrSafavidApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/iran/irsafavidPack'),
  ]).then(([app, data]) => ({
    default: function IrSafavidEra() {
      return <app.DeepDiveApp pack={countryPack(data.IR_SAFAVID_PACK, 'iran')} />
    },
  })),
)
const IrModernApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/iran/irmodernPack'),
  ]).then(([app, data]) => ({
    default: function IrModernEra() {
      return <app.DeepDiveApp pack={countryPack(data.IR_MODERN_PACK, 'iran')} />
    },
  })),
)
const IqMesopotamiaApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/iraq/iqmesopotamiaPack'),
  ]).then(([app, data]) => ({
    default: function IqMesopotamiaEra() {
      return <app.DeepDiveApp pack={countryPack(data.IQ_MESOPOTAMIA_PACK, 'iraq')} />
    },
  })),
)
const IqAbbasidApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/iraq/iqabbasidPack'),
  ]).then(([app, data]) => ({
    default: function IqAbbasidEra() {
      return <app.DeepDiveApp pack={countryPack(data.IQ_ABBASID_PACK, 'iraq')} />
    },
  })),
)
const IqOttomanApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/iraq/iqottomanPack'),
  ]).then(([app, data]) => ({
    default: function IqOttomanEra() {
      return <app.DeepDiveApp pack={countryPack(data.IQ_OTTOMAN_PACK, 'iraq')} />
    },
  })),
)
const IqModernApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/iraq/iqmodernPack'),
  ]).then(([app, data]) => ({
    default: function IqModernEra() {
      return <app.DeepDiveApp pack={countryPack(data.IQ_MODERN_PACK, 'iraq')} />
    },
  })),
)
const TrAncientApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/turkey/trancientPack'),
  ]).then(([app, data]) => ({
    default: function TrAncientEra() {
      return <app.DeepDiveApp pack={countryPack(data.TR_ANCIENT_PACK, 'turkey')} />
    },
  })),
)
const TrSeljukApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/turkey/trseljukPack'),
  ]).then(([app, data]) => ({
    default: function TrSeljukEra() {
      return <app.DeepDiveApp pack={countryPack(data.TR_SELJUK_PACK, 'turkey')} />
    },
  })),
)
const TrOttomanApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/turkey/trottomanPack'),
  ]).then(([app, data]) => ({
    default: function TrOttomanEra() {
      return <app.DeepDiveApp pack={countryPack(data.TR_OTTOMAN_PACK, 'turkey')} />
    },
  })),
)
const TrRepublicApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/turkey/trrepublicPack'),
  ]).then(([app, data]) => ({
    default: function TrRepublicEra() {
      return <app.DeepDiveApp pack={countryPack(data.TR_REPUBLIC_PACK, 'turkey')} />
    },
  })),
)
const DeHreApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/germany/dehrePack'),
  ]).then(([app, data]) => ({
    default: function DeHreEra() {
      return <app.DeepDiveApp pack={countryPack(data.DE_HRE_PACK, 'germany')} />
    },
  })),
)
const DePrussiaApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/germany/deprussiaPack'),
  ]).then(([app, data]) => ({
    default: function DePrussiaEra() {
      return <app.DeepDiveApp pack={countryPack(data.DE_PRUSSIA_PACK, 'germany')} />
    },
  })),
)
const DeWeimarApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/germany/deweimarPack'),
  ]).then(([app, data]) => ({
    default: function DeWeimarEra() {
      return <app.DeepDiveApp pack={countryPack(data.DE_WEIMAR_PACK, 'germany')} />
    },
  })),
)
const DeModernApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/germany/demodernPack'),
  ]).then(([app, data]) => ({
    default: function DeModernEra() {
      return <app.DeepDiveApp pack={countryPack(data.DE_MODERN_PACK, 'germany')} />
    },
  })),
)
const UkMedievalApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/uk/ukmedievalPack'),
  ]).then(([app, data]) => ({
    default: function UkMedievalEra() {
      return <app.DeepDiveApp pack={countryPack(data.UK_MEDIEVAL_PACK, 'uk')} />
    },
  })),
)
const UkTudorApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/uk/uktudorPack'),
  ]).then(([app, data]) => ({
    default: function UkTudorEra() {
      return <app.DeepDiveApp pack={countryPack(data.UK_TUDOR_PACK, 'uk')} />
    },
  })),
)
const UkEmpireApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/uk/ukempirePack'),
  ]).then(([app, data]) => ({
    default: function UkEmpireEra() {
      return <app.DeepDiveApp pack={countryPack(data.UK_EMPIRE_PACK, 'uk')} />
    },
  })),
)
const UkModernApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/uk/ukmodernPack'),
  ]).then(([app, data]) => ({
    default: function UkModernEra() {
      return <app.DeepDiveApp pack={countryPack(data.UK_MODERN_PACK, 'uk')} />
    },
  })),
)
const FrMedievalApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/france/frmedievalPack'),
  ]).then(([app, data]) => ({
    default: function FrMedievalEra() {
      return <app.DeepDiveApp pack={countryPack(data.FR_MEDIEVAL_PACK, 'france')} />
    },
  })),
)
const FrBourbonApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/france/frbourbonPack'),
  ]).then(([app, data]) => ({
    default: function FrBourbonEra() {
      return <app.DeepDiveApp pack={countryPack(data.FR_BOURBON_PACK, 'france')} />
    },
  })),
)
const FrRevolutionApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/france/frrevolutionPack'),
  ]).then(([app, data]) => ({
    default: function FrRevolutionEra() {
      return <app.DeepDiveApp pack={countryPack(data.FR_REVOLUTION_PACK, 'france')} />
    },
  })),
)
const FrModernApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/france/frmodernPack'),
  ]).then(([app, data]) => ({
    default: function FrModernEra() {
      return <app.DeepDiveApp pack={countryPack(data.FR_MODERN_PACK, 'france')} />
    },
  })),
)
const ItRomeApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/italy/itromePack'),
  ]).then(([app, data]) => ({
    default: function ItRomeEra() {
      return <app.DeepDiveApp pack={countryPack(data.IT_ROME_PACK, 'italy')} />
    },
  })),
)
const ItRenaissanceApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/italy/itrenaissancePack'),
  ]).then(([app, data]) => ({
    default: function ItRenaissanceEra() {
      return <app.DeepDiveApp pack={countryPack(data.IT_RENAISSANCE_PACK, 'italy')} />
    },
  })),
)
const ItRisorgimentoApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/italy/itrisorgimentoPack'),
  ]).then(([app, data]) => ({
    default: function ItRisorgimentoEra() {
      return <app.DeepDiveApp pack={countryPack(data.IT_RISORGIMENTO_PACK, 'italy')} />
    },
  })),
)
const ItModernApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/italy/itmodernPack'),
  ]).then(([app, data]) => ({
    default: function ItModernEra() {
      return <app.DeepDiveApp pack={countryPack(data.IT_MODERN_PACK, 'italy')} />
    },
  })),
)
const EsReconquistaApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/spain/esreconquistaPack'),
  ]).then(([app, data]) => ({
    default: function EsReconquistaEra() {
      return <app.DeepDiveApp pack={countryPack(data.ES_RECONQUISTA_PACK, 'spain')} />
    },
  })),
)
const EsEmpireApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/spain/esempirePack'),
  ]).then(([app, data]) => ({
    default: function EsEmpireEra() {
      return <app.DeepDiveApp pack={countryPack(data.ES_EMPIRE_PACK, 'spain')} />
    },
  })),
)
const EsBourbonApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/spain/esbourbonPack'),
  ]).then(([app, data]) => ({
    default: function EsBourbonEra() {
      return <app.DeepDiveApp pack={countryPack(data.ES_BOURBON_PACK, 'spain')} />
    },
  })),
)
const EsModernApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/spain/esmodernPack'),
  ]).then(([app, data]) => ({
    default: function EsModernEra() {
      return <app.DeepDiveApp pack={countryPack(data.ES_MODERN_PACK, 'spain')} />
    },
  })),
)
const RuRusApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/russia/rurusPack'),
  ]).then(([app, data]) => ({
    default: function RuRusEra() {
      return <app.DeepDiveApp pack={countryPack(data.RU_RUS_PACK, 'russia')} />
    },
  })),
)
const RuEmpireApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/russia/ruempirePack'),
  ]).then(([app, data]) => ({
    default: function RuEmpireEra() {
      return <app.DeepDiveApp pack={countryPack(data.RU_EMPIRE_PACK, 'russia')} />
    },
  })),
)
const RuSovietApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/russia/rusovietPack'),
  ]).then(([app, data]) => ({
    default: function RuSovietEra() {
      return <app.DeepDiveApp pack={countryPack(data.RU_SOVIET_PACK, 'russia')} />
    },
  })),
)
const RuModernApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/russia/rumodernPack'),
  ]).then(([app, data]) => ({
    default: function RuModernEra() {
      return <app.DeepDiveApp pack={countryPack(data.RU_MODERN_PACK, 'russia')} />
    },
  })),
)
const PlPiastApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/poland/plpiastPack'),
  ]).then(([app, data]) => ({
    default: function PlPiastEra() {
      return <app.DeepDiveApp pack={countryPack(data.PL_PIAST_PACK, 'poland')} />
    },
  })),
)
const PlCommonwealthApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/poland/plcommonwealthPack'),
  ]).then(([app, data]) => ({
    default: function PlCommonwealthEra() {
      return <app.DeepDiveApp pack={countryPack(data.PL_COMMONWEALTH_PACK, 'poland')} />
    },
  })),
)
const PlInterwarApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/poland/plinterwarPack'),
  ]).then(([app, data]) => ({
    default: function PlInterwarEra() {
      return <app.DeepDiveApp pack={countryPack(data.PL_INTERWAR_PACK, 'poland')} />
    },
  })),
)
const PlModernApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/poland/plmodernPack'),
  ]).then(([app, data]) => ({
    default: function PlModernEra() {
      return <app.DeepDiveApp pack={countryPack(data.PL_MODERN_PACK, 'poland')} />
    },
  })),
)
const UaKyivanApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/ukraine/uakyivanPack'),
  ]).then(([app, data]) => ({
    default: function UaKyivanEra() {
      return <app.DeepDiveApp pack={countryPack(data.UA_KYIVAN_PACK, 'ukraine')} />
    },
  })),
)
const UaCossackApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/ukraine/uacossackPack'),
  ]).then(([app, data]) => ({
    default: function UaCossackEra() {
      return <app.DeepDiveApp pack={countryPack(data.UA_COSSACK_PACK, 'ukraine')} />
    },
  })),
)
const UaSovietApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/ukraine/uasovietPack'),
  ]).then(([app, data]) => ({
    default: function UaSovietEra() {
      return <app.DeepDiveApp pack={countryPack(data.UA_SOVIET_PACK, 'ukraine')} />
    },
  })),
)
const UaModernApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/ukraine/uamodernPack'),
  ]).then(([app, data]) => ({
    default: function UaModernEra() {
      return <app.DeepDiveApp pack={countryPack(data.UA_MODERN_PACK, 'ukraine')} />
    },
  })),
)
const RoDaciaApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/romania/rodaciaPack'),
  ]).then(([app, data]) => ({
    default: function RoDaciaEra() {
      return <app.DeepDiveApp pack={countryPack(data.RO_DACIA_PACK, 'romania')} />
    },
  })),
)
const RoPrincipalitiesApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/romania/roprincipalitiesPack'),
  ]).then(([app, data]) => ({
    default: function RoPrincipalitiesEra() {
      return <app.DeepDiveApp pack={countryPack(data.RO_PRINCIPALITIES_PACK, 'romania')} />
    },
  })),
)
const RoKingdomApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/romania/rokingdomPack'),
  ]).then(([app, data]) => ({
    default: function RoKingdomEra() {
      return <app.DeepDiveApp pack={countryPack(data.RO_KINGDOM_PACK, 'romania')} />
    },
  })),
)
const RoModernApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/romania/romodernPack'),
  ]).then(([app, data]) => ({
    default: function RoModernEra() {
      return <app.DeepDiveApp pack={countryPack(data.RO_MODERN_PACK, 'romania')} />
    },
  })),
)
const NlRevoltApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/netherlands/nlrevoltPack'),
  ]).then(([app, data]) => ({
    default: function NlRevoltEra() {
      return <app.DeepDiveApp pack={countryPack(data.NL_REVOLT_PACK, 'netherlands')} />
    },
  })),
)
const NlGoldenApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/netherlands/nlgoldenPack'),
  ]).then(([app, data]) => ({
    default: function NlGoldenEra() {
      return <app.DeepDiveApp pack={countryPack(data.NL_GOLDEN_PACK, 'netherlands')} />
    },
  })),
)
const NlKingdomApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/netherlands/nlkingdomPack'),
  ]).then(([app, data]) => ({
    default: function NlKingdomEra() {
      return <app.DeepDiveApp pack={countryPack(data.NL_KINGDOM_PACK, 'netherlands')} />
    },
  })),
)
const NlModernApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/netherlands/nlmodernPack'),
  ]).then(([app, data]) => ({
    default: function NlModernEra() {
      return <app.DeepDiveApp pack={countryPack(data.NL_MODERN_PACK, 'netherlands')} />
    },
  })),
)
const BeFlandersApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/belgium/beflandersPack'),
  ]).then(([app, data]) => ({
    default: function BeFlandersEra() {
      return <app.DeepDiveApp pack={countryPack(data.BE_FLANDERS_PACK, 'belgium')} />
    },
  })),
)
const BeRevolutionApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/belgium/berevolutionPack'),
  ]).then(([app, data]) => ({
    default: function BeRevolutionEra() {
      return <app.DeepDiveApp pack={countryPack(data.BE_REVOLUTION_PACK, 'belgium')} />
    },
  })),
)
const BeWorldwarsApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/belgium/beworldwarsPack'),
  ]).then(([app, data]) => ({
    default: function BeWorldwarsEra() {
      return <app.DeepDiveApp pack={countryPack(data.BE_WORLDWARS_PACK, 'belgium')} />
    },
  })),
)
const BeModernApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/belgium/bemodernPack'),
  ]).then(([app, data]) => ({
    default: function BeModernEra() {
      return <app.DeepDiveApp pack={countryPack(data.BE_MODERN_PACK, 'belgium')} />
    },
  })),
)
const UsColonialApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/usa/uscolonialPack'),
  ]).then(([app, data]) => ({
    default: function UsColonialEra() {
      return <app.DeepDiveApp pack={countryPack(data.US_COLONIAL_PACK, 'usa')} />
    },
  })),
)
const UsCivilwarApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/usa/uscivilwarPack'),
  ]).then(([app, data]) => ({
    default: function UsCivilwarEra() {
      return <app.DeepDiveApp pack={countryPack(data.US_CIVILWAR_PACK, 'usa')} />
    },
  })),
)
const UsWorldwarsApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/usa/usworldwarsPack'),
  ]).then(([app, data]) => ({
    default: function UsWorldwarsEra() {
      return <app.DeepDiveApp pack={countryPack(data.US_WORLDWARS_PACK, 'usa')} />
    },
  })),
)
const UsModernApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/usa/usmodernPack'),
  ]).then(([app, data]) => ({
    default: function UsModernEra() {
      return <app.DeepDiveApp pack={countryPack(data.US_MODERN_PACK, 'usa')} />
    },
  })),
)
const CaColonialApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/canada/cacolonialPack'),
  ]).then(([app, data]) => ({
    default: function CaColonialEra() {
      return <app.DeepDiveApp pack={countryPack(data.CA_COLONIAL_PACK, 'canada')} />
    },
  })),
)
const CaConfedApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/canada/caconfedPack'),
  ]).then(([app, data]) => ({
    default: function CaConfedEra() {
      return <app.DeepDiveApp pack={countryPack(data.CA_CONFED_PACK, 'canada')} />
    },
  })),
)
const CaWorldwarsApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/canada/caworldwarsPack'),
  ]).then(([app, data]) => ({
    default: function CaWorldwarsEra() {
      return <app.DeepDiveApp pack={countryPack(data.CA_WORLDWARS_PACK, 'canada')} />
    },
  })),
)
const CaModernApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/canada/camodernPack'),
  ]).then(([app, data]) => ({
    default: function CaModernEra() {
      return <app.DeepDiveApp pack={countryPack(data.CA_MODERN_PACK, 'canada')} />
    },
  })),
)
const MxMesoamericaApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/mexico/mxmesoamericaPack'),
  ]).then(([app, data]) => ({
    default: function MxMesoamericaEra() {
      return <app.DeepDiveApp pack={countryPack(data.MX_MESOAMERICA_PACK, 'mexico')} />
    },
  })),
)
const MxNewspainApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/mexico/mxnewspainPack'),
  ]).then(([app, data]) => ({
    default: function MxNewspainEra() {
      return <app.DeepDiveApp pack={countryPack(data.MX_NEWSPAIN_PACK, 'mexico')} />
    },
  })),
)
const MxRevolutionApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/mexico/mxrevolutionPack'),
  ]).then(([app, data]) => ({
    default: function MxRevolutionEra() {
      return <app.DeepDiveApp pack={countryPack(data.MX_REVOLUTION_PACK, 'mexico')} />
    },
  })),
)
const MxModernApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/mexico/mxmodernPack'),
  ]).then(([app, data]) => ({
    default: function MxModernEra() {
      return <app.DeepDiveApp pack={countryPack(data.MX_MODERN_PACK, 'mexico')} />
    },
  })),
)
const BrColonialApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/brazil/brcolonialPack'),
  ]).then(([app, data]) => ({
    default: function BrColonialEra() {
      return <app.DeepDiveApp pack={countryPack(data.BR_COLONIAL_PACK, 'brazil')} />
    },
  })),
)
const BrEmpireApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/brazil/brempirePack'),
  ]).then(([app, data]) => ({
    default: function BrEmpireEra() {
      return <app.DeepDiveApp pack={countryPack(data.BR_EMPIRE_PACK, 'brazil')} />
    },
  })),
)
const BrRepublicApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/brazil/brrepublicPack'),
  ]).then(([app, data]) => ({
    default: function BrRepublicEra() {
      return <app.DeepDiveApp pack={countryPack(data.BR_REPUBLIC_PACK, 'brazil')} />
    },
  })),
)
const BrModernApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/brazil/brmodernPack'),
  ]).then(([app, data]) => ({
    default: function BrModernEra() {
      return <app.DeepDiveApp pack={countryPack(data.BR_MODERN_PACK, 'brazil')} />
    },
  })),
)
const CoColonialApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/colombia/cocolonialPack'),
  ]).then(([app, data]) => ({
    default: function CoColonialEra() {
      return <app.DeepDiveApp pack={countryPack(data.CO_COLONIAL_PACK, 'colombia')} />
    },
  })),
)
const CoGrancolombiaApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/colombia/cograncolombiaPack'),
  ]).then(([app, data]) => ({
    default: function CoGrancolombiaEra() {
      return <app.DeepDiveApp pack={countryPack(data.CO_GRANCOLOMBIA_PACK, 'colombia')} />
    },
  })),
)
const CoRepublicApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/colombia/corepublicPack'),
  ]).then(([app, data]) => ({
    default: function CoRepublicEra() {
      return <app.DeepDiveApp pack={countryPack(data.CO_REPUBLIC_PACK, 'colombia')} />
    },
  })),
)
const CoModernApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/colombia/comodernPack'),
  ]).then(([app, data]) => ({
    default: function CoModernEra() {
      return <app.DeepDiveApp pack={countryPack(data.CO_MODERN_PACK, 'colombia')} />
    },
  })),
)
const ArIndependenceApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/argentina/arindependencePack'),
  ]).then(([app, data]) => ({
    default: function ArIndependenceEra() {
      return <app.DeepDiveApp pack={countryPack(data.AR_INDEPENDENCE_PACK, 'argentina')} />
    },
  })),
)
const ArBuildingApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/argentina/arbuildingPack'),
  ]).then(([app, data]) => ({
    default: function ArBuildingEra() {
      return <app.DeepDiveApp pack={countryPack(data.AR_BUILDING_PACK, 'argentina')} />
    },
  })),
)
const ArPeronApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/argentina/arperonPack'),
  ]).then(([app, data]) => ({
    default: function ArPeronEra() {
      return <app.DeepDiveApp pack={countryPack(data.AR_PERON_PACK, 'argentina')} />
    },
  })),
)
const ArModernApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/argentina/armodernPack'),
  ]).then(([app, data]) => ({
    default: function ArModernEra() {
      return <app.DeepDiveApp pack={countryPack(data.AR_MODERN_PACK, 'argentina')} />
    },
  })),
)
const PeIncaApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/peru/peincaPack'),
  ]).then(([app, data]) => ({
    default: function PeIncaEra() {
      return <app.DeepDiveApp pack={countryPack(data.PE_INCA_PACK, 'peru')} />
    },
  })),
)
const PeViceroyaltyApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/peru/peviceroyaltyPack'),
  ]).then(([app, data]) => ({
    default: function PeViceroyaltyEra() {
      return <app.DeepDiveApp pack={countryPack(data.PE_VICEROYALTY_PACK, 'peru')} />
    },
  })),
)
const PeRepublicApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/peru/perepublicPack'),
  ]).then(([app, data]) => ({
    default: function PeRepublicEra() {
      return <app.DeepDiveApp pack={countryPack(data.PE_REPUBLIC_PACK, 'peru')} />
    },
  })),
)
const PeModernApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/peru/pemodernPack'),
  ]).then(([app, data]) => ({
    default: function PeModernEra() {
      return <app.DeepDiveApp pack={countryPack(data.PE_MODERN_PACK, 'peru')} />
    },
  })),
)
const VeColonialApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/venezuela/vecolonialPack'),
  ]).then(([app, data]) => ({
    default: function VeColonialEra() {
      return <app.DeepDiveApp pack={countryPack(data.VE_COLONIAL_PACK, 'venezuela')} />
    },
  })),
)
const VeBolivarApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/venezuela/vebolivarPack'),
  ]).then(([app, data]) => ({
    default: function VeBolivarEra() {
      return <app.DeepDiveApp pack={countryPack(data.VE_BOLIVAR_PACK, 'venezuela')} />
    },
  })),
)
const VeOilApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/venezuela/veoilPack'),
  ]).then(([app, data]) => ({
    default: function VeOilEra() {
      return <app.DeepDiveApp pack={countryPack(data.VE_OIL_PACK, 'venezuela')} />
    },
  })),
)
const VeModernApp = lazyPack(() =>
  Promise.all([
    import('./japanEras/DeepDiveApp'),
    import('./countries/venezuela/vemodernPack'),
  ]).then(([app, data]) => ({
    default: function VeModernEra() {
      return <app.DeepDiveApp pack={countryPack(data.VE_MODERN_PACK, 'venezuela')} />
    },
  })),
)

function TopicRoot() {
  const { topic, chinaEra, japanEra, activeEra } = useTopic()

  let screen = null
  if (topic === 'china') {
    switch (chinaEra) {
      case 'xia':
        screen = (
          <ZhouApp
            key="xia"
            yearMin={-2070}
            yearMax={-1601}
            initialYear={-1900}
            title="夏"
            footer="中國 · 夏（文獻記載，約前2070–前1600，年份有爭議）· 據《史記·夏本紀》《竹書紀年》· 沒有甲骨金文直接證明 · 只標伊洛核心，不塗全國"
          />
        )
        break
      case 'shang':
        screen = (
          <ZhouApp
            key="shang"
            yearMin={-1600}
            yearMax={-1047}
            initialYear={-1250}
            title="商"
            footer="中國 · 商（約前1600–前1046）· 殷墟甲骨可證晚期王世系 · 色塊只圈安陽殷墟 · 不把河北塗成王畿 · 商初年份與殷墟年代並不完全重合"
          />
        )
        break
      case 'xizhou':
        screen = (
          <ZhouApp
            key="xizhou"
            yearMin={-1046}
            yearMax={-771}
            initialYear={-1046}
            title="西周"
            footer="中國 · 西周（前1046–前771）· 據西周金文與《史記·周本紀》· 豐鎬在關中，成周在洛邑 · 不把江東嶺南塗成周"
          />
        )
        break
      case 'chunqiu':
        screen = (
          <ZhouApp
            key="chunqiu"
            yearMin={-770}
            yearMax={-476}
            initialYear={-632}
            title="春秋"
            footer="中國 · 春秋（前770–前476）· 據《左傳》《史記》· 宋、魯、衛、蔡、鄭、曹、陳、許不另畫州界 · 韓、趙、魏尚未分晉 · 不用《東周列國志》"
          />
        )
        break
      case 'zhanguo':
        screen = (
          <ZhouApp
            key="zhanguo"
            yearMin={-475}
            yearMax={-221}
            initialYear={-260}
            title="戰國"
            footer="中國 · 戰國（前475–前221）· 據《史記》《資治通鑑》· 韓、趙、魏自三家分晉（前453）才分色，此前仍標晉 · 戰國尾可按月逐段"
          />
        )
        break
      case 'qin':
        screen = (
          <QinHanApp
            key="qin"
            yearMin={-221}
            yearMax={-207}
            initialYear={-221}
            title="秦"
            footer="中國 · 秦（前221–前207）· 據《史記·秦始皇本紀》《資治通鑑》· 嶺南在前214年前後才畫入 · 不用《三國演義》· 不是三國州界"
          />
        )
        break
      case 'han':
        screen = (
          <QinHanApp
            key="han"
            yearMin={-206}
            yearMax={183}
            initialYear={-206}
            title="漢"
            footer="中國 · 漢（前206–183，含楚漢、新、東漢）· 據《史記》《漢書》《後漢書》《資治通鑑》· 楚漢爭雄在開頭 · 184年黃巾見「三國」· 不用《三國演義》"
          />
        )
        break
      case 'sanguo':
        screen = <SanguozhiApp />
        break
      case 'jin':
        screen = <JinApp />
        break
      case 'nanbei':
        screen = <NanbeiApp />
        break
      case 'sui':
        screen = <SuiApp />
        break
      case 'tang':
        screen = <TangApp />
        break
      case 'wudai':
        screen = <WudaiApp />
        break
      case 'liaosong':
        screen = <LiaoSongApp />
        break
      case 'yuanmingqing':
        screen = <YuanMingQingApp />
        break
      case 'minguo':
        screen = <MinguoApp />
        break
      case 'civilwar':
        screen = <CivilWarApp />
        break
      case 'prc':
        screen = <PrcApp />
        break
      default: {
        const _exhaustive: never = chinaEra
        screen = _exhaustive
      }
    }
  } else if (topic === 'japan') {
    switch (japanEra) {
      case 'kofun':
        screen = <KofunApp />
        break
      case 'asuka':
        screen = <AsukaApp />
        break
      case 'nara':
        screen = <NaraApp />
        break
      case 'heian':
        screen = <HeianApp />
        break
      case 'kamakura':
        screen = <KamakuraApp />
        break
      case 'muromachi':
        screen = <MuromachiApp />
        break
      case 'sengoku':
        screen = <SengokuApp />
        break
      case 'azuchi':
        screen = <AzuchiApp />
        break
      case 'edo':
        screen = <EdoJapanApp />
        break
      case 'bakumatsu':
        screen = <BakumatsuApp />
        break
      case 'modern':
        screen = <ModernJapanApp />
        break
      default: {
        const _exhaustive: never = japanEra
        screen = _exhaustive
      }
    }
  } else {
    // 韓國、泰國、越南、馬來西亞：activeEra 即本國目前時代，
    // 槽位一律經 setEraForTopic 驗過，此處轉回本國槽位型別。
    switch (topic) {
      case 'korea': {
        const era = activeEra as KoreaEraSlot
        switch (era) {
          case 'koancient':
            screen = <KoAncientApp />
            break
          case 'kogoryeo':
            screen = <KoGoryeoApp />
            break
          case 'kojoseon':
            screen = <KoJoseonApp />
            break
          case 'komodern':
            screen = <KoModernApp />
            break
          default: {
            const _exhaustive: never = era
            screen = _exhaustive
          }
        }
        break
      }
      case 'thailand': {
        const era = activeEra as ThailandEraSlot
        switch (era) {
          case 'thsukhothai':
            screen = <ThSukhothaiApp />
            break
          case 'thayutthaya':
            screen = <ThAyutthayaApp />
            break
          case 'thchakri':
            screen = <ThChakriApp />
            break
          case 'thmodern':
            screen = <ThModernApp />
            break
          default: {
            const _exhaustive: never = era
            screen = _exhaustive
          }
        }
        break
      }
      case 'vietnam': {
        const era = activeEra as VietnamEraSlot
        switch (era) {
          case 'vnnorth':
            screen = <VnNorthApp />
            break
          case 'vndynasty':
            screen = <VnDynastyApp />
            break
          case 'vnnguyen':
            screen = <VnNguyenApp />
            break
          case 'vnmodern':
            screen = <VnModernApp />
            break
          default: {
            const _exhaustive: never = era
            screen = _exhaustive
          }
        }
        break
      }
      case 'malaysia': {
        const era = activeEra as MalaysiaEraSlot
        switch (era) {
          case 'mymalacca':
            screen = <MyMalaccaApp />
            break
          case 'mycolonial':
            screen = <MyColonialApp />
            break
          case 'mymerdeka':
            screen = <MyMerdekaApp />
            break
          case 'mymodern':
            screen = <MyModernApp />
            break
          default: {
            const _exhaustive: never = era
            screen = _exhaustive
          }
        }
        break
      }
      case 'philippines': {
        const era = activeEra as PhilippinesEraSlot
        switch (era) {
          case 'phspanish':
            screen = <PhSpanishApp />
            break
          case 'phrevolution':
            screen = <PhRevolutionApp />
            break
          case 'phwar':
            screen = <PhWarApp />
            break
          case 'phmodern':
            screen = <PhModernApp />
            break
          default: {
            const _exhaustive: never = era
            screen = _exhaustive
          }
        }
        break
      }
      case 'indonesia': {
        const era = activeEra as IndonesiaEraSlot
        switch (era) {
          case 'idkingdoms':
            screen = <IdKingdomsApp />
            break
          case 'iddutch':
            screen = <IdDutchApp />
            break
          case 'idindependence':
            screen = <IdIndependenceApp />
            break
          case 'idmodern':
            screen = <IdModernApp />
            break
          default: {
            const _exhaustive: never = era
            screen = _exhaustive
          }
        }
        break
      }
      case 'india': {
        const era = activeEra as IndiaEraSlot
        switch (era) {
          case 'inancient':
            screen = <InAncientApp />
            break
          case 'inmughal':
            screen = <InMughalApp />
            break
          case 'inbritish':
            screen = <InBritishApp />
            break
          case 'inmodern':
            screen = <InModernApp />
            break
          default: {
            const _exhaustive: never = era
            screen = _exhaustive
          }
        }
        break
      }
      case 'myanmar': {
        const era = activeEra as MyanmarEraSlot
        switch (era) {
          case 'mmpagan':
            screen = <MmPaganApp />
            break
          case 'mmtoungoo':
            screen = <MmToungooApp />
            break
          case 'mmkonbaung':
            screen = <MmKonbaungApp />
            break
          case 'mmmodern':
            screen = <MmModernApp />
            break
          default: {
            const _exhaustive: never = era
            screen = _exhaustive
          }
        }
        break
      }
      case 'cambodia': {
        const era = activeEra as CambodiaEraSlot
        switch (era) {
          case 'khfunan':
            screen = <KhFunanApp />
            break
          case 'khangkor':
            screen = <KhAngkorApp />
            break
          case 'khpostangkor':
            screen = <KhPostAngkorApp />
            break
          case 'khmodern':
            screen = <KhModernApp />
            break
          default: {
            const _exhaustive: never = era
            screen = _exhaustive
          }
        }
        break
      }
      case 'singapore': {
        const era = activeEra as SingaporeEraSlot
        switch (era) {
          case 'sgtemasek':
            screen = <SgTemasekApp />
            break
          case 'sgstraits':
            screen = <SgStraitsApp />
            break
          case 'sgwwii':
            screen = <SgWw2App />
            break
          case 'sgrepublic':
            screen = <SgRepublicApp />
            break
          default: {
            const _exhaustive: never = era
            screen = _exhaustive
          }
        }
        break
      }
      case 'mongolia': {
        const era = activeEra as MongoliaEraSlot
        switch (era) {
          case 'mnsteppe':
            screen = <MnSteppeApp />
            break
          case 'mnempire':
            screen = <MnEmpireApp />
            break
          case 'mnnorthern':
            screen = <MnNorthernApp />
            break
          case 'mnmodern':
            screen = <MnModernApp />
            break
          default: {
            const _exhaustive: never = era
            screen = _exhaustive
          }
        }
        break
      }
      case 'egypt': {
        const era = activeEra as EgyptEraSlot
        switch (era) {
          case 'egpharaonic':
            screen = <EgPharaonicApp />
            break
          case 'egptolemaic':
            screen = <EgPtolemaicApp />
            break
          case 'egislamic':
            screen = <EgIslamicApp />
            break
          case 'egmodern':
            screen = <EgModernApp />
            break
          default: {
            const _exhaustive: never = era
            screen = _exhaustive
          }
        }
        break
      }
      case 'iran': {
        const era = activeEra as IranEraSlot
        switch (era) {
          case 'irpersia':
            screen = <IrPersiaApp />
            break
          case 'irislamic':
            screen = <IrIslamicApp />
            break
          case 'irsafavid':
            screen = <IrSafavidApp />
            break
          case 'irmodern':
            screen = <IrModernApp />
            break
          default: {
            const _exhaustive: never = era
            screen = _exhaustive
          }
        }
        break
      }
      case 'iraq': {
        const era = activeEra as IraqEraSlot
        switch (era) {
          case 'iqmesopotamia':
            screen = <IqMesopotamiaApp />
            break
          case 'iqabbasid':
            screen = <IqAbbasidApp />
            break
          case 'iqottoman':
            screen = <IqOttomanApp />
            break
          case 'iqmodern':
            screen = <IqModernApp />
            break
          default: {
            const _exhaustive: never = era
            screen = _exhaustive
          }
        }
        break
      }
      case 'turkey': {
        const era = activeEra as TurkeyEraSlot
        switch (era) {
          case 'trancient':
            screen = <TrAncientApp />
            break
          case 'trseljuk':
            screen = <TrSeljukApp />
            break
          case 'trottoman':
            screen = <TrOttomanApp />
            break
          case 'trrepublic':
            screen = <TrRepublicApp />
            break
          default: {
            const _exhaustive: never = era
            screen = _exhaustive
          }
        }
        break
      }
      case 'germany': {
        const era = activeEra as GermanyEraSlot
        switch (era) {
          case 'dehre':
            screen = <DeHreApp />
            break
          case 'deprussia':
            screen = <DePrussiaApp />
            break
          case 'deweimar':
            screen = <DeWeimarApp />
            break
          case 'demodern':
            screen = <DeModernApp />
            break
          default: {
            const _exhaustive: never = era
            screen = _exhaustive
          }
        }
        break
      }
      case 'uk': {
        const era = activeEra as UkEraSlot
        switch (era) {
          case 'ukmedieval':
            screen = <UkMedievalApp />
            break
          case 'uktudor':
            screen = <UkTudorApp />
            break
          case 'ukempire':
            screen = <UkEmpireApp />
            break
          case 'ukmodern':
            screen = <UkModernApp />
            break
          default: {
            const _exhaustive: never = era
            screen = _exhaustive
          }
        }
        break
      }
      case 'france': {
        const era = activeEra as FranceEraSlot
        switch (era) {
          case 'frmedieval':
            screen = <FrMedievalApp />
            break
          case 'frbourbon':
            screen = <FrBourbonApp />
            break
          case 'frrevolution':
            screen = <FrRevolutionApp />
            break
          case 'frmodern':
            screen = <FrModernApp />
            break
          default: {
            const _exhaustive: never = era
            screen = _exhaustive
          }
        }
        break
      }
      case 'italy': {
        const era = activeEra as ItalyEraSlot
        switch (era) {
          case 'itrome':
            screen = <ItRomeApp />
            break
          case 'itrenaissance':
            screen = <ItRenaissanceApp />
            break
          case 'itrisorgimento':
            screen = <ItRisorgimentoApp />
            break
          case 'itmodern':
            screen = <ItModernApp />
            break
          default: {
            const _exhaustive: never = era
            screen = _exhaustive
          }
        }
        break
      }
      case 'spain': {
        const era = activeEra as SpainEraSlot
        switch (era) {
          case 'esreconquista':
            screen = <EsReconquistaApp />
            break
          case 'esempire':
            screen = <EsEmpireApp />
            break
          case 'esbourbon':
            screen = <EsBourbonApp />
            break
          case 'esmodern':
            screen = <EsModernApp />
            break
          default: {
            const _exhaustive: never = era
            screen = _exhaustive
          }
        }
        break
      }
      case 'russia': {
        const era = activeEra as RussiaEraSlot
        switch (era) {
          case 'rurus':
            screen = <RuRusApp />
            break
          case 'ruempire':
            screen = <RuEmpireApp />
            break
          case 'rusoviet':
            screen = <RuSovietApp />
            break
          case 'rumodern':
            screen = <RuModernApp />
            break
          default: {
            const _exhaustive: never = era
            screen = _exhaustive
          }
        }
        break
      }
      case 'poland': {
        const era = activeEra as PolandEraSlot
        switch (era) {
          case 'plpiast':
            screen = <PlPiastApp />
            break
          case 'plcommonwealth':
            screen = <PlCommonwealthApp />
            break
          case 'plinterwar':
            screen = <PlInterwarApp />
            break
          case 'plmodern':
            screen = <PlModernApp />
            break
          default: {
            const _exhaustive: never = era
            screen = _exhaustive
          }
        }
        break
      }
      case 'ukraine': {
        const era = activeEra as UkraineEraSlot
        switch (era) {
          case 'uakyivan':
            screen = <UaKyivanApp />
            break
          case 'uacossack':
            screen = <UaCossackApp />
            break
          case 'uasoviet':
            screen = <UaSovietApp />
            break
          case 'uamodern':
            screen = <UaModernApp />
            break
          default: {
            const _exhaustive: never = era
            screen = _exhaustive
          }
        }
        break
      }
      case 'romania': {
        const era = activeEra as RomaniaEraSlot
        switch (era) {
          case 'rodacia':
            screen = <RoDaciaApp />
            break
          case 'roprincipalities':
            screen = <RoPrincipalitiesApp />
            break
          case 'rokingdom':
            screen = <RoKingdomApp />
            break
          case 'romodern':
            screen = <RoModernApp />
            break
          default: {
            const _exhaustive: never = era
            screen = _exhaustive
          }
        }
        break
      }
      case 'netherlands': {
        const era = activeEra as NetherlandsEraSlot
        switch (era) {
          case 'nlrevolt':
            screen = <NlRevoltApp />
            break
          case 'nlgolden':
            screen = <NlGoldenApp />
            break
          case 'nlkingdom':
            screen = <NlKingdomApp />
            break
          case 'nlmodern':
            screen = <NlModernApp />
            break
          default: {
            const _exhaustive: never = era
            screen = _exhaustive
          }
        }
        break
      }
      case 'belgium': {
        const era = activeEra as BelgiumEraSlot
        switch (era) {
          case 'beflanders':
            screen = <BeFlandersApp />
            break
          case 'berevolution':
            screen = <BeRevolutionApp />
            break
          case 'beworldwars':
            screen = <BeWorldwarsApp />
            break
          case 'bemodern':
            screen = <BeModernApp />
            break
          default: {
            const _exhaustive: never = era
            screen = _exhaustive
          }
        }
        break
      }
      case 'usa': {
        const era = activeEra as UsaEraSlot
        switch (era) {
          case 'uscolonial':
            screen = <UsColonialApp />
            break
          case 'uscivilwar':
            screen = <UsCivilwarApp />
            break
          case 'usworldwars':
            screen = <UsWorldwarsApp />
            break
          case 'usmodern':
            screen = <UsModernApp />
            break
          default: {
            const _exhaustive: never = era
            screen = _exhaustive
          }
        }
        break
      }
      case 'canada': {
        const era = activeEra as CanadaEraSlot
        switch (era) {
          case 'cacolonial':
            screen = <CaColonialApp />
            break
          case 'caconfed':
            screen = <CaConfedApp />
            break
          case 'caworldwars':
            screen = <CaWorldwarsApp />
            break
          case 'camodern':
            screen = <CaModernApp />
            break
          default: {
            const _exhaustive: never = era
            screen = _exhaustive
          }
        }
        break
      }
      case 'mexico': {
        const era = activeEra as MexicoEraSlot
        switch (era) {
          case 'mxmesoamerica':
            screen = <MxMesoamericaApp />
            break
          case 'mxnewspain':
            screen = <MxNewspainApp />
            break
          case 'mxrevolution':
            screen = <MxRevolutionApp />
            break
          case 'mxmodern':
            screen = <MxModernApp />
            break
          default: {
            const _exhaustive: never = era
            screen = _exhaustive
          }
        }
        break
      }
      case 'brazil': {
        const era = activeEra as BrazilEraSlot
        switch (era) {
          case 'brcolonial':
            screen = <BrColonialApp />
            break
          case 'brempire':
            screen = <BrEmpireApp />
            break
          case 'brrepublic':
            screen = <BrRepublicApp />
            break
          case 'brmodern':
            screen = <BrModernApp />
            break
          default: {
            const _exhaustive: never = era
            screen = _exhaustive
          }
        }
        break
      }
      case 'colombia': {
        const era = activeEra as ColombiaEraSlot
        switch (era) {
          case 'cocolonial':
            screen = <CoColonialApp />
            break
          case 'cograncolombia':
            screen = <CoGrancolombiaApp />
            break
          case 'corepublic':
            screen = <CoRepublicApp />
            break
          case 'comodern':
            screen = <CoModernApp />
            break
          default: {
            const _exhaustive: never = era
            screen = _exhaustive
          }
        }
        break
      }
      case 'argentina': {
        const era = activeEra as ArgentinaEraSlot
        switch (era) {
          case 'arindependence':
            screen = <ArIndependenceApp />
            break
          case 'arbuilding':
            screen = <ArBuildingApp />
            break
          case 'arperon':
            screen = <ArPeronApp />
            break
          case 'armodern':
            screen = <ArModernApp />
            break
          default: {
            const _exhaustive: never = era
            screen = _exhaustive
          }
        }
        break
      }
      case 'peru': {
        const era = activeEra as PeruEraSlot
        switch (era) {
          case 'peinca':
            screen = <PeIncaApp />
            break
          case 'peviceroyalty':
            screen = <PeViceroyaltyApp />
            break
          case 'perepublic':
            screen = <PeRepublicApp />
            break
          case 'pemodern':
            screen = <PeModernApp />
            break
          default: {
            const _exhaustive: never = era
            screen = _exhaustive
          }
        }
        break
      }
      case 'venezuela': {
        const era = activeEra as VenezuelaEraSlot
        switch (era) {
          case 'vecolonial':
            screen = <VeColonialApp />
            break
          case 'vebolivar':
            screen = <VeBolivarApp />
            break
          case 'veoil':
            screen = <VeOilApp />
            break
          case 'vemodern':
            screen = <VeModernApp />
            break
          default: {
            const _exhaustive: never = era
            screen = _exhaustive
          }
        }
        break
      }
      default: {
        const _exhaustive: never = topic
        screen = _exhaustive
      }
    }
  }

  return <Suspense fallback={<p className="era-loading">載入中…</p>}>{screen}</Suspense>
}

/**
 * 年份 ↔ URL 橋。
 * 讀：`?y=` 送入現在邊個時代的滑桿（滑桿於 lazy chunk 入面，所以要 retry 一段短時間）。
 * 寫：使用者拖滑桿就將年份寫回入 URL，refresh 先可以還原。
 * 標題：跟國家／時代改 document.title 同 OG 標籤，方便分享卡同 SEO。
 */
function UrlBridge() {
  const { topic, activeEra, urlYear } = useTopic()
  const eraId = activeEra
  const eraKey = `${topic}:${eraId}`

  useEffect(() => {
    // 滑桿（range input）：只帶年份，月份保留現況（逐月時代由 context 廣播月份）
    const onInput = (ev: Event) => {
      const el = ev.target as HTMLElement | null
      if (!el || typeof el.closest !== 'function' || !el.closest('.year-scrubber')) return
      const input = el as HTMLInputElement
      if (input.type !== 'range') return
      writeTimelineToUrl({
        year: Number(input.value),
        month: readTimelineFromUrl().month,
      })
    }
    document.addEventListener('input', onInput, true)
    // 各時代 context 的年份／月份變更 → 統一寫回 URL
    const unsubscribe = onTimelineChange((state) => writeTimelineToUrl(state))
    return () => {
      document.removeEventListener('input', onInput, true)
      unsubscribe()
    }
  }, [])

  useEffect(() => {
    if (urlYear === null) return
    let tries = 0
    const timer = window.setInterval(() => {
      tries += 1
      const input = document.querySelector<HTMLInputElement>('.year-scrubber input[type=range]')
      if (!input) {
        if (tries > 20) window.clearInterval(timer)
        return
      }
      const lo = Number(input.min)
      const hi = Number(input.max)
      if (Number.isFinite(lo) && Number.isFinite(hi) && (urlYear < lo || urlYear > hi)) {
        window.clearInterval(timer) // URL 的年份於這個時代範圍之外，不要亂設
        return
      }
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set
      if (!setter || input.value === String(urlYear)) {
        window.clearInterval(timer)
        return
      }
      setter.call(input, String(urlYear))
      input.dispatchEvent(new Event('input', { bubbles: true }))
      window.clearInterval(timer)
    }, 150)
    return () => window.clearInterval(timer)
  }, [eraKey, urlYear])

  useEffect(() => {
    const slot = eraSlotsForTopic(topic).find((s) => s.id === eraId)
    const country = countryLabelForTopic(topic)
    // 十三國共用一個書名：規模已超出中日，站名統一做「歷史回顧」。
    const brand = '歷史回顧'
    const title = slot ? `${country}·${slot.label}（${slot.range}）｜${brand}` : brand
    document.title = title
    const setMeta = (selector: string, content: string) => {
      const el = document.head.querySelector(selector)
      if (el) el.setAttribute('content', content)
    }
    setMeta('meta[property="og:title"]', title)
    setMeta('meta[name="twitter:title"]', title)
    const desc = slot
      ? `${country}${slot.label}（${slot.range}）——正史疆域、勢力與人物、行軍路徑逐年對照`
      : '歷史回顧——中國（夏—當代）、日本（有史以來—當代）、韓國（前108—當代）、泰國（1238—當代）、越南（前111—當代）、馬來西亞（1400—當代）、菲律賓（1565—當代）、印尼（650—當代）、印度（前321—當代）、緬甸（1044—2021）、柬埔寨（100—2000）、新加坡（1299—2000）、蒙古（前209—1992）的正史疆域、勢力與人物互動年表'
    setMeta('meta[property="og:description"]', desc)
    setMeta('meta[name="description"]', desc)
    setMeta('meta[name="twitter:description"]', desc)
  }, [topic, eraId])

  return null
}

function App() {
  return (
    <TopicProvider>
      <UrlBridge />
      <TopicRoot />
      <AtlasNavigator />
      <PortraitGallery />
      <GlobalSearchModal />
      <DocumentaryPlayer />
      <SameYearAsiaModal />
      <PersonDossierDrawer />
      <StoryTourPlayer />
      <AtlasExportModal />
      <DailyQuizModal />
      <BottomBar />
    </TopicProvider>
  )
}

export default App
