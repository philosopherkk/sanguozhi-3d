/**
 * 精選跨國專題導覽：純資料與驗證函式，不依賴 React。
 *
 * 每一站的（topic、era、year、eventId）都對應 public/search-index.json
 * 的真實條目；Node 煙霧測試以 validateToursAgainstIndex 逐站核對，
 * 保證導覽的每一站都能跳轉、也都開得出史料詳情。
 */
import type { AppTopic } from '../state/TopicContext'
import type { SearchIndex } from './globalSearch'

/** 導覽的一站：落到哪個國家、哪個時代槽位、哪一年、開哪張事件卡。 */
export interface TourStop {
  topic: AppTopic
  era: string
  year: number
  eventId: string
  /** 站名（步驟點旁顯示）。 */
  headline: string
  /** 兩句導讀：書面繁體，只述史實，不演義。 */
  narration: string
}

/** 一條完整的專題導覽：五站成一線，主題橫跨國家與時代。 */
export interface StoryTour {
  id: string
  title: string
  subtitle: string
  themeTag: string
  durationLabel: string
  stops: readonly TourStop[]
}

export const STORY_TOURS: readonly StoryTour[] = [
  {
    id: 'mongol-storm',
    title: '蒙古風暴：十三世紀東亞大震盪',
    subtitle:
      '從征日本、崖山亡宋到白藤江大捷：蒙元水師三次南下的成敗，如何重塑東亞海域。',
    themeTag: '蒙元時代',
    durationLabel: '5 站 · 緩讀約十分鐘',
    stops: [
      {
        topic: 'china',
        era: 'yuanmingqing',
        year: 1274,
        eventId: 'ymq-1274',
        headline: '征東元軍自高麗出海',
        narration:
          '元世祖命十萬聯軍自高麗出海遠征日本，船團抵對馬、壹岐，登陸博多灣，與高麗軍及日本御家人部隊交戰。這是東亞史上首次大規模跨海遠征，海上局勢於此緊繃。',
      },
      {
        topic: 'japan',
        era: 'kamakura',
        year: 1274,
        eventId: 'km-1274',
        headline: '文永之役：九州西端的激戰',
        narration:
          '元軍在壹岐、對馬登陸後直撲博多，與集結防衛的御家人在今津、橫岳一線激戰至黃昏。日軍損失慘重卻守住島嶼，元軍也首次領教日本武士的島嶼防衛戰法。',
      },
      {
        topic: 'china',
        era: 'liaosong',
        year: 1279,
        eventId: 'ls-1279',
        headline: '崖山海戰：趙宋告終',
        narration:
          '崖山海域最後一役，元軍攻破宋軍水寨，少帝趙昺溺亡，陸秀夫負帝投海，數百臣民隨死，南宋就此滅亡。自陳橋兵變以降三百餘年的趙宋王朝於此終結，中國再度由北方政權統一。',
      },
      {
        topic: 'japan',
        era: 'kamakura',
        year: 1281,
        eventId: 'km-1281',
        headline: '弘安之役：第二次征日本',
        narration:
          '元朝設征東行尚書省，大舉再征日本，船團復抵博多，相持兩月餘後遇風暴，軍民溺死者眾，餘眾遁走。日本乘勝強化對馬、壹岐的防備，元廷也因兩次征日的軍費浮現內部危機。',
      },
      {
        topic: 'vietnam',
        era: 'vndynasty',
        year: 1288,
        eventId: 'vn-1288',
        headline: '白藤江大捷',
        narration:
          '陳朝將領陳興道設伏白藤江，先沉樁海底誘敵，待蒙元船團乘潮而進、船身擱淺之際四面發起攻勢，元軍舟師大敗。此戰粉碎了蒙元自海路征服大越的企圖，陳朝聲望由此如日中天。',
      },
    ],
  },
  {
    id: 'imjin-1592',
    title: '1592 壬辰東亞大戰：中朝日三方交鋒',
    subtitle:
      '豐臣秀吉統一日本後的擴張企圖，如何在朝鮮半島與大明、李氏朝鮮碰撞出七年之戰。',
    themeTag: '壬辰之役',
    durationLabel: '5 站 · 緩讀約十分鐘',
    stops: [
      {
        topic: 'japan',
        era: 'azuchi',
        year: 1590,
        eventId: 'az-1590',
        headline: '小田原征伐：國內終於一統',
        narration:
          '豐臣秀吉動員大軍包圍小田原城，後北條氏亡，日本終結戰國般的割據。整編完備的軍事與糧運體系，兩年後即被秀吉轉向朝鮮與明，朝鮮王朝渾不知兵。',
      },
      {
        topic: 'japan',
        era: 'azuchi',
        year: 1592,
        eventId: 'az-1592-landing',
        headline: '釜山上陸：王京告急',
        narration:
          '先鋒數萬軍自對馬渡海，於釜山浦登陸，連陷東萊、慶州，王京漢城不數日即告陷落。宣祖倉皇北逃，戰火迅速席捲三南，朝鮮王朝兩百餘年的都城易手。',
      },
      {
        topic: 'korea',
        era: 'kojoseon',
        year: 1592,
        eventId: 'ko-1592',
        headline: '壬辰之役：明師來援',
        narration:
          '朝鮮宣祖請援，明神宗發兵入朝；明軍於平壤大破日本軍，收復漢城，日軍退守半島東南沿海一隅。中朝聯軍與日軍形成持久對峙，和談與交戰交替，史稱壬辰之役。',
      },
      {
        topic: 'japan',
        era: 'azuchi',
        year: 1592,
        eventId: 'az-1592-hansan',
        headline: '閑山島海戰：封鎖黃海航道',
        narration:
          '朝鮮水師節度使李舜臣率板屋船隊據閑山島水道，誘日軍水師進入，左右翼合圍，焚擊日軍戰船數百艘。日軍自此喪失黃海制海權，陸軍糧道時刻受制，半島東南的戰局於此改寫。',
      },
      {
        topic: 'korea',
        era: 'kojoseon',
        year: 1598,
        eventId: 'ko-1598',
        headline: '慶長之役終：日軍自半島退去',
        narration:
          '豐臣秀吉病逝，日軍奉命全面撤回對馬；撤軍途中，明軍與朝鮮水師於蔚山、露梁海面截擊，日軍水師損失慘重。歷時七年的壬辰之役於此落幕，東亞秩序重組，影響直達二十世紀。',
      },
    ],
  },
  {
    id: 'maritime-sea',
    title: '海上絲路與條約時代：東南亞四百年',
    subtitle:
      '從馬六甲的千港之爭到曼谷的條約開港：海權更迭如何改寫東南亞的貿易與主權。',
    themeTag: '海洋時代',
    durationLabel: '5 站 · 緩讀約十分鐘',
    stops: [
      {
        topic: 'malaysia',
        era: 'mymalacca',
        year: 1400,
        eventId: 'my-1400',
        headline: '馬六甲蘇丹國建國',
        narration:
          '拜里米蘇拉建馬六甲王朝，控制海峽咽喉，遠東與南亞的商船在此候風、補給、納稅。其後數代蘇丹遣使朝明、受封，馬六甲遂為東南亞的國際港口，伊斯蘭亦於此時成為王朝信仰。',
      },
      {
        topic: 'malaysia',
        era: 'mymalacca',
        year: 1409,
        eventId: 'my-1409',
        headline: '鄭和寶船至滿剌加',
        narration:
          '永樂七年，鄭和率寶船船隊抵達滿剌加，立碑刻文、施予綵幣，滿剌加蘇丹也遣使隨船朝明。此後百餘年間，滿剌加是鄭和使團必經的補給與外交基地，中馬關係以朝貢與貿易並行。',
      },
      {
        topic: 'malaysia',
        era: 'mymalacca',
        year: 1511,
        eventId: 'my-1511',
        headline: '葡萄牙攻佔馬六甲',
        narration:
          '葡萄牙將領阿爾布克爾克率艦隊攻陷馬六甲，蘇丹王朝滅亡。馬六甲由此進入葡萄牙、荷蘭與英國相爭的列強時代，海峽貿易也隨歐洲東來勢力改組。',
      },
      {
        topic: 'thailand',
        era: 'thayutthaya',
        year: 1767,
        eventId: 'th-1767',
        headline: '大城陷落：阿瑜陀耶之國亡',
        narration:
          '緬甸東吁王朝軍包圍大城近一年半，城破之日宮室縱火，全城焚毀，阿瑜陀耶王朝就此終結。鄭信收攬殘部南下，兩年後建立吞武里王朝，泰國歷史於焉中興。',
      },
      {
        topic: 'thailand',
        era: 'thchakri',
        year: 1855,
        eventId: 'th-1855',
        headline: '寶寧條約：稅則既定，裁判權外移',
        narration:
          '拉瑪四世與英國簽《寶寧條約》，確立低稅率、英僑自由居住貿易，領事裁判權亦於焉外移。暹羅在列強環伺中保持獨立，卻也逐步被納入西方主導的條約貿易體系，王權的近代化改造於此起步。',
      },
    ],
  },
  {
    id: 'three-kingdoms-rise',
    title: '三國鼎立之路：從黃巾到赤壁',
    subtitle:
      '二十四年間東亞大陸的權力崩解與重組：黃巾、關東聯軍、官渡、赤壁一線看漢室如何瓦解。',
    themeTag: '三國時代',
    durationLabel: '5 站 · 緩讀約十分鐘',
    stops: [
      {
        topic: 'china',
        era: 'sanguo',
        year: 184,
        eventId: '184-huangjin',
        headline: '黃巾之亂：漢室失民心',
        narration:
          '鉅鹿人張角以符水治病聚眾十餘年，徒眾遍青、徐、幽、冀四州，甲子年十二郡並起，皆著黃巾為號，東漢朝廷調軍鎮壓。亂雖平，州郡兵權由是坐大，漢室威信掃地，亂世之勢於焉成形。',
      },
      {
        topic: 'china',
        era: 'sanguo',
        year: 190,
        eventId: '190-guandong',
        headline: '關東聯軍討董',
        narration:
          '董卓入洛陽後廢立天子、毒殺何太后，海內震怒。關東州郡起兵討董，推袁紹為盟主；董卓聞軍將至，遷都長安，焚毀洛陽宮室，東漢名存實亡。',
      },
      {
        topic: 'china',
        era: 'sanguo',
        year: 196,
        eventId: '196-xudu',
        headline: '曹操迎獻帝都許',
        narration:
          '董卓死後，其將李傕、郭汜互攻，長安大亂；漢獻帝乃狼狽東歸。曹操迎都於許，奉天子以令諸侯，自此占得政治先機，關東諸雄皆莫能敵。',
      },
      {
        topic: 'china',
        era: 'sanguo',
        year: 200,
        eventId: '200-guandu',
        headline: '官渡之戰：以弱制強',
        narration:
          '袁紹擁眾十萬南下，曹操兵少糧匱，相持於官渡；曹操用荀彧之議固守待變，親率輕兵襲烏巢，焚紹糧庫。紹軍夜驚自潰，官渡一戰就此反轉，北方遂歸曹操。',
      },
      {
        topic: 'china',
        era: 'sanguo',
        year: 208,
        eventId: '208-chibi',
        headline: '赤壁之戰：大江南北的對決',
        narration:
          '曹操新得荊州水軍，順江東下，意在一舉滅孫備；孫權、劉備結盟抗曹，周瑜、程普率吳軍迎戰。聯軍於赤壁以火攻焚燒曹軍戰船，曹軍疫疾與焚溺死者眾，敗走北方。赤壁一戰就此奠定三分天下之勢。',
      },
    ],
  },
  {
    id: 'japan-transformation',
    title: '日本三百年轉型：從戰國到明治',
    subtitle:
      '桶狹間、本能寺、關原到黑船與戊辰：五個決定性坐標，看日本如何從割據走向近代國家。',
    themeTag: '日本近世',
    durationLabel: '5 站 · 緩讀約十分鐘',
    stops: [
      {
        topic: 'japan',
        era: 'sengoku',
        year: 1560,
        eventId: '1560-okinawaga',
        headline: '桶狹間之戰：尾張的逆轉',
        narration:
          '今川義元大軍西上欲窺京師，織田信長以數千兵力出其不意，搶佔要衝後對今川本陣發起突擊。今川軍爭功而出、陣形大亂，義元本陣崩壞，義元戰死。桶狹間一戰後，織田信長聲勢大漲，尾張霸業於焉起步。',
      },
      {
        topic: 'japan',
        era: 'azuchi',
        year: 1582,
        eventId: 'az-1582',
        headline: '本能寺之變',
        narration:
          '天正十年六月，織田信長宿於京都本能寺；家臣明智光秀反叛，率眾夜襲，織田霸主就此隕落。其後豐臣秀吉聞變急返，於山崎之戰擊破叛軍；日本霸業由是轉移，天下再度走向統一。',
      },
      {
        topic: 'japan',
        era: 'azuchi',
        year: 1600,
        eventId: 'az-1600',
        headline: '關原之戰',
        narration:
          '豐臣秀吉歿後，武將分東軍、西軍；德川家康與西軍決戰於關原，一日的激戰就此終結。東軍獲勝後整編大名、改封各地，德川家康由此掌握日本，江戶幕府的基業於焉奠基。',
      },
      {
        topic: 'japan',
        era: 'bakumatsu',
        year: 1853,
        eventId: '1853-perry',
        headline: '黑船來航',
        narration:
          '美國海軍將領培里率黑船艦隊東來，以武力要求日本開放港口，雙方簽訂神奈川條約。日本門戶由此大開，幕府的威信受到莫大衝擊，尊王攘夷的聲浪於焉高漲。',
      },
      {
        topic: 'japan',
        era: 'modern',
        year: 1868,
        eventId: 'mj-1868-boshin',
        headline: '戊辰之役',
        narration:
          '戊辰之役為明治新政府與舊幕府勢力的內戰，奧羽會津一帶的最後抵抗於翌年初告終。新政府由此確立對全國的支配，日本告別戰國以來的武家時代，邁向近代國家。',
      },
    ],
  },
]

/** 依 id 尋找導覽；查無此 id 回 undefined。 */
export function findTourById(id: string): StoryTour | undefined {
  return STORY_TOURS.find((t) => t.id === id)
}

/**
 * 以 search-index.json 逐站核對導覽資料：每一站的
 * （topic、era、year、eventId）都必須在索引中找到對應的事件條目。
 * 回傳空陣列代表全部站驗證通過；否則每條錯誤都標明導覽 id 與站序。
 */
export function validateToursAgainstIndex(
  tours: readonly StoryTour[],
  index: SearchIndex,
): string[] {
  const errors: string[] = []
  for (const tour of tours) {
    tour.stops.forEach((stop, i) => {
      const hit = index.items.some(
        (it) =>
          it.k === 'ev' &&
          it.t === stop.topic &&
          it.e === stop.era &&
          it.y === stop.year &&
          it.id === stop.eventId,
      )
      if (!hit) {
        errors.push(
          `${tour.id} 第 ${i + 1} 站：索引中查無 ${stop.topic}/${stop.era}/${stop.year}/${stop.eventId}`,
        )
      }
    })
  }
  return errors
}