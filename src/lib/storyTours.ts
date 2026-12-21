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
          '緬甸貢榜王朝軍包圍大城逾一年，城破之日宮室焚毀，阿瑜陀耶王朝就此終結。鄭信收攬殘部於下游另起，建立吞武里王朝，暹羅局勢於焉再興。',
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
          '曹操新得荊州水軍，順江東下，意在一舉擊破孫權、劉備；孫權、劉備結盟抗曹，周瑜、程普率吳軍迎戰。聯軍於赤壁以火攻焚燒曹軍戰船，曹軍疫疾與焚溺死者眾，敗走北方。赤壁一戰就此奠定三分天下之勢。',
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
  {
    id: 'archipelago-spice-trade',
    title: '群島香料之路：海峽興亡與香料獨占',
    subtitle:
      '從室利佛逝扼海峽之咽喉，到滿剌加為葡荷相爭之聚焦：香料如何牽動群島海路的興亡，荷蘭東印度公司又以條約獨占收束其局。',
    themeTag: '海上貿易時代',
    durationLabel: '6 站 · 緩讀約十二分鐘',
    stops: [
      {
        topic: 'indonesia',
        era: 'idkingdoms',
        year: 683,
        eventId: 'id-683',
        headline: '室利佛逝扼海峽之咽喉',
        narration:
          '六八三年，梵文碑刻《格度干武吉碑》出現，室利佛逝之名始見於史。王國據馬六甲海峽之咽喉而興，印度洋與南中國海之路往來，於是成市。',
      },
      {
        topic: 'malaysia',
        era: 'mymalacca',
        year: 1400,
        eventId: 'my-1400',
        headline: '拜里米蘇拉立滿剌加蘇丹國',
        narration:
          '淡馬錫之政權為北方大城與爪哇所迫，流亡之王子拜里米蘇拉北走，擇馬六甲河口而立寨。其地當海峽最狹之段，滿剌加由是為海路之要港。',
      },
      {
        topic: 'malaysia',
        era: 'mymalacca',
        year: 1509,
        eventId: 'my-1509',
        headline: '歐洲之船始至海峽',
        narration:
          '自好望角繞行而東之航路既通，葡萄牙之船一五零九年至馬六甲港外，為歐洲之船至此港之始。香料之利由是入武裝競爭之局。',
      },
      {
        topic: 'malaysia',
        era: 'mymalacca',
        year: 1511,
        eventId: 'my-1511',
        headline: '阿爾布克爾克攻佔馬六甲',
        narration:
          '葡萄牙人以據海口為專香料之利之道，一五一一年攻佔馬六甲，蘇丹國由此中衰，海峽入歐洲武裝獨占之局。',
      },
      {
        topic: 'indonesia',
        era: 'iddutch',
        year: 1602,
        eventId: 'id-1602',
        headline: '荷蘭東印度公司成立',
        narration:
          '一六零二年荷蘭國會下詔，合諸舊公司為一，授東方貿易二十一年之專權，是為荷蘭東印度公司，股分聽民公開買賣。公司以東方群島之香料貿易為核心。',
      },
      {
        topic: 'indonesia',
        era: 'iddutch',
        year: 1667,
        eventId: 'id-1667',
        headline: '邦阿亞條約與望加錫獨占',
        narration:
          '一六六七年望加錫與公司簽邦阿亞條約：除荷人之外歐洲人盡驅，港口歸公司專賣，王國降為屬國。荷蘭由是收東方香料之場入獨占，群島香料之路終成公司之局。',
      },
    ],
  },
  {
    id: 'indian-ocean-monsoon',
    title: '印度洋季風航路：海峽港口興亡',
    subtitle:
      '從室利佛逝扼海峽之咽喉、滿剌加為往來之津，到葡荷相爭與新加坡開埠：古代海路以風信為期，港口城市於此興亡。',
    themeTag: '海上貿易時代',
    durationLabel: '7 站 · 緩讀約十四分鐘',
    stops: [
      {
        topic: 'indonesia',
        era: 'idkingdoms',
        year: 683,
        eventId: 'id-683',
        headline: '室利佛逝扼海峽之咽喉',
        narration:
          '六八三年，梵文碑刻《格度干武吉碑》出現，室利佛逝之名始見於史。王國據馬六甲海峽之咽喉而興，往來印度與中國海路的船隊，必經其境。',
      },
      {
        topic: 'indonesia',
        era: 'idkingdoms',
        year: 1025,
        eventId: 'id-1025',
        headline: '朱羅王朝越海遠征',
        narration:
          '一零二五年，南印度朱羅王朝拉吉德拉一世遣艦隊越海遠征，攻取其於吉打、蘇門答臘與馬來半島之諸港。室利佛逝的海上霸權由是而衰。',
      },
      {
        topic: 'malaysia',
        era: 'mymalacca',
        year: 1400,
        eventId: 'my-1400',
        headline: '拜里米蘇拉立滿剌加蘇丹國',
        narration:
          '淡馬錫之政權為北方大城與爪哇所迫，流亡之王子拜里米蘇拉北走，擇馬六甲河口而立寨。其地當海峽最狹之段，滿剌加由是為海路要港。',
      },
      {
        topic: 'malaysia',
        era: 'mymalacca',
        year: 1409,
        eventId: 'my-1409',
        headline: '鄭和寶船至滿剌加',
        narration:
          '永樂之世，明官船屢至滿剌加，宣詔賜印；海國之君亦欲得封爵以拒鄰壓，兩求遂合。寶船往來，滿剌加為海路之站。',
      },
      {
        topic: 'malaysia',
        era: 'mymalacca',
        year: 1511,
        eventId: 'my-1511',
        headline: '葡萄牙攻佔滿剌加',
        narration:
          '葡萄牙人自好望角東來，以據海口為專香料之利之道，一五一一年攻佔滿剌加。蘇丹國由此中衰，海峽入歐洲武裝獨占之局。',
      },
      {
        topic: 'malaysia',
        era: 'mycolonial',
        year: 1641,
        eventId: 'my-1641',
        headline: '荷蘭會柔佛之眾陷馬六甲',
        narration:
          '葡萄牙據馬六甲百三十年，築堡立關以征過港之船；柔佛屢以舟師梗其海道。一六四一年荷蘭東印度公司會柔佛之眾陷馬六甲，海峽入荷人之手。',
      },
      {
        topic: 'malaysia',
        era: 'mycolonial',
        year: 1819,
        eventId: 'my-1819',
        headline: '萊佛士開新加坡為自由港',
        narration:
          '拿破崙之亂既平，英國還其暫取之荷蘭東屬，而兩強之界未定。萊佛士與柔佛立約，開新加坡（淡馬錫）為自由港，東方海路之樞由此一轉。',
      },
    ],
  },
  {
    id: 'colonial-awakening-asia',
    title: '亞洲的覺醒：民族運動與獨立浪潮',
    subtitle:
      '從一八五七年之役與國民大會黨之立，經卡蒂普南起義、至善社與食鹽進軍，到印尼獨立宣言與馬來亞以憲法得獨立：民族運動與殖民體制碰撞，戰後獨立浪潮於焉成形。',
    themeTag: '殖民與獨立時代',
    durationLabel: '7 站 · 緩讀約十四分鐘',
    stops: [
      {
        topic: 'india',
        era: 'inbritish',
        year: 1857,
        eventId: 'in-1857',
        headline: '印度民族起義',
        narration:
          '密拉特兵變蔓延全印；平定之後，王室廢東印度公司，改由總督直接管治。殖民體制於此一變，印度之局亦由此別開。',
      },
      {
        topic: 'india',
        era: 'inbritish',
        year: 1885,
        eventId: 'in-1885',
        headline: '印度國民大會黨成立',
        narration:
          '一八八五年，退休英官休謨合各方代表建印度國民大會黨於孟買，首會與會者七十二人，以律師為多。印度民族運動於是得有常設之樞。',
      },
      {
        topic: 'philippines',
        era: 'phrevolution',
        year: 1896,
        eventId: 'ph-1896',
        headline: '卡蒂普南起義',
        narration:
          '一八九六年，秘密會社卡蒂普南會眾鼓譟於馬尼拉北郊，呂宋北部之民多響應；義軍以竹槍之屬當新式火器，群島革命由是發難。',
      },
      {
        topic: 'indonesia',
        era: 'iddutch',
        year: 1908,
        eventId: 'id-1908',
        headline: '至善社與民族覺醒',
        narration:
          '一九零八年五月二十日，爪哇諸高等學堂學生集於巴達維亞，宣告至善社成立，為荷屬東印度第一個民族主義組織。群島之民族覺醒，以此為始。',
      },
      {
        topic: 'india',
        era: 'inbritish',
        year: 1930,
        eventId: 'in-1930',
        headline: '食鹽進軍',
        narration:
          '甘地步行至德地拾鹽，非暴力不合作席捲全國。自是以後，印度之抗爭以不合作為常式，獨立之途遂建於民權之上。',
      },
      {
        topic: 'indonesia',
        era: 'idindependence',
        year: 1945,
        eventId: 'id-1945',
        headline: '印度尼西亞獨立宣言',
        narration:
          '一九四五年八月十七日，蘇卡諾與哈達宣布印度尼西亞獨立，文本草擬於雅加達，旋頒臨時憲法，定單一制共和國。戰後獨立浪潮，群島居其先聲。',
      },
      {
        topic: 'malaysia',
        era: 'mymerdeka',
        year: 1957,
        eventId: 'my-1957',
        headline: '馬來亞以憲法得獨立',
        narration:
          '大戰之後，英人之威既替；馬來亞聯合邦以憲法得獨立。錫與橡膠之利、勞力之眾，皆入建國之議，獨立遂由革命轉為立國。',
      },
    ],
  },
  {
    id: 'buddhist-maritime-roads',
    title: '佛教海上之路：由天竺至群島',
    subtitle:
      '從阿育王刻詔弘法、法顯泛海還國，到室利佛逝碑刻與婆羅浮屠佛寺，再至蒲甘與素可泰之尊上座部僧團：佛教南傳隨海路而行，留下寺塔與銘文。',
    themeTag: '海上貿易時代',
    durationLabel: '6 站 · 緩讀約十二分鐘',
    stops: [
      {
        topic: 'india',
        era: 'inancient',
        year: -261,
        eventId: 'in-m261',
        headline: '阿育王弘法刻詔',
        narration:
          '前二六一年，阿育王東征羯陵伽，悔禍而弘正法，摩崖石柱刻詔，佛教遂被世界。刻詔之石與弘法之使並行，法跡由此漸被四方。',
      },
      {
        topic: 'india',
        era: 'inancient',
        year: 412,
        eventId: 'in-412',
        headline: '法顯泛海還國',
        narration:
          '四一二年前後，僧人法顯泛海還國，所經三十餘國，記其風俗物產為《佛國記》。求法之僧乘商船而歸，海路遂為法門之津樑。',
      },
      {
        topic: 'indonesia',
        era: 'idkingdoms',
        year: 683,
        eventId: 'id-683',
        headline: '室利佛逝據海峽之咽喉',
        narration:
          '六八三年，梵文碑刻《格度干武吉碑》出現，室利佛逝之名始見於史。王國據馬六甲海峽之咽喉而興，往來之僧商皆經其境。',
      },
      {
        topic: 'indonesia',
        era: 'idkingdoms',
        year: 778,
        eventId: 'id-778',
        headline: '夏連特拉王朝營建婆羅浮屠',
        narration:
          '七七八年前後，中爪哇夏連特拉王朝營建婆羅浮屠，為世界最大之佛寺。寺塔立於群島，佛教之跡由是彰。',
      },
      {
        topic: 'myanmar',
        era: 'mmpagan',
        year: 1057,
        eventId: 'mm-1057',
        headline: '蒲甘立上座部為國教',
        narration:
          '一零五七年，阿奴律陀南征滅直通，獲其經卷僧徒與書手工匠，立上座部佛教為國教，流域之文化為之一變。',
      },
      {
        topic: 'thailand',
        era: 'thsukhothai',
        year: 1238,
        eventId: 'th-1238-buddhism',
        headline: '上座部為王權語言',
        narration:
          '素可泰立國之後，新王朝取上座部佛教與巴利儀式作為王權之語言；錫蘭一系僧團北上，上座部遂入半島之國。',
      },
    ],
  },
  {
    id: 'crescent-to-nile-antiquity',
    title: '兩河與尼羅：古代王國之興替',
    subtitle:
      '從蘇美爾城邦之興、上下埃及之統，經漢摩拉比之法典與卡迭石之和約，至阿契美尼德大帝國與托勒密王朝：肥沃月彎與尼羅河流域古代帝國之興替，以羅馬併吞埃及為其終。',
    themeTag: '古代王國時代',
    durationLabel: '7 站 · 緩讀約十四分鐘',
    stops: [
      {
        topic: 'egypt',
        era: 'egpharaonic',
        year: -3100,
        eventId: 'eg1-m3100',
        headline: '上下埃及統一',
        narration:
          '約前三一〇〇年，南方君長兼併三角洲諸邦，定都白城孟菲斯，法老兼戴雙冠。上下埃及由此統一，第一王朝建立，中央統治體制延續三千年。',
      },
      {
        topic: 'iraq',
        era: 'iqmesopotamia',
        year: -3000,
        eventId: 'iq-m3000',
        headline: '蘇美爾城邦興起',
        narration:
          '約前三〇〇〇年，下美索不達米亞進入早王朝時代，烏魯克、烏爾、拉格什、基什等城邦相繼興起，神廟成為經濟與祭祀中心。楔形文字漸用於行政記錄，蘇美爾城邦時代由此肇始。',
      },
      {
        topic: 'iraq',
        era: 'iqmesopotamia',
        year: -1760,
        eventId: 'iq-m1760',
        headline: '漢摩拉比一統兩河',
        narration:
          '約前一七六〇年前後，古巴比倫王漢摩拉比先後吞併拉爾薩、埃什努納與馬里，一統兩河沖積平原。其後立玄武岩碑，頒行成文法典，兩河之地由城邦之爭轉入統一王國之治。',
      },
      {
        topic: 'egypt',
        era: 'egpharaonic',
        year: -1274,
        eventId: 'eg1-m1274',
        headline: '卡迭石之役與和約',
        narration:
          '前一二七四年，新王國軍團北上敘利亞，與赫梯激戰於奧龍特斯河畔，戰局僵持數載。兩方終和，所締和約為史上最早留存條文之雙邊國際和約。',
      },
      {
        topic: 'iran',
        era: 'irpersia',
        year: -550,
        eventId: 'ir-m550',
        headline: '居魯士建阿契美尼德帝國',
        narration:
          '安善王居魯士二世推翻米底宗主並整合伊朗高原，繼而西併呂底亞與巴比倫，締造橫跨西亞的首個波斯大帝國。阿契美尼德王統於是立，西亞之地入於大帝國之治。',
      },
      {
        topic: 'egypt',
        era: 'egptolemaic',
        year: -305,
        eventId: 'eg2-m305',
        headline: '托勒密王朝肇立',
        narration:
          '約前三〇五年，托勒密一世正式稱王，以亞歷山大城為都，建托勒密王朝。王朝興繆斯神廟與圖書館，埃及遂入希臘化之世。',
      },
      {
        topic: 'egypt',
        era: 'egptolemaic',
        year: -30,
        eventId: 'eg2-m30',
        headline: '羅馬併吞埃及',
        narration:
          '前三〇年，屋大維軍團攻佔亞歷山大城，克麗奧佩脫拉七世自盡，托勒密王朝遂亡。埃及成為羅馬元首直轄之核心糧倉行省，古代埃及之運於是終結。',
      },
    ],
  },
  {
    id: 'islamic-golden-age-corridor',
    title: '巴格達與學術走廊：伊斯蘭時代知識之興替',
    subtitle:
      '以阿拔斯帝都巴格達與智慧宮為軸，串聯兩河、波斯與埃及之學術、翻譯與天文曆算：自兩河入伊斯蘭時代，經翻譯運動之盛，至旭烈兀破城而學術遷於馬拉蓋。',
    themeTag: '伊斯蘭學術時代',
    durationLabel: '7 站 · 緩讀約十四分鐘',
    stops: [
      {
        topic: 'iraq',
        era: 'iqabbasid',
        year: 637,
        eventId: 'iq-637',
        headline: '兩河入伊斯蘭時代',
        narration:
          '六三七年，阿拉伯軍攻略薩珊冬季都城泰西封，伊嗣俟三世東走，薩珊王朝遂亡。兩河入於正統哈里發國，西亞之伊斯蘭化由此起。',
      },
      {
        topic: 'egypt',
        era: 'egislamic',
        year: 641,
        eventId: 'eg3-641',
        headline: '阿拉伯軍定埃及',
        narration:
          '六四一年，阿姆魯・伊本・阿斯克入埃及，營建福斯塔特，並與拜占庭簽約而接收亞歷山大城。埃及入於伊斯蘭時代，尼羅河流域遂為伊斯蘭政權之一部。',
      },
      {
        topic: 'iraq',
        era: 'iqabbasid',
        year: 762,
        eventId: 'iq-762',
        headline: '曼蘇爾營建巴格達',
        narration:
          '七六二年，哈里發曼蘇爾擇定底格里斯河西岸動工，營建巴格達圓城，四門通達四方。兩河重躍為歐亞政治與商貿之核心，阿拔斯帝都由此奠定。',
      },
      {
        topic: 'iraq',
        era: 'iqabbasid',
        year: 830,
        eventId: 'iq-830',
        headline: '馬蒙興智慧宮',
        narration:
          '約八三〇年，哈里發馬蒙擴建巴格達智慧宮，彙集多族群學者，系統譯注希臘、波斯與印度之典籍。代數、天文與醫學由是躍進，翻譯運動於是大盛。',
      },
      {
        topic: 'iran',
        era: 'irislamic',
        year: 875,
        eventId: 'ir-875',
        headline: '薩曼王朝與波斯語復興',
        narration:
          '波斯貴族薩曼家族獲阿拔斯哈里發正式敕封並統轄東部重鎮，推行新波斯語文學與史學著述。新波斯語之文學與史學由是而興，民族文化復興之基遂奠。',
      },
      {
        topic: 'iraq',
        era: 'iqabbasid',
        year: 1258,
        eventId: 'iq-1258',
        headline: '蒙古破巴格達',
        narration:
          '一二五八年二月，蒙古西征軍破巴格達城，處決末代哈里發穆斯台爾綏木，延續逾五百年之巴格達阿拔斯政權就此終結。西亞之政樞雖毀，學術之勢未隨以亡。',
      },
      {
        topic: 'iran',
        era: 'irislamic',
        year: 1259,
        eventId: 'ir-1259',
        headline: '馬拉蓋天文臺',
        narration:
          '一二五九年，旭烈兀於馬拉蓋建天文臺，延納西爾丁・圖西主之，四方治曆算之學者並集。《伊兒汗曆表》由是成書，西亞學術復盛。',
      },
    ],
  },
  {
    id: 'ottoman-safavid-mamluk',
    title: '奧斯曼、薩非與馬穆魯克：西亞三強之角力',
    subtitle:
      '追蹤馬穆魯克蘇丹國、薩非王朝與奧斯曼帝國之興亡：自馬穆魯克建國、薩非崛起，經查爾迪蘭之役、馬穆魯克之亡，至祖哈卜條約定兩河之界。',
    themeTag: '近世西亞',
    durationLabel: '8 站 · 緩讀約十六分鐘',
    stops: [
      {
        topic: 'egypt',
        era: 'egislamic',
        year: 1250,
        eventId: 'eg3-1250',
        headline: '馬穆魯克蘇丹國建立',
        narration:
          '一二五〇年，埃及巴哈里馬穆魯克軍刺殺阿尤布蘇丹土蘭沙阿，馬穆魯克蘇丹國由此建立。馬穆魯克政權崛起於埃及，其後阻蒙古西漸於阿音札魯特。',
      },
      {
        topic: 'iran',
        era: 'irsafavid',
        year: 1501,
        eventId: 'ir-1501',
        headline: '薩非王朝建立',
        narration:
          '一五〇一年，薩非教團領袖伊斯瑪儀擊敗白羊王朝，於大不里士稱王，確立十二伊瑪目什葉派為國教。薩非王朝由此興起，近代伊朗之版圖與認同因之一變。',
      },
      {
        topic: 'turkey',
        era: 'trottoman',
        year: 1514,
        eventId: 'tr-1514',
        headline: '查爾迪蘭之役',
        narration:
          '一五一四年，塞利姆一世破伊斯瑪儀一世於查爾迪蘭，東安納托利亞入奧斯曼版圖，白羊王朝與東部諸部之勢因衰。奧斯曼與薩非之爭由此開局，而奧斯曼與馬穆魯克之決戰亦將至。',
      },
      {
        topic: 'egypt',
        era: 'egislamic',
        year: 1516,
        eventId: 'eg3-1516',
        headline: '馬爾吉達比克之役',
        narration:
          '一五一六年秋，奧斯曼塞利姆一世大破馬穆魯克軍於馬爾吉達比克，敘利亞北境因亡。馬穆魯克蘇丹國喪失敘利亞，其與奧斯曼之爭遂入決戰之局。',
      },
      {
        topic: 'turkey',
        era: 'trottoman',
        year: 1517,
        eventId: 'tr-1517',
        headline: '奧斯曼滅馬穆魯克',
        narration:
          '塞利姆一世西征滅馬穆魯克蘇丹國，埃及、漢志與兩聖城入奧斯曼版圖。馬穆魯克既亡，西亞之爭遂專為奧斯曼與薩非相持之局，西亞共主之局由是改觀。',
      },
      {
        topic: 'iraq',
        era: 'iqottoman',
        year: 1534,
        eventId: 'iq-1534',
        headline: '蘇萊曼攻克巴格達',
        narration:
          '一五三四年十一月，奧斯曼蘇萊曼一世親征越山，攻取巴格達並招撫巴斯拉，結束薩非短期統治。兩河入於奧斯曼行省之制，兩河行省基業由此奠定。',
      },
      {
        topic: 'iraq',
        era: 'iqottoman',
        year: 1623,
        eventId: 'iq-1623',
        headline: '阿拔斯一世重奪巴格達',
        narration:
          '一六二三年，奧斯曼宮廷動亂、巴格達駐軍嘩變，阿拔斯一世乘虛而入，重奪巴格達與納傑夫卡爾巴拉。兩河再入薩非版圖，美索不達米亞之爭復開。',
      },
      {
        topic: 'iraq',
        era: 'iqottoman',
        year: 1639,
        eventId: 'iq-1639',
        headline: '祖哈卜條約',
        narration:
          '穆拉德四世重克巴格達後，奧斯曼與薩非於一六三九年五月締約，確定全美索不達米亞歸奧斯曼，並劃定近代土伊波邊界雛形。奧斯曼與薩非兩河之爭，由此定於條約。',
      },
    ],
  },
  {
    id: 'modern-mena-crossroads',
    title: '運河、石油與共和國：現代中東之轉折',
    subtitle:
      '自蘇伊士運河開通與埃及、土耳其之獨立建國，經伊朗石油國有化與蘇伊士危機，至伊拉克七月十四日革命：現代中東之轉折，以運河、石油與共和國為主軸。',
    themeTag: '現代中東',
    durationLabel: '6 站 · 緩讀約十二分鐘',
    stops: [
      {
        topic: 'egypt',
        era: 'egmodern',
        year: 1869,
        eventId: 'eg4-1869',
        headline: '蘇伊士運河開通',
        narration:
          '一八六九年，貫通地中海與紅海之蘇伊士運河盛大啟航，改寫歐亞海運格局。然外債沉重引來英國購股與軍事佔領，埃及命運遂與列強日益糾纏。',
      },
      {
        topic: 'egypt',
        era: 'egmodern',
        year: 1922,
        eventId: 'eg4-1922',
        headline: '英國宣告埃及獨立',
        narration:
          '一九二二年二月，英政府單方宣告埃及獨立，福阿德被立為蘇丹。然英軍猶留駐運河區，主權之問於是未竟。',
      },
      {
        topic: 'turkey',
        era: 'trrepublic',
        year: 1923,
        eventId: 'tr-1923',
        headline: '土耳其共和國建立',
        narration:
          '獨立戰爭獲勝後，安卡拉政權迫使協約國簽署對等和約，確認主權。十月廢除舊制，建立現代共和國，現代化之途於是開端。',
      },
      {
        topic: 'iran',
        era: 'irmodern',
        year: 1951,
        eventId: 'ir-1951',
        headline: '伊朗石油國有化',
        narration:
          '一九五一年，伊朗議會通過石油國有化法案，摩薩台組閣，收回英伊石油公司之控制權。英美封鎖隨之而至，一九五三年之政變亦伏於此。',
      },
      {
        topic: 'egypt',
        era: 'egmodern',
        year: 1956,
        eventId: 'eg4-1956',
        headline: '蘇伊士危機',
        narration:
          '一九五六年，納賽爾宣布收回運河公司主權，英法以三國聯兵進攻，而在國際壓力下被迫撤離。舊殖民霸權於中東之落幕，於是役見之。',
      },
      {
        topic: 'iraq',
        era: 'iqmodern',
        year: 1958,
        eventId: 'iq-1958',
        headline: '伊拉克七月十四日革命',
        narration:
          '一九五八年七月十四日，卡塞姆與阿里夫率自由軍官團突襲巴格達，推翻哈希姆王朝，宣布成立伊拉克共和國，並轉向反殖與土改。',
      },
    ],
  },
  {
    id: 'silk-road-oases-and-empires',
    title: '絲綢之路：從長安到波斯與地中海',
    subtitle:
      '沿漢唐西域通使之跡西行：經河西走廊之闢、安息中介兩河之商，至巴格達為歐亞陸海樞紐，再經塞爾柱開門安納托利亞，終以奧斯曼扼守東地中海之門。綠洲與帝國之貿易網，其興衰備見於此。',
    themeTag: '絲路時代',
    durationLabel: '5 站 · 緩讀約十分鐘',
    stops: [
      {
        topic: 'china',
        era: 'han',
        year: -121,
        eventId: 'hexi',
        headline: '河西走廊闢入漢疆',
        narration:
          '前一二一年，漢將霍去病兩出隴西，擊匈奴於河西走廊，休屠王降，其地遂入漢版圖。自是中原通西域之道開，使節商旅東西往來者相屬於道，絲路之主幹由此而立。',
      },
      {
        topic: 'iran',
        era: 'irpersia',
        year: -141,
        eventId: 'ir-m141',
        headline: '安息中介兩河之商',
        narration:
          '前一四一前後，安息王美特里達一世西向取兩河之地，塞琉古東境盡失。安息據西亞之西門，控絲路之中段，東西貿易多經其間，其王國因以富盛。',
      },
      {
        topic: 'iraq',
        era: 'iqabbasid',
        year: 762,
        eventId: 'iq-762',
        headline: '曼蘇爾營建巴格達',
        narration:
          '七六二年，哈里發曼蘇爾於底格里斯河與幼發拉底河之間建圓城巴格達，定為阿拔斯都城。其地處陸海貿易之衝，四方商賈雲集，巴格達之盛，實為絲路西段之樞紐。',
      },
      {
        topic: 'turkey',
        era: 'trseljuk',
        year: 1071,
        eventId: 'tr-1071',
        headline: '曼齊刻爾特開門安納托利亞',
        narration:
          '一〇七一年，塞爾柱蘇丹阿爾普・阿爾斯蘭大破拜占庭軍於曼齊刻爾特，虜其帝羅馬努斯四世。安納托利亞之門於是而開，突厥部族西向遷徙，其地漸入伊斯蘭之化。',
      },
      {
        topic: 'turkey',
        era: 'trottoman',
        year: 1453,
        eventId: 'tr-1453',
        headline: '奧斯曼扼東地中海之門',
        narration:
          '一四五三年，穆罕默德二世攻陷君士坦丁堡，東羅馬之統遂絕。奧斯曼既扼東地中海之門，陸路東西之商因受其制，歐人乃競尋新航路，大航海之世由此開。',
      },
    ],
  },
  {
    id: 'steppe-empires-eurasia',
    title: '草原帝國橫貫歐亞：從游牧部族到蒙古西征',
    subtitle:
      '自匈奴建庭於漠北、成吉思汗統一草原，經科塞山之役而羅姆臣服、旭烈兀西征而建伊利汗國，終以忽必烈建元而定一代規模：草原騎兵如何改寫定居帝國之版圖，其跡備見於此。',
    themeTag: '草原帝國時代',
    durationLabel: '5 站 · 緩讀約十分鐘',
    stops: [
      {
        topic: 'mongolia',
        era: 'mnsteppe',
        year: -209,
        eventId: 'mn-m209',
        headline: '匈奴建庭，草原始一',
        narration:
          '前二〇九年，匈奴冒頓單于建庭自立，東破東胡、西走月氏，草原之上始有統一之游牧帝國。其後匈奴與漢室東西相距，草原騎兵與定居王朝之爭端，遂為千數百年不絕之局。',
      },
      {
        topic: 'mongolia',
        era: 'mnempire',
        year: 1206,
        eventId: 'mn-1206',
        headline: '鐵木真即成吉思汗位',
        narration:
          '一二〇六年，草原諸部會於忽鄰勒台，推鐵木真即成吉思汗位，蒙古高原由此統一。蒙古軍旅自此四出征伐，草原騎兵復振，歐亞內陸之局為之大變。',
      },
      {
        topic: 'turkey',
        era: 'trseljuk',
        year: 1243,
        eventId: 'tr-1243',
        headline: '科塞山之役，羅姆臣服',
        narration:
          '一二四三年，蒙古軍大破塞爾柱羅姆軍於科塞山，羅姆蘇丹納貢稱臣。安納托利亞之門於是開於草原，其後突厥諸侯林立而興，皆基於此役之局。',
      },
      {
        topic: 'iran',
        era: 'irislamic',
        year: 1256,
        eventId: 'ir-1256',
        headline: '旭烈兀西征建伊利汗國',
        narration:
          '一二五六年，旭烈兀奉命西征，定波斯木剌夷諸堡，其後建伊利汗國於西亞。蒙古西征於是入建國之程，西亞之政治版圖為之易色。',
      },
      {
        topic: 'china',
        era: 'yuanmingqing',
        year: 1271,
        eventId: 'ymq-1271',
        headline: '忽必烈建元，草原入帝制',
        narration:
          '一二七一年，忽必烈定國號曰元，其後都大都、正朝儀，自立之規模一依漢法。蒙古政權於是自草原之汗國轉為承制中夏之王朝，草原帝國入於建制之世。',
      },
    ],
  },
  {
    id: 'mainland-sea-kingdoms',
    title: '中南半島王權角力：吳哥、蒲甘、大城與大越',
    subtitle:
      '自吳權破漢軍於白藤江、大越始立其統，經蒲甘建國、吳哥建窟，至大城崛起河口，而東吁以大軍臨暹羅：中南半島之灌溉王國與跨區征戰，其興替備見於此。',
    themeTag: '中南半島王國時代',
    durationLabel: '5 站 · 緩讀約十分鐘',
    stops: [
      {
        topic: 'vietnam',
        era: 'vnnorth',
        year: 938,
        eventId: 'vn-938',
        headline: '白藤江之役，大越基立',
        narration:
          '九三八年，安南將吳權沈樁於白藤江口，以伏兵大破南漢舟師。安南節度之號既罷，土豪相承各擅其眾，大越自立之基於是而定。',
      },
      {
        topic: 'myanmar',
        era: 'mmpagan',
        year: 1044,
        eventId: 'mm-1044',
        headline: '阿奴律陀建蒲甘',
        narration:
          '一〇四四年，阿奴律陀即位，蒲甘王朝以立，伊洛瓦底江流域歸於一統。其後定上座部佛教為國教，緬甸之王權與佛教相為倚仗，蒲甘遂為緬甸首個統一之王朝。',
      },
      {
        topic: 'cambodia',
        era: 'khangkor',
        year: 1113,
        eventId: 'kh-1113',
        headline: '傾國建吳哥窟',
        narration:
          '一一一三年，蘇利耶跋摩二世以武力奪位即位，其後傾國之力營建吳哥窟。吳哥之灌溉王國於是臻於極盛，寺山一勝，遂為高棉之冠。',
      },
      {
        topic: 'thailand',
        era: 'thsukhothai',
        year: 1351,
        eventId: 'th-1351',
        headline: '烏通建阿瑜陀耶',
        narration:
          '一三五一年，烏通建阿瑜陀耶，暹羅之重心南移於昭披耶河口。素可泰之後身於是而起，阿瑜陀耶其後遂為中南半島東部之貿易與王權之樞。',
      },
      {
        topic: 'myanmar',
        era: 'mmtoungoo',
        year: 1564,
        eventId: 'mm-1564',
        headline: '東吁臨暹羅，大城降',
        narration:
          '一五六四年，東吁王勃印曩徵白象之貢不得，大舉侵暹，剋其都城，其王降而立附庸。東吁王朝於是稱雄於中南半島，暹羅之興衰復與緬甸相為關聯。',
      },
    ],
  },
  {
    id: 'malacca-strait-entrepots',
    title: '馬六甲海峽的百年港市：從淡馬錫到新加坡',
    subtitle:
      '自淡馬錫興起於海表、滿剌加蘇丹國扼海峽之衝，而葡人荷人相繼爭奪，終以新加坡開埠為自由港：咽喉港市隨海權轉移而屢易其主，其百年之利備見於此。',
    themeTag: '海上港市時代',
    durationLabel: '6 站 · 緩讀約十二分鐘',
    stops: [
      {
        topic: 'singapore',
        era: 'sgtemasek',
        year: 1299,
        eventId: 'sg-1299',
        headline: '桑尼拉烏他瑪建獅城',
        narration:
          '相傳一二九九年，王子桑尼拉烏他瑪泛海至海峽南口，見赤獸而定單馬令之名（獅城），都於新加坡河口。淡馬錫由此自立於海表，是為新加坡有定居可考之始。',
      },
      {
        topic: 'singapore',
        era: 'sgtemasek',
        year: 1349,
        eventId: 'sg-1349',
        headline: '汪大淵《島夷誌略》記龍牙門',
        narration:
          '一三四九年，元代航海家汪大淵撰《島夷誌略》，親記龍牙門與班卒聚落，稱其地扼東西海道之要衝、華夷雜居並通商賈，為淡馬錫最早域外實錄之一。',
      },
      {
        topic: 'malaysia',
        era: 'mymalacca',
        year: 1400,
        eventId: 'my-1400',
        headline: '拜里米蘇拉立馬六甲蘇丹國',
        narration:
          '十四世紀末，淡馬錫為北方大城與爪哇所迫，流亡王子拜里米蘇拉北走，擇馬六甲河口立寨。其地當海峽最狹之段，往來船舶皆止其港；馬六甲遂為南海之轉口總匯，港務之利以立其國。',
      },
      {
        topic: 'malaysia',
        era: 'mymalacca',
        year: 1511,
        eventId: 'my-1511',
        headline: '葡萄牙攻佔馬六甲',
        narration:
          '一五一一年，葡萄牙將領阿爾布克爾克攻取滿剌加，馬來之統遂分。歐洲海權初至海峽，其後葡荷相爭於東海之局，由此起端。',
      },
      {
        topic: 'malaysia',
        era: 'mycolonial',
        year: 1641,
        eventId: 'my-1641',
        headline: '荷蘭會柔佛陷馬六甲',
        narration:
          '一六四一年，荷蘭東印度公司與柔佛合兵取馬六甲，海峽之衝入於荷人之手。荷人據之為東海據點，葡人之勢因以日衰。',
      },
      {
        topic: 'malaysia',
        era: 'mycolonial',
        year: 1819,
        eventId: 'my-1819',
        headline: '萊佛士開新加坡為自由港',
        narration:
          '一八一九年，萊佛士與柔佛立約，關新加坡（淡馬錫）為自由港。自由港既開，群商輻輳，新加坡崛起而代海峽舊港為貿易之新樞；百年港市之利，由是轉移。',
      },
    ],
  },
  {
    id: 'east-asian-classical-order',
    title: '漢字與律令的東亞古典秩序：唐、新羅、日本與大越',
    subtitle:
      '自高句麗立太學、隋置進士之科、大化改新，至高麗採州縣科舉之制、李朝徙都昇龍而立朝儀：東亞之政治文化傳播於各地而在地化，其跡備見於此。',
    themeTag: '古典秩序時代',
    durationLabel: '5 站 · 緩讀約十分鐘',
    stops: [
      {
        topic: 'korea',
        era: 'koancient',
        year: 372,
        eventId: 'ko-372',
        headline: '高句麗立太學，佛教傳入',
        narration:
          '三七二年，高句麗立太學，教貴族子弟以漢籍經典；同年佛像經文入國，佛教自此見於官方記載。三國競以中國之禮樂自高，學問由此為東亞政治之共基。',
      },
      {
        topic: 'china',
        era: 'sui',
        year: 605,
        eventId: 'sui-605-jinshi',
        headline: '隋置進士之科',
        narration:
          '隋大業年間置進士之科，試以時務策，取士之權自此歸於中央。門閥分據官位之格局出現制度上之缺口，取士以考試之制由此起。',
      },
      {
        topic: 'japan',
        era: 'asuka',
        year: 645,
        eventId: 'as-645',
        headline: '大化改新',
        narration:
          '六四五年，中大兄皇子與中臣鎌足誅蘇我入鹿，推改新。日本律令之改革由此始，飛鳥之廷於是轉入中央集權之治。',
      },
      {
        topic: 'korea',
        era: 'kogoryeo',
        year: 918,
        eventId: 'ko-918',
        headline: '王建建高麗',
        narration:
          '九一八年，諸將廢弓裔，迎松嶺豪族王建即位，國號高麗。其後十年之間滅後百濟、受新羅納土，兼採州縣科舉之制，立三百年之基。',
      },
      {
        topic: 'vietnam',
        era: 'vndynasty',
        year: 1010,
        eventId: 'vn-1010',
        headline: '李公蘊徙都昇龍',
        narration:
          '一〇一〇年，李公蘊受內禪之國，自華閭徙都大羅城，改號昇龍。其後營宮室、立朝儀、行常平倉，三角洲為國本，大越之古典政制於是成型。',
      },
    ],
  },
  {
    id: 'gunpowder-empires-and-east-asia',
    title: '火器時代的亞洲變局：十六至十七世紀軍事革命',
    subtitle:
      '自莫哈奇之役火槍砲兵稱雄、巴布爾建蒙兀兒帝國，經鐵砲傳入種子島而戰道一變，至萬曆援朝之役與荷人取馬六甲：火藥武器如何重塑亞洲戰場與政權，其跡備見於此。',
    themeTag: '火器帝國時代',
    durationLabel: '5 站 · 緩讀約十分鐘',
    stops: [
      {
        topic: 'turkey',
        era: 'trottoman',
        year: 1526,
        eventId: 'tr-1526',
        headline: '莫哈奇之役，火槍砲兵稱雄',
        narration:
          '一五二六年，蘇萊曼一世率火槍砲兵大破匈牙利主力於莫哈奇，進軍中歐。奧斯曼軍之火器應用於此臻於極盛，中歐之局為之易色。',
      },
      {
        topic: 'india',
        era: 'inmughal',
        year: 1526,
        eventId: 'in-1526',
        headline: '帕尼帕特之役，蒙兀兒建國',
        narration:
          '一五二六年，巴布爾自喀布爾東下，帕尼帕特一役以寡擊眾，仆德里末朝洛迪，建蒙兀兒帝國。北印度之局為之易色。',
      },
      {
        topic: 'japan',
        era: 'sengoku',
        year: 1543,
        eventId: '1543-teppo',
        headline: '鐵砲傳入種子島',
        narration:
          '一五四三年，載葡萄牙人之漂流船至種子島，島主時堯買入火繩槍而求其射術。經堺、若狹、國友鍛冶仿造而速擴，戰國大名之兵器取得由領有轉為購買，戰道為之大變。',
      },
      {
        topic: 'china',
        era: 'yuanmingqing',
        year: 1592,
        eventId: 'ymq-1592',
        headline: '萬曆朝鮮之役',
        narration:
          '一五九二年，豐臣秀吉軍渡海入朝鮮，朝鮮速失漢城、平壤；明軍援朝，復平壤、開城，其後轉入議和。七年戰亂使朝鮮戶口、田地與寺社大損，壬辰倭亂之記憶影響其對後金與明之立場。',
      },
      {
        topic: 'malaysia',
        era: 'mycolonial',
        year: 1641,
        eventId: 'my-1641',
        headline: '荷人會柔佛取馬六甲',
        narration:
          '一六四一年，荷蘭東印度公司據巴達維亞，合柔佛與萬丹之眾，封海口、焚泊船、絕陸糧而攻其城堡，馬六甲遂陷。葡人百三十年之據於是而終，海峽之勢為之易色。',
      },
    ],
  },
  {
    id: 'ww2-pacific-and-asia-front',
    title: '二戰亞洲戰場全線：從盧溝橋、新加坡到菲律賓與沖繩',
    subtitle:
      '自盧溝橋事變而全面抗戰，經太平洋戰爭爆發、新加坡與巴丹相繼陷落，至英帕爾之敗與沖繩之戰：反法西斯戰線在東亞與東南亞之連動，其跡備見於此。',
    themeTag: '二次大戰時代',
    durationLabel: '6 站 · 緩讀約十二分鐘',
    stops: [
      {
        topic: 'japan',
        era: 'modern',
        year: 1937,
        eventId: 'mj-1937-full-war',
        headline: '盧溝橋事件到全面戰爭',
        narration:
          '一九三七年七月七日盧溝橋事件後戰事擴大：其後沿平漢、正太線攻勢，十一月佔太原；八月十三日上海事變，十二月十三日南京陷落。南京事件之遇難人數各方見解差距大，本條不寫具體數字。',
      },
      {
        topic: 'japan',
        era: 'modern',
        year: 1941,
        eventId: 'mj-1941-war-start',
        headline: '對美開戰與南方作戰',
        narration:
          '一九四一年，美英蘭對日石油禁運之後，日本決定開戰：十二月八日馬來半島上陸與菲律賓空襲，同日偷襲珍珠港。短期內佔領資源帶成功，惟對美國工業動員力之估計長期被批評為誤判。',
      },
      {
        topic: 'singapore',
        era: 'sgwwii',
        year: 1942,
        eventId: 'sg-1942',
        headline: '新加坡陷落',
        narration:
          '一九四二年二月，日軍進攻英屬新加坡，十五日英軍投降，島淪陷，日軍改稱新加坡為昭南島。淪陷期間，日軍對華人進行大規模審查與清洗，史稱肅清慘案，死難人數各方統計分歧甚大。',
      },
      {
        topic: 'philippines',
        era: 'phwar',
        year: 1942,
        eventId: 'ph-1942-bataan',
        headline: '巴丹半島淪陷',
        narration:
          '一九四二年四月九日，巴丹半島之美菲軍彈盡援絕，守將以眾降；降軍被迫陸行，轉戰於北方集中營，道斃者眾，是為巴丹行軍。群島之都相繼易手，美菲之守於是全挫。',
      },
      {
        topic: 'japan',
        era: 'modern',
        year: 1944,
        eventId: 'mj-1944-imphal-marianas',
        headline: '英帕爾失敗、馬里亞納失守',
        narration:
          '一九四四年，第15軍向英帕爾攻勢因兵站缺如潰退；六月馬里亞納海戰艦載機損失，塞班陷落，本土進入遠程轟炸範圍；十月萊特海戰後聯合艦隊名存實亡。',
      },
      {
        topic: 'japan',
        era: 'modern',
        year: 1945,
        eventId: 'mj-1945-okinawa',
        headline: '沖繩戰',
        narration:
          '一九四五年四月一日美軍登陸沖繩；第32軍向南退卻，六月組織戰鬥終止，七月以降在北部仍在抵抗。住民犧牲極大，犧牲人數只作推計、不寫定數。',
      },
    ],
  },
  {
    id: 'ancient-river-civilizations',
    title: '大河流域的早期國家：黃河、印度河、兩河與尼羅河',
    subtitle:
      '自上下埃及統一、蘇美爾城邦興起，經漢摩拉比一統兩河而頒成文法典，至武丁甲骨為商代政治之第一手記錄，孔雀王朝兼有恆河與印度河之域又別成一系：四大古文明在文字、法典與早期國家形態上之異同，其跡備見於此。',
    themeTag: '古典秩序之前夜',
    durationLabel: '5 站 · 緩讀約十分鐘',
    stops: [
      {
        topic: 'egypt',
        era: 'egpharaonic',
        year: -3100,
        eventId: 'eg1-m3100',
        headline: '上下埃及統一，第一王朝建立',
        narration:
          '約前三一〇〇年，南方君長兼併三角洲諸邦，定都白城孟菲斯，法老兼戴雙冠，確立延續三千年之中央統治體制。尼羅河河谷之國家由此肇基。',
      },
      {
        topic: 'iraq',
        era: 'iqmesopotamia',
        year: -3000,
        eventId: 'iq-m3000',
        headline: '蘇美爾早王朝，城邦興起',
        narration:
          '約前三〇〇〇年，下美索不達米亞進入早王朝時代，烏魯克、烏爾、拉格什、基什等城邦相繼興起，神廟成為經濟與祭祀中心，楔形文字漸用於行政記錄，蘇美爾城邦時代由此肇始。',
      },
      {
        topic: 'iraq',
        era: 'iqmesopotamia',
        year: -1760,
        eventId: 'iq-m1760',
        headline: '漢摩拉比統一兩河與頒布法典',
        narration:
          '約前一七六〇年前後，古巴比倫王漢摩拉比先後吞併拉爾薩、埃什努納與馬里，一統兩河沖積平原，並立玄武岩碑頒行成文法典，兩河之治於是壹於法。',
      },
      {
        topic: 'china',
        era: 'shang',
        year: -1250,
        eventId: 'shang-wuding',
        headline: '武丁與甲骨',
        narration:
          '商武丁時期卜辭數量最大，記祭祀、田獵、征伐方國（土方、羌方、人方）與婦好之事，是商代國家運作之第一手材料，亦中國同時代文字之起點。征伐有方向，沒有兵籍。',
      },
      {
        topic: 'india',
        era: 'inancient',
        year: -321,
        eventId: 'in-m321',
        headline: '旃陀羅笈多建孔雀王朝',
        narration:
          '前三二一年，旃陀羅笈多滅難陀王朝，都華氏城，孔雀王朝立，印度古代第一大帝國之基成於此。河谷諸國之治，至此而一。',
      },
    ],
  },
  {
    id: 'arab-conquest-to-abbasids',
    title: '阿拉伯崛起與阿拔斯帝國：從沙漠商旅到巴格達大城',
    subtitle:
      '自阿拉伯軍定埃及、薩珊波斯之亡，經大扎卜一戰而阿拔斯建國、曼蘇爾營巴格達圓城，至法蒂瑪營建開羅、塞爾柱入主安納托利亞：西亞北非政教秩序之重組，其跡備見於此。',
    themeTag: '伊斯蘭古典時代',
    durationLabel: '6 站 · 緩讀約十二分鐘',
    stops: [
      {
        topic: 'egypt',
        era: 'egislamic',
        year: 641,
        eventId: 'eg3-641',
        headline: '阿拉伯軍定埃及，福斯塔特建城',
        narration:
          '六四一年，阿姆魯・伊本・阿斯克巴比倫堡並與拜占庭簽約接收亞歷山大城，營建福斯塔特，埃及入伊斯蘭時代。沙漠之政權自此臨尼羅河。',
      },
      {
        topic: 'iran',
        era: 'irislamic',
        year: 651,
        eventId: 'ir-651',
        headline: '薩珊波斯滅亡與伊斯蘭化',
        narration:
          '薩珊末王伊嗣俟三世兵敗東退，並於木鹿遇害，阿拉伯哈里發平定伊朗高原，開啟波斯文明與伊斯蘭教交融之新紀元。',
      },
      {
        topic: 'iraq',
        era: 'iqabbasid',
        year: 750,
        eventId: 'iq-750',
        headline: '大扎卜之戰，阿拔斯建國',
        narration:
          '七五〇年，阿拔斯軍大破倭馬亞軍於大扎卜，麥爾萬二世東走被殺，阿布・阿拔斯即位於庫法，阿拔斯王朝立，兩河屬阿拔斯。',
      },
      {
        topic: 'iraq',
        era: 'iqabbasid',
        year: 762,
        eventId: 'iq-762',
        headline: '曼蘇爾營建巴格達城',
        narration:
          '七六二年，哈里發曼蘇爾擇定底格里斯河西岸動工營建巴格達圓城，四門通達四方，使兩河重躍歐亞政治與商貿之核心。',
      },
      {
        topic: 'egypt',
        era: 'egislamic',
        year: 969,
        eventId: 'eg3-969',
        headline: '法蒂瑪王朝征服埃及並營建開羅',
        narration:
          '九六九年，焦海爾率北非大軍接管福斯塔特，另築新都卡希拉城與艾資哈爾寺，開羅從此崛起為中世紀伊斯蘭第一大都會。',
      },
      {
        topic: 'turkey',
        era: 'trseljuk',
        year: 1071,
        eventId: 'tr-1071',
        headline: '曼齊刻爾特戰役',
        narration:
          '塞爾柱突厥軍於東安納托利亞重創拜占庭主力並生擒皇帝，開啟突厥部族大規模遷徙與魯姆蘇丹國建政之路。西亞之政教秩序於是再變。',
      },
    ],
  },
  {
    id: 'maritime-sea-thalassocracies',
    title: '南海海洋帝國：室利佛逝、滿者伯夷與馬六甲',
    subtitle:
      '自室利佛逝據海峽咽喉而興、朱羅艦隊遠征而霸權漸衰，經滿者伯夷建國於東爪哇、暹羅舟師來侵淡馬錫，至鄭和寶船與大帆船之貿易：海權與海峽貿易之興衰，其跡備見於此。',
    themeTag: '海洋貿易時代',
    durationLabel: '6 站 · 緩讀約十二分鐘',
    stops: [
      {
        topic: 'indonesia',
        era: 'idkingdoms',
        year: 683,
        eventId: 'id-683',
        headline: '室利佛逝崛起於巨港',
        narration:
          '六八三年，梵文碑刻《格度干武吉碑》出現，室利佛逝之名始見於史，據馬六甲海峽之咽喉而興。南海海道之勢，由此起。',
      },
      {
        topic: 'indonesia',
        era: 'idkingdoms',
        year: 1025,
        eventId: 'id-1025',
        headline: '朱羅艦隊遠征室利佛逝',
        narration:
          '一〇二五年，南印度朱羅王朝拉吉德拉一世遣艦隊越海遠征，攻取其於吉打、蘇門答臘與馬來半島之諸港，室利佛逝海上霸權由是而衰。',
      },
      {
        topic: 'indonesia',
        era: 'idkingdoms',
        year: 1293,
        eventId: 'id-1293',
        headline: '滿者伯夷建國',
        narration:
          '一二九三年，羅登·韋查耶卻元軍而定東爪哇，建滿者伯夷，後為群島最大之帝國。群島之政權重心自海峽移向東爪哇。',
      },
      {
        topic: 'singapore',
        era: 'sgtemasek',
        year: 1345,
        eventId: 'sg-1345',
        headline: '暹羅舟師來侵淡馬錫',
        narration:
          '約一三四五年，暹羅舟師七十餘艘來侵淡馬錫，環攻其城，約一月不克；淡馬錫閉門固守，後聞爪哇使臣且至，暹人解去。事見汪大淵《島夷誌略》。',
      },
      {
        topic: 'malaysia',
        era: 'mymalacca',
        year: 1409,
        eventId: 'my-1409',
        headline: '鄭和寶船至滿剌加',
        narration:
          '永樂之世，明官船屢至滿剌加，宣詔賜印，泊於港外之洲，築圍垣、立官廠、積糧貨以為後路；滿剌加之君隨船入朝，獻方物、受宴賚。自是絹布、瓷器、銅錢入其港，錫與胡椒隨船而北。',
      },
      {
        topic: 'philippines',
        era: 'phspanish',
        year: 1610,
        eventId: 'ph-1610',
        headline: '大帆船貿易臻於極盛',
        narration:
          '一六〇六年至一六一〇年間，大帆船之歲入三百萬披索以上，為史上之極盛。呂宋市易於是復盛，馬尼拉為群島與歐洲航路之樞。',
      },
    ],
  },
  {
    id: 'korean-peninsula-crossroads',
    title: '朝鮮半島的千年中樞：三國鼎立、高麗抗蒙與朝鮮壬辰',
    subtitle:
      '自朱蒙建高句麗於卒本川、薩水之役破隋軍，經高麗移御江華以抗蒙古，至朝鮮開國定都漢陽、壬辰倭亂而明師來援：東北亞地緣樞紐之承壓與自立，其跡備見於此。',
    themeTag: '半島時代',
    durationLabel: '5 站 · 緩讀約十分鐘',
    stops: [
      {
        topic: 'korea',
        era: 'koancient',
        year: -37,
        eventId: 'ko-m37',
        headline: '朱蒙建高句麗',
        narration:
          '據《三國史記》之傳統記載：北扶餘王子朱蒙善騎射，為諸臣所忌，遂南奔至卒本川，依大川自固，築城郭，國號高句麗，王姓高氏。其國據遼東之東北、鴨綠上游之山地。',
      },
      {
        topic: 'korea',
        era: 'koancient',
        year: 612,
        eventId: 'ko-612',
        headline: '薩水之役，乙支文德破隋軍',
        narration:
          '六一二年，隋帝第一次東征，九軍三十萬五千渡遼，圍平壤不克。高句麗大臣乙支文德數詐降以疲隋軍，宇文述之軍半濟薩水而遭四面鈔擊，諸軍俱潰，還至遼東唯二千七百人。',
      },
      {
        topic: 'korea',
        era: 'kogoryeo',
        year: 1231,
        eventId: 'ko-1231',
        headline: '蒙古入侵，高麗移御江華',
        narration:
          '蒙古以殺使問罪，撒禮塔率兵拔義州、下西京。執國政之崔瑀決計移御江華，依山城海島相持。蒙古許和而還，崔瑀不從，其後蒙兵疊入，干戈三十年不息。',
      },
      {
        topic: 'korea',
        era: 'kojoseon',
        year: 1392,
        eventId: 'ko-1392',
        headline: '朝鮮開國，定都漢陽',
        narration:
          '李成桂受高麗恭讓王之禪，改國號朝鮮，請命於明；定都漢陽，行科田法，革寺社之田，定六曹之制，性理之學定為官學。',
      },
      {
        topic: 'korea',
        era: 'kojoseon',
        year: 1592,
        eventId: 'ko-1592',
        headline: '壬辰倭亂：倭軍入犯與明師來援',
        narration:
          '豐臣秀吉索假道不得，四月發兵自釜山浦登陸，十日陷漢陽，宣祖北幸義州乞師。明以宋應昌經略、李如松提遼騎入朝，克平壤；李舜臣以舟師扼海南水道，倭糧道中斷。兵連七年，三國之運皆移於此役。',
      },
    ],
  },
  {
    id: 'persia-from-achaemenids-to-qajar',
    title: '波斯高原的帝國輪迴：阿契美尼德、薩珊、薩非與立憲',
    subtitle:
      '自居魯士建阿契美尼德、大流士刻貝希斯敦銘文，經高加米拉而王統遂絕、薩珊虜羅馬皇帝，至薩非定什葉派國教、卡扎爾立憲而開議院：波斯政制與文化傳統之延續，其跡備見於此。',
    themeTag: '波斯時代',
    durationLabel: '6 站 · 緩讀約十二分鐘',
    stops: [
      {
        topic: 'iran',
        era: 'irpersia',
        year: -550,
        eventId: 'ir-m550',
        headline: '居魯士大帝建阿契美尼德帝國',
        narration:
          '安善王居魯士二世推翻米底宗主並整合伊朗高原，繼而西併呂底亞與巴比倫，締造橫跨西亞的首個波斯大帝國。',
      },
      {
        topic: 'iran',
        era: 'irpersia',
        year: -522,
        eventId: 'ir-m522',
        headline: '大流士一世即位與貝希斯敦銘文',
        narration:
          '大流士於宮廷動盪中登基並平息九方叛變，在貝希斯敦刻立三語紀功銘文，確立行省總督與御道制度。王統之制由此起。',
      },
      {
        topic: 'iran',
        era: 'irpersia',
        year: -331,
        eventId: 'ir-m331',
        headline: '高加米拉戰役與波斯帝國覆亡',
        narration:
          '馬其頓王亞歷山大在兩河上游平原擊破大流士三世大軍，隨後入主蘇薩與波斯波利斯，終結阿契美尼德統治。',
      },
      {
        topic: 'iran',
        era: 'irpersia',
        year: 260,
        eventId: 'ir-260',
        headline: '沙普爾一世虜羅馬皇帝瓦勒良',
        narration:
          '二六〇年，薩珊王沙普爾一世於美索不達米亞北境虜羅馬皇帝瓦勒良，羅馬東境大震，薩珊西向開邊至於極盛。',
      },
      {
        topic: 'iran',
        era: 'irsafavid',
        year: 1501,
        eventId: 'ir-1501',
        headline: '伊斯瑪儀一世大不里士建薩非王朝',
        narration:
          '薩非教團領袖伊斯瑪儀擊敗白羊王朝並於大不里士稱王，確立十二伊瑪目什葉派國教，重塑近代伊朗版圖與認同。',
      },
      {
        topic: 'iran',
        era: 'irsafavid',
        year: 1906,
        eventId: 'ir-1906',
        headline: '伊朗立憲革命與首屆議會',
        narration:
          '巴扎商人、什葉派宗教學者與知識分子發起全國立憲抗爭，迫使卡扎爾王室頒布《伊朗立憲憲法》並召開國民議會。千年帝制之波斯，至此一變而為立憲。',
      },
    ],
  },
  {
    id: 'anatolia-imperial-bridge',
    title: '安納托利亞千年橋樑：赫梯、拜占庭、奧斯曼與現代土耳其',
    subtitle:
      '自赫梯肇基哈圖沙、埃赫和約為現存最早之對等條約，經君士坦丁定都拜占庭、塞爾柱自伊朗高原入主，至穆罕默德二世攻克君士坦丁堡、共和國成立：歐亞陸橋上多帝國遞嬗與共和國重建，其跡備見於此。',
    themeTag: '陸橋時代',
    durationLabel: '6 站 · 緩讀約十二分鐘',
    stops: [
      {
        topic: 'turkey',
        era: 'trancient',
        year: -1600,
        eventId: 'tr-m1600',
        headline: '赫梯古王國肇基，定都哈圖沙',
        narration:
          '約前十六世紀，哈圖沙之王拉庫巴一世兼併四鄰，建赫梯古王國；其子征服尼沙，王業漸盛，是為安納托利亞中部強權之始。',
      },
      {
        topic: 'turkey',
        era: 'trancient',
        year: -1259,
        eventId: 'tr-m1259',
        headline: '埃赫和約締結',
        narration:
          '約前十二五九年，赫梯大王哈圖西里三世與拉美西斯二世締結成文和約，鐫諸銀板，為人類歷史現存最早之對等條約。赫梯與埃及自此割據而定。',
      },
      {
        topic: 'turkey',
        era: 'trancient',
        year: 330,
        eventId: 'tr-330',
        headline: '君士坦丁大帝定都君士坦丁堡',
        narration:
          '羅馬重新一統後，君士坦丁於歐亞海峽畔擴建古港拜占庭為新帝都，確立東羅馬千年政經核心地位。',
      },
      {
        topic: 'turkey',
        era: 'trseljuk',
        year: 1071,
        eventId: 'tr-1071',
        headline: '曼齊刻爾特戰役與塞爾柱入主安納托利亞',
        narration:
          '塞爾柱突厥軍於東安納托利亞重創拜占庭主力並生擒皇帝，開啟突厥部族大規模遷徙與魯姆蘇丹國建政之路。其源出中亞，經伊朗高原而西來。',
      },
      {
        topic: 'turkey',
        era: 'trottoman',
        year: 1453,
        eventId: 'tr-1453',
        headline: '穆罕默德二世攻克君士坦丁堡',
        narration:
          '奧斯曼運用巨砲轟城並奇襲金角灣，攻陷博斯普魯斯千年古城並定為新都，終結東羅馬法統。',
      },
      {
        topic: 'turkey',
        era: 'trrepublic',
        year: 1923,
        eventId: 'tr-1923',
        headline: '洛桑條約與土耳其共和國成立',
        narration:
          '獨立戰爭獲勝後，安卡拉外交代表迫使協約國簽署對等和約確認主權，十月宣告廢除舊制並建立現代共和國。千年橋樑之運，至此別開新局。',
      },
    ],
  },
  {
    id: 'indian-subcontinent-empires',
    title: '南亞次大陸的統分之局：孔雀、莫臥兒、英屬與現代印度',
    subtitle:
      '自旃陀羅笈多建孔雀王朝、阿育王遣使遠及伊蘭，經巴布爾建蒙兀兒帝國、印度民族起義而英室親治，至食鹽進軍與印巴分治：南亞帝國統一、殖民與分治之長線演變，其跡備見於此。',
    themeTag: '次大陸時代',
    durationLabel: '6 站 · 緩讀約十二分鐘',
    stops: [
      {
        topic: 'india',
        era: 'inancient',
        year: -321,
        eventId: 'in-m321',
        headline: '旃陀羅笈多建立孔雀王朝',
        narration:
          '前三二一年，旃陀羅笈多滅難陀王朝，都華氏城，孔雀王朝立，印度古代第一大帝國之基成於此。',
      },
      {
        topic: 'india',
        era: 'inancient',
        year: -245,
        eventId: 'in-m245',
        headline: '阿育王遣使弘法，遠及伊蘭',
        narration:
          '前二四五年前後，阿育王遣使四出弘法，北及伊蘭諸國，南踰海嶼；摩崖法敕所被，四方皆稟王之化。南亞與西亞、南洋之往來，自此而通。',
      },
      {
        topic: 'india',
        era: 'inmughal',
        year: 1526,
        eventId: 'in-1526',
        headline: '第一次帕尼帕特戰役與巴布爾建蒙兀兒帝國',
        narration:
          '巴布爾自中亞細亞南下，於第一次帕尼帕特戰役大勝蘇丹軍，建蒙兀兒帝國於德里。波斯系之政制與文化遂入主南亞。',
      },
      {
        topic: 'india',
        era: 'inbritish',
        year: 1857,
        eventId: 'in-1857',
        headline: '印度民族起義',
        narration:
          '密拉特兵變蔓延全印；平定後王室廢公司，改由總督直接管治。東印度公司之治遂終，英室親治印度始於此。',
      },
      {
        topic: 'india',
        era: 'inbritish',
        year: 1930,
        eventId: 'in-1930',
        headline: '食鹽進軍',
        narration:
          '甘地步行至德地拾鹽，非暴力不合作席捲全國。獨立之運由此起。',
      },
      {
        topic: 'india',
        era: 'inmodern',
        year: 1947,
        eventId: 'in-1947',
        headline: '印巴分治',
        narration:
          '蒙巴頓計畫剖分印度；印、巴兩自治領相繼獨立，數百萬人口遷徙。次大陸之統分之局，成於此役。',
      },
    ],
  },
  {
    id: 'nile-crossroads-pharaohs-to-suez',
    title: '尼羅河的文明與要衝：法老、托勒密、馬穆魯克與蘇伊士',
    subtitle:
      '自上下埃及統一、卡迭石之役與赫梯結和，經托勒密稱王而亞歷山大崛起、馬穆魯克建國而卻十字軍與蒙古，至奧斯曼併埃、蘇伊士運河通航：紅海與地中海樞紐之千年變局，其跡備見於此。',
    themeTag: '尼羅河時代',
    durationLabel: '6 站 · 緩讀約十二分鐘',
    stops: [
      {
        topic: 'egypt',
        era: 'egpharaonic',
        year: -3100,
        eventId: 'eg1-m3100',
        headline: '上下埃及統一，第一王朝建立',
        narration:
          '約前三一〇〇年，上下埃及統一，第一王朝建立，法老時代由此起。尼羅河之恩澤與王權相輔，河之南北遂為一國。',
      },
      {
        topic: 'egypt',
        era: 'egpharaonic',
        year: -1274,
        eventId: 'eg1-m1274',
        headline: '卡迭石戰役與埃及—赫梯和約',
        narration:
          '前一二七四年，新王國軍團北上敘利亞與赫梯激戰於奧龍特斯河畔，戰局僵持數載後終促成史上最早留存條文的雙邊國際和約。埃及與兩河古國之爭，至此以條約定。',
      },
      {
        topic: 'egypt',
        era: 'egptolemaic',
        year: -305,
        eventId: 'eg2-m305',
        headline: '托勒密一世稱王，托勒密王朝肇立',
        narration:
          '前三〇五年，托勒密一世稱王，托勒密王朝肇立，都亞歷山大城。希臘化之文明遂駐於尼羅河口。',
      },
      {
        topic: 'egypt',
        era: 'egislamic',
        year: 1250,
        eventId: 'eg3-1250',
        headline: '馬穆魯克蘇丹國建立',
        narration:
          '一二五〇年，埃及巴哈里馬穆魯克軍刺殺阿尤布蘇丹土蘭沙阿，馬穆魯克蘇丹國建立。此後百餘年間，埃及屢敗十字軍與蒙古軍。',
      },
      {
        topic: 'egypt',
        era: 'egislamic',
        year: 1517,
        eventId: 'eg3-1517',
        headline: '奧斯曼蘇丹塞利姆一世滅馬穆魯克',
        narration:
          '一五一七年，奧斯曼大軍挾火槍火砲於里達尼亞擊潰末代馬穆魯克軍並佔領開羅，埃及改制為帝國行省並歲納貢糧。',
      },
      {
        topic: 'egypt',
        era: 'egmodern',
        year: 1869,
        eventId: 'eg4-1869',
        headline: '蘇伊士運河正式通航',
        narration:
          '一八六九年，貫通地中海與紅海的蘇伊士運河盛大啟航，改寫歐亞海運格局，卻亦因外債沉重引來英國購股與軍事佔領。河之樞紐，再啟風波。',
      },
    ],
  },
  {
    id: 'red-river-and-champa-frontiers',
    title: '紅河三角洲與南進之路：越南獨立、陳朝抗蒙與阮朝一統',
    subtitle:
      '自徵氏姊妹起兵、吳權沈樁白藤江破南漢，經陳興道三破蒙元、占城遂絕而南疆一統，至阮福映復國改元嘉隆、八月革命而阮統遂絕：中南半島東岸政權之成形與獨立，其跡備見於此。',
    themeTag: '中南半島時代',
    durationLabel: '6 站 · 緩讀約十二分鐘',
    stops: [
      {
        topic: 'vietnam',
        era: 'vnnorth',
        year: 40,
        eventId: 'vn-40',
        headline: '徵氏姊妹起兵，郡縣六十餘城響應',
        narration:
          '建武十六年，麊泠縣雒越之女徵側與其妹徵貳起兵，攻沒麊泠，九真、日南、合浦之里響應，下郡縣六十餘城，徵側自稱女王。嶺南郡縣之治，第一次全面動搖於此。',
      },
      {
        topic: 'vietnam',
        era: 'vnnorth',
        year: 938,
        eventId: 'vn-938',
        headline: '吳權沈樁白藤江，破南漢舟師',
        narration:
          '天福三年冬，南漢帝遣其子耀與程寶督樓船浮海來伐，乘潮入白藤江。吳權度潮汐之候，伐木為樁而傅以鐵，沈之江中，伏舟於兩岸蘆蕩，以精兵挑之而佯北；南漢軍進而不能退。千年州郡之治，自此獨立。',
      },
      {
        topic: 'vietnam',
        era: 'vndynasty',
        year: 1288,
        eventId: 'vn-1288',
        headline: '陳興道沈樁白藤江，破蒙元舟師',
        narration:
          '元師三度南來，皆以暑雨瘴癘與糧道遼遠為患。第三次以鎮南王統水陸之師，舟師自欽、廉浮海轉糧，以白藤江為門戶。陳興道總督諸軍，伐木為樁、包以鐵而沈之江中，伏舟師步卒於兩岸蘆蕩之間。',
      },
      {
        topic: 'vietnam',
        era: 'vndynasty',
        year: 1697,
        eventId: 'vn-1697',
        headline: '占城遂絕：殘疆盡入於南',
        narration:
          '占城與黎氏世競，地日蹙而勢日卑，累世稱臣受封而已。至是歲阮主之師盡取其國之殘疆，占城之祀遂絕，自是南海之北岸一統於南主之世守。',
      },
      {
        topic: 'vietnam',
        era: 'vnnguyen',
        year: 1802,
        eventId: 'vn-1802',
        headline: '阮福映復國，改元嘉隆',
        narration:
          '阮福映者阮主之裔，收嘉定之眾，得海上之船與華商之財，屯田於水真臘之故土，結暹羅而自重。水師循海而北，西山之眾崩散；一八〇二年五月入昇龍，改元嘉隆，南北歸於一。',
      },
      {
        topic: 'vietnam',
        era: 'vnnguyen',
        year: 1945,
        eventId: 'vn-1945',
        headline: '八月革命與《獨立宣言》',
        narration:
          '一九四五年北圻大饑，凍餓死者以百萬計。八月十五日日本降，十六日總起義之令下：十九日河內之民入城，保大退位而交其寶劍寶璽，阮氏之統遂絕。紅河三角洲之政權，至此別開新頁。',
      },
    ],
  },
  {
    id: 'irrawaddy-and-mekong-rivalries',
    title: '伊洛瓦底與湄公河的王權競逐：緬甸、泰國與柬埔寨',
    subtitle:
      '自阿奴律陀即蒲甘王位、蘇利耶跋摩二世建吳哥窟，經素可泰脫吳哥自立、大城陷於貢榜，至卻克里定都曼谷、柬埔寨一九五三年獨立：中南半島內陸強權之此消彼長，其跡備見於此。',
    themeTag: '中南半島時代',
    durationLabel: '6 站 · 緩讀約十二分鐘',
    stops: [
      {
        topic: 'myanmar',
        era: 'mmpagan',
        year: 1044,
        eventId: 'mm-1044',
        headline: '阿奴律陀即位，蒲甘王朝建立',
        narration:
          '一〇四四年，阿奴律陀即蒲甘王位。王朝之立，不特在兵力，尤在王之志向：內整其眾，外結好鄰邦，統一伊洛瓦底流域之基業，於此暗定。',
      },
      {
        topic: 'cambodia',
        era: 'khangkor',
        year: 1113,
        eventId: 'kh-1113',
        headline: '傾國之力建吳哥窟',
        narration:
          '十二世紀初，吳哥王朝國王蘇利耶跋摩二世遷都吳哥，奉毗濕奴派，傾全國之力建吳哥窟。婆羅門主祭司設計太廟，歷時約三十年而成，為世界上最大的神廟。',
      },
      {
        topic: 'thailand',
        era: 'thsukhothai',
        year: 1238,
        eventId: 'th-1238',
        headline: '素可泰立國，脫吳哥自立',
        narration:
          '昭披耶河上游之泰語頭人邦克蘭考與耀國底之帕鑾結約，合力逐走高棉留守之官將，據素可泰之城。邦克蘭考自立為王，號室利·因陀羅鐵，後世視為帕鑾王朝之祖。',
      },
      {
        topic: 'thailand',
        era: 'thayutthaya',
        year: 1767,
        eventId: 'th-1767',
        headline: '貢榜破大城，阿瑜陀耶之國亡',
        narration:
          '貢榜之兵分兩道入，北道取蘭納與上游諸城，南道掠地峽之港，歲末皆至大城之下，築長壘以絕出入，鑿壕引水以斷其援。城中不得樵採，米價騰踊，疫癘大作，一七六七年四月城陷，都城凡四百一十六年而為灰燼。',
      },
      {
        topic: 'thailand',
        era: 'thchakri',
        year: 1782,
        eventId: 'th-1782',
        headline: '卻克里代吞武里，定都曼谷',
        narration:
          '吞武里之君以軍功立國而刑賞過峻，疑獄既起，京師之眾不自保。大將昭披耶·卻克里統東方之師，聞變自柬埔寨引師而東，京師官民開門迎之，旋廢故君而立新朝，是為拉瑪一世。',
      },
      {
        topic: 'cambodia',
        era: 'khmodern',
        year: 1953,
        eventId: 'kh-1953',
        headline: '柬埔寨王國獨立',
        narration:
          '一九五三年三月，西哈努克親赴法國遊說，與法員談判，備嘗艱阻。旋而警察與司法、軍隊相繼交接，同年十一月九日，新生之柬埔寨王國成立；西哈努克被尊為獨立之父。湄公河之國，重啟新頁。',
      },
    ],
  },
  {
    id: 'philippine-galleon-to-republic',
    title: '群島與大帆船貿易：菲律賓從西屬馬尼拉到獨立建國',
    subtitle:
      '自萊加斯皮建馬尼拉城、大帆船貿易臻於極盛，經卡蒂普南起義、卡維特宣告獨立，至萊特還島、第三共和國成立：太平洋西緣群島之跨洋連結與民族獨立，其跡備見於此。',
    themeTag: '群島時代',
    durationLabel: '6 站 · 緩讀約十二分鐘',
    stops: [
      {
        topic: 'philippines',
        era: 'phspanish',
        year: 1571,
        eventId: 'ph-1571',
        headline: '萊加斯皮建馬尼拉城，菲律賓治所北移',
        narration:
          '一五七一年，萊加斯皮自宿霧北上，入馬尼拉灣，經東度調停之王介言，據其地而建城。華商與土人之徙至者日眾，菲律賓之治所遂由宿霧移至馬尼拉。',
      },
      {
        topic: 'philippines',
        era: 'phspanish',
        year: 1610,
        eventId: 'ph-1610',
        headline: '大帆船貿易臻於極盛，歲入三百萬披索以上',
        narration:
          '一六〇三年事定之後，西人安集存者，許如舊貿易；一六〇四年，至呂宋之華商得舍於城內，市易復盛。一六〇六至一六一〇年間，大帆船之歲入三百萬披索以上，為史上之極盛。',
      },
      {
        topic: 'philippines',
        era: 'phrevolution',
        year: 1896,
        eventId: 'ph-1896',
        headline: '卡蒂普南起義，群島革命之發難',
        narration:
          '一八九六年，秘密會社卡蒂普南會眾鼓譟於馬尼拉北郊，呂宋北部之民多響應。義軍以竹槍之屬當新式火器，轉戰經年而敗，先驅黎剎死於是年十二月。役雖敗，菲律賓之民族主義由此而興。',
      },
      {
        topic: 'philippines',
        era: 'phrevolution',
        year: 1898,
        eventId: 'ph-1898',
        headline: '卡維特宣告獨立，菲律賓共和國建',
        narration:
          '一八九八年六月十二日，阿奎納多於甲米地卡維特宣告獨立，菲律賓第一共和國於是而建。其冬西班牙與美國議和，以群島轉屬美國，共和國之見擯由此而始。',
      },
      {
        topic: 'philippines',
        era: 'phwar',
        year: 1944,
        eventId: 'ph-1944',
        headline: '盟軍還島登陸萊特，國名復揚於其土',
        narration:
          '一九四四年十月二十日，盟軍大舉登陸萊特島，麥克阿瑟還島之諾由此而踐。其後數日，大海戰作於萊特海面，日本海軍主力由此不振。自治邦之府隨軍還島，菲律賓之收復由此而始。',
      },
      {
        topic: 'philippines',
        era: 'phmodern',
        year: 1946,
        eventId: 'ph-1946',
        headline: '菲律賓獨立，第三共和國成立',
        narration:
          '一九四六年七月四日，菲律賓群島脫離美屬，第三共和國成立，羅哈斯就任總統。群島之治，至此別開新頁。',
      },
    ],
  },
  {
    id: 'cold-war-and-nonaligned-asia',
    title: '冷戰與不結盟運動下的亞洲新秩序',
    subtitle:
      '自印巴分治、新中國立國、印尼移交主權，經朝鮮停戰、埃及革命、日內瓦之約，至萬隆會議而亞非自建聲價：冷戰格局中的亞洲道路，其跡備見於此。',
    themeTag: '冷戰時代',
    durationLabel: '7 站 · 緩讀約十三分鐘',
    stops: [
      {
        topic: 'india',
        era: 'inmodern',
        year: 1947,
        eventId: 'in-1947',
        headline: '印巴分治',
        narration:
          '一九四七年，蒙巴頓計畫剖分印度；印、巴兩自治領相繼獨立，數百萬人口遷徙。次大陸之區畫，由此一改。',
      },
      {
        topic: 'china',
        era: 'prc',
        year: 1949,
        eventId: 'prc-1949',
        headline: '中華人民共和國成立',
        narration:
          '一九四九年九月中國人民政治協商會議第一屆全體會議在北平開會，通過《共同綱領》與中央人民政府組織法；十月一日中央人民政府在北京宣告成立。《共同綱領》為臨時憲法。',
      },
      {
        topic: 'indonesia',
        era: 'idindependence',
        year: 1949,
        eventId: 'id-1949',
        headline: '圓桌會議移交主權',
        narration:
          '五年之戰後，海牙圓桌會議通過臨時憲法，荷蘭宣佈放棄管治權；一九四九年十二月二十七日移交主權，蘇卡諾就首任總統。',
      },
      {
        topic: 'korea',
        era: 'komodern',
        year: 1950,
        eventId: 'ko-1950',
        headline: '朝鮮戰爭：三八線之戰與停戰',
        narration:
          '六月二十五日人民軍越線南進，國軍退守釜山環形陣地；九月仁川登陸切斷後路，十月聯軍北抵鴨綠江，志願軍入朝反推，漢城兩度易手。一九五一年夏戰線復歸三八線附近，一九五三年七月停戰於板門店。',
      },
      {
        topic: 'egypt',
        era: 'egmodern',
        year: 1952,
        eventId: 'eg4-1952',
        headline: '自由軍官革命，赫迪夫時代終',
        narration:
          '一九五二年七月，納賽爾為首之自由軍官組織發動政變推翻法魯克國王，赫迪夫埃及與運河時代因以終。',
      },
      {
        topic: 'vietnam',
        era: 'vnmodern',
        year: 1954,
        eventId: 'vn-1954',
        headline: '奠邊府之陷與日內瓦之約',
        narration:
          '抗法之戰既歷八年。一九五三年法軍以空降之師據奠邊府，越軍圍此地而漸進，五月七日陷芒清之指揮所，法軍之將被俘。七月二十一日日內瓦定約：停戰，以北緯十七度線附近之臨時軍事分界線為南北撤軍之區。',
      },
      {
        topic: 'india',
        era: 'inmodern',
        year: 1955,
        eventId: 'in-1955',
        headline: '第一次亞非會議（萬隆會議）',
        narration:
          '一九五五年四月亞非二十有九國會於印尼萬隆，印度以尼赫魯為團長與會，通過十項原則。亞非之國遂於強權之間自建聲價。',
      },
    ],
  },
  {
    id: 'reform-and-modernization-asia',
    title: '十九至二十世紀亞洲自強與現代化浪潮',
    subtitle:
      '自埃及阿里之改革、中國總理衙門之設，經日本明治維新之始、暹羅五世之政，至伊朗立憲、土耳其建國與中國戊戌變法：列強壓力下的制度轉型，其跡備見於此。',
    themeTag: '自強時代',
    durationLabel: '7 站 · 緩讀約十三分鐘',
    stops: [
      {
        topic: 'egypt',
        era: 'egmodern',
        year: 1805,
        eventId: 'eg4-1805',
        headline: '穆罕默德・阿里總督現代化改革',
        narration:
          '一八〇五年，穆罕默德・阿里出任埃及總督，掃除馬穆魯克舊閥，興辦新軍、水利、長絨棉專賣與專科學院，近代國家之基石由是而定。',
      },
      {
        topic: 'china',
        era: 'yuanmingqing',
        year: 1861,
        eventId: 'ymq-1861-zongli',
        headline: '總理衙門之設',
        narration:
          '咸豐十年十二月，恭親王奕訢奏設總理各國事務衙門，以親王領之，為常設涉外中樞。洋務之政，於是有所專責。',
      },
      {
        topic: 'japan',
        era: 'modern',
        year: 1868,
        eventId: 'mj-1868-boshin',
        headline: '戊辰戰爭與新政府軍編成',
        narration:
          '鳥羽伏見之戰之後，新政府以薩摩、長州為核心編成陸軍，設東征大總督府，向江戶、奧羽、北海道推進；箱館戰爭以五稜郭陷落終結，是明治維新的最後一役。',
      },
      {
        topic: 'thailand',
        era: 'thchakri',
        year: 1868,
        eventId: 'th-1868',
        headline: '蒙固王歿而五世嗣位：攝政主國之局',
        narration:
          '蒙固王中年出寺，習西人算學測地與語言，又遣使觀外洋法度，為新政立其端；本年崩。朱拉隆功以十五歲嗣位，是為拉瑪五世，親政而後廢食邑之分散而給官俸，分置各部，核田賦人役之籍，廢奴隸之制。',
      },
      {
        topic: 'iran',
        era: 'irsafavid',
        year: 1906,
        eventId: 'ir-1906',
        headline: '伊朗立憲革命與首屆議會',
        narration:
          '巴扎商人、什葉派宗教學者與知識分子發起全國立憲抗爭，迫使卡扎爾王室頒布《伊朗立憲憲法》並召開國民議會。',
      },
      {
        topic: 'turkey',
        era: 'trrepublic',
        year: 1923,
        eventId: 'tr-1923',
        headline: '洛桑條約與土耳其共和國成立',
        narration:
          '獨立戰爭獲勝後，安卡拉外交代表迫使協約國簽署對等和約確認主權，十月宣告廢除舊制並建立現代共和國。',
      },
      {
        topic: 'china',
        era: 'yuanmingqing',
        year: 1898,
        eventId: 'ymq-1898-wuxu',
        headline: '戊戌政變（詔定國是至九月訓政）',
        narration:
          '光緒二十四年四月詔定國是，百餘日間詔旨屢下；八月初六日皇太后復垂簾訓政，新政多廢，譚嗣同等六人就誅。變法之業，至此而敗。',
      },
    ],
  },
  {
    id: 'rome-to-renaissance-europe',
    title: '羅馬遺產與歐洲文藝復興：從帝國到城邦',
    subtitle:
      '從西羅馬滅亡、卡佩王統與神聖羅馬帝國，到伊比利亞收復與義大利城邦均勢，呈現西歐古典傳統與近代轉折。',
    themeTag: '古典傳統與文藝復興',
    durationLabel: '6 站 · 緩讀約十二分鐘',
    stops: [
      {
        topic: 'italy',
        era: 'itrome',
        year: 476,
        eventId: 'it-476',
        headline: '西羅馬帝國滅亡',
        narration:
          '駐義日耳曼傭兵首領奧多亞塞攻入拉韋納，廢黜末代皇帝羅慕路斯並奉還皇權徽章予東羅馬。',
      },
      {
        topic: 'france',
        era: 'frmedieval',
        year: 987,
        eventId: 'fr-987',
        headline: '卡佩王朝之始',
        narration:
          '加洛林末王路易五歿而無嗣，貴族乃推舉卡佩為王，卡佩王朝由此起；王領域雖狹，父子相承之統既立，法蘭西王統遂綿綿…',
      },
      {
        topic: 'germany',
        era: 'dehre',
        year: 962,
        eventId: 'de-962',
        headline: '鄂圖一世羅馬加冕',
        narration:
          '薩克森君主擊退遊牧威脅後南下義大利，獲教宗授予皇冠，開創德意志帝國八百餘年歷史法統。',
      },
      {
        topic: 'spain',
        era: 'esreconquista',
        year: 711,
        eventId: 'es-711',
        headline: '倭馬亞軍渡海入伊比利亞',
        narration:
          '北非倭馬亞軍團跨海登陸並在瓜達萊特大敗西哥德王軍，半島多數城鎮隨即納入安達盧斯統轄。',
      },
      {
        topic: 'italy',
        era: 'itrenaissance',
        year: 1454,
        eventId: 'it-1454',
        headline: '《洛迪和約》義大利城邦均勢',
        narration:
          '米蘭與威尼斯於洛迪停戰並擴大為五強同盟，首創常駐大使外交，開啟四十載相對昇平。',
      },
      {
        topic: 'italy',
        era: 'itrenaissance',
        year: 1527,
        eventId: 'it-1527',
        headline: '羅馬之劫與文藝復興轉折',
        narration:
          '欠餉的神聖羅馬帝國傭兵破城洗劫羅馬並圍困教宗，重創文藝復興盛世並確立西班牙霸權。',
      },
    ],
  },
  {
    id: 'atlantic-empires-and-reformation',
    title: '大西洋海權與宗教改革：從地中海轉向大西洋',
    subtitle:
      '串聯宗教改革、荷蘭獨立戰爭與黃金時代、英國憲政演進，以及西荷英法的海上競逐。',
    themeTag: '大西洋時代',
    durationLabel: '7 站 · 緩讀約十四分鐘',
    stops: [
      {
        topic: 'germany',
        era: 'dehre',
        year: 1517,
        eventId: 'de-1517',
        headline: '馬丁・路德《九十五條論綱》與宗教改革',
        narration:
          '一五一七年，馬丁・路德刊出九十五條論綱，指摘贖罪券與教會主張，宗教改革由此展開。此後主張與帝國權威之爭擴及德意志諸邦，歐洲宗教與政局同受其影響。',
      },
      {
        topic: 'netherlands',
        era: 'nlrevolt',
        year: 1568,
        eventId: 'nl-1568',
        headline: '八十年戰爭爆發與海利格萊之役',
        narration:
          '一五六八年，尼德蘭起義與西班牙之間的八十年戰爭爆發，海利格萊之役成為戰事開端。戰事延續，荷蘭獨立戰爭與歐洲列強之間的較量同步推進。',
      },
      {
        topic: 'spain',
        era: 'esempire',
        year: 1588,
        eventId: 'es-1588',
        headline: '無敵艦隊遠征英格蘭受挫',
        narration:
          '一五八八年，西班牙無敵艦隊遠征英格蘭而受挫，海上霸權之爭再見轉折。英西之戰隨後持續，大西洋沿岸的軍事與貿易競逐更加激烈。',
      },
      {
        topic: 'france',
        era: 'frbourbon',
        year: 1598,
        eventId: 'fr-1598',
        headline: '亨利四世頒布《南特敕令》',
        narration:
          '一五九八年，亨利四世頒布南特敕令，為法蘭西宗教戰爭尋求和緩。敕令之後，胡格諾武裝力量與王權之間的關係仍在調整，宗教與國家秩序同受影響。',
      },
      {
        topic: 'netherlands',
        era: 'nlgolden',
        year: 1648,
        eventId: 'nl-1648',
        headline: '《明斯特和約》・西班牙認共和國獨立',
        narration:
          '一六四八年，明斯特和約簽署，西班牙承認荷蘭共和國獨立。八十年戰爭由此收束，聯省共和國的主權獲確認，其海上貿易與金融實力亦進一步擴展。',
      },
      {
        topic: 'netherlands',
        era: 'nlgolden',
        year: 1667,
        eventId: 'nl-1667',
        headline: '奇襲梅德韋：艦隊焚毀英軍座艦',
        narration:
          '一六六七年，荷蘭艦隊奇襲梅德韋，焚毀英軍座艦，英荷戰爭中的海上競逐再現勝負。此役顯示聯省共和國的水師與補給能力，也令英國海防壓力加劇。',
      },
      {
        topic: 'uk',
        era: 'uktudor',
        year: 1688,
        eventId: 'uk-1688',
        headline: '光榮革命與《權利法案》確立君主立憲',
        narration:
          '一六八八年，光榮革命爆發，威廉三世入主英格蘭，《權利法案》確立君主立憲之基。王權與國會之間的關係由此重新調整，英國憲政演進邁出關鍵一步。',
      },
    ],
  },
  {
    id: 'napoleon-to-1848-europe',
    title: '革命、復辟與民族統合：從法國到一八四八',
    subtitle:
      '從法國大革命與拿破崙戰爭、維也納體系，到比利時獨立、德義統一前夜與荷蘭憲政變局，對照十九世紀歐洲秩序重塑。',
    themeTag: '十九世紀歐洲秩序',
    durationLabel: '7 站 · 緩讀約十四分鐘',
    stops: [
      {
        topic: 'france',
        era: 'frrevolution',
        year: 1789,
        eventId: 'fr-1789',
        headline: '巴士底獄陷落與人權宣言',
        narration:
          '一七八九年，巴黎武裝民眾攻破巴士底獄，國民議會同時廢除領主封建特權並頒行《人權和公民權宣言》。法國大革命由此震動全歐，現代民主憲政的開端也由此展開。',
      },
      {
        topic: 'france',
        era: 'frrevolution',
        year: 1804,
        eventId: 'fr-1804',
        headline: '拿破崙加冕稱帝與民法典',
        narration:
          '一八〇四年，第一執政拿破崙以《法國民法典》固化財產與公民平等原則，同年冬於聖母院加冕稱帝。第一帝國由此開啟，拿破崙也以軍威改造歐洲版圖。',
      },
      {
        topic: 'france',
        era: 'frrevolution',
        year: 1815,
        eventId: 'fr-1815',
        headline: '百日復位與滑鐵盧之敗',
        narration:
          '一八一五年，拿破崙自厄爾巴逃出、復位百日，卒敗於滑鐵盧並再行退位。維也納會議因而重新分劃歐陸之局，拿破崙戰爭也以失敗收束。',
      },
      {
        topic: 'germany',
        era: 'deprussia',
        year: 1815,
        eventId: 'de-1815',
        headline: '維也納會議與德意志邦聯',
        narration:
          '拿破崙敗後，列強於維也納會議重組歐洲，德意志諸邦結為邦聯並由奧地利主持。普奧爭霸之局由此成形，維也納體系也成為十九世紀歐洲秩序的基礎。',
      },
      {
        topic: 'belgium',
        era: 'berevolution',
        year: 1830,
        eventId: 'be-1830',
        headline: '比利時革命與獨立建國',
        narration:
          '一八三〇年，布魯塞爾市民與義勇軍擊退荷蘭軍隊，比利時革命宣告脫離荷蘭並制訂立憲憲法。比利時獨立建國由此展開，低地的政治版圖也隨之改寫。',
      },
      {
        topic: 'italy',
        era: 'itrisorgimento',
        year: 1848,
        eventId: 'it-1848',
        headline: '義大利革命與薩丁尼亞憲法',
        narration:
          '一八四八年，革命風暴席捲全義，薩丁尼亞頒布《阿爾貝托憲法》並領導抗奧戰爭。戰後獨守立憲成為統一核心，德義統一前夜的民族與憲政訴求亦見於此。',
      },
      {
        topic: 'netherlands',
        era: 'nlkingdom',
        year: 1848,
        eventId: 'nl-1848',
        headline: '托爾貝克修憲與議會內閣制',
        narration:
          '一八四八年，歐洲革命風暴之下，威廉二世果斷讓步，托爾貝克修憲確立大臣責任制與直選國會。荷蘭和平步入君主立憲時代，王權與國會的關係再次調整。',
      },
    ],
  },
  {
    id: 'eastern-europe-and-steppe-frontiers',
    title: '東歐諸邦與歐亞草原邊疆：定居王國與草原帝國',
    subtitle:
      '從基輔羅斯與蒙古西征、皮雅斯特與波蘭立陶宛聯邦，到哥薩克與多瑙河公國，呈現東歐定居王國與草原及帝國邊疆的互動。',
    themeTag: '東歐與草原邊疆',
    durationLabel: '8 站 · 緩讀約十六分鐘',
    stops: [
      {
        topic: 'poland',
        era: 'plpiast',
        year: 966,
        eventId: 'pl-966',
        headline: '梅什科一世受洗與波蘭建國',
        narration:
          '九六六年，皮雅斯特大公梅什科一世迎娶波希米亞公主並率宮廷歸信羅馬天主教，波蘭建國史頁由此開啟。此後波蘭納入拉丁基督教文明，與東歐各邦的政治與宗教關係同受影響。',
      },
      {
        topic: 'ukraine',
        era: 'uakyivan',
        year: 988,
        eventId: 'ua-988',
        headline: '弗拉基米爾大公推行羅斯受洗',
        narration:
          '九八八年，基輔聯姻拜占庭皇室，弗拉基米爾大公於第聶伯河為軍民施洗，羅斯受洗由此推行。東正教國教地位與斯拉夫書寫傳統也於此奠立。',
      },
      {
        topic: 'mongolia',
        era: 'mnempire',
        year: 1206,
        eventId: 'mn-1206',
        headline: '鐵木真統一草原與成吉思汗即位',
        narration:
          '一二〇六年，鐵木真並諸部、會忽鄰勒台於怯綠連河之源，即成吉思汗位並建大蒙古國。草原諸部由此統合，西征與邊疆互動的新階段亦隨之展開。',
      },
      {
        topic: 'ukraine',
        era: 'uakyivan',
        year: 1240,
        eventId: 'ua-1240',
        headline: '蒙古攻陷基輔與王統承續',
        narration:
          '一二四〇年，拔都西征軍轟破基輔城垣並焚毀古都，羅斯故土由此步入分流。西烏克蘭由加利西亞王公接續王統，定居王國與草原帝國的邊疆關係也因此改寫。',
      },
      {
        topic: 'romania',
        era: 'roprincipalities',
        year: 1330,
        eventId: 'ro-1330',
        headline: '波薩達之役與瓦拉幾亞自樹',
        narration:
          '一三三〇年，瓦拉幾亞大公巴沙布一世於波薩達之役大破匈牙利軍，公國由此脫離匈王宗主而自樹。巴沙布王朝之基也於此確立，多瑙河公國的自主道路隨之推進。',
      },
      {
        topic: 'poland',
        era: 'plcommonwealth',
        year: 1569,
        eventId: 'pl-1569',
        headline: '盧布林聯合與波蘭立陶宛聯邦',
        narration:
          '一五六九年，波蘭與立陶宛於盧布林合為聯邦，共戴一君而內政法令各保留。波蘭立陶宛聯邦由此成立，東歐定居王國與邊疆勢力的互動也進入新階段。',
      },
      {
        topic: 'ukraine',
        era: 'uacossack',
        year: 1648,
        eventId: 'ua-1648',
        headline: '赫梅利尼茨基起義與哥薩克酋長國',
        narration:
          '一六四八年，札波羅熱軍團聯合克里米亞騎兵連挫波蘭王軍，赫梅利尼茨基起義與哥薩克酋長國建立由此展開。第聶伯中游的軍團自治政體也進駐基輔，邊疆政權形塑隨之加深。',
      },
      {
        topic: 'romania',
        era: 'rokingdom',
        year: 1859,
        eventId: 'ro-1859',
        headline: '庫扎雙重當選與兩公國聯合',
        narration:
          '一八五九年，摩爾達維亞與瓦拉幾亞議會先後推舉亞歷山德魯・約安・庫扎為大公，兩公國聯合由此促成。現代羅馬尼亞國家也於此誕生，多瑙河公國的統合歷程邁出關鍵一步。',
      },
    ],
  },
  {
    id: 'americas-ancient-to-independence',
    title: '美洲古文明至獨立浪潮：從帝國領地到諸共和國',
    subtitle:
      '串聯阿茲特克與印加帝國、殖民總督區建制與十九世紀拉丁美洲獨立運動，對照西葡美洲由帝國領地走向諸共和國與帝國的歷程。',
    themeTag: '美洲帝國與獨立',
    durationLabel: '9 站 · 緩讀約十八分鐘',
    stops: [
      {
        topic: 'mexico',
        era: 'mxmesoamerica',
        year: 1428,
        eventId: 'mx-1428',
        headline: '阿茲特克三方同盟崛起',
        narration:
          '一四二八年，特諾奇蒂特蘭、特斯科科與特拉科潘聯手擊滅舊霸主阿斯卡波察爾科，阿茲特克三方同盟由此崛起。橫跨墨西哥谷地的貢賦帝國格局也於此開啟。',
      },
      {
        topic: 'peru',
        era: 'peinca',
        year: 1438,
        eventId: 'pe-1438',
        headline: '帕查庫特克改革與印加擴張',
        narration:
          '一四三八年，庫斯科王子帕查庫特克擊潰昌卡聯軍並即位改制，創設四方大區與米塔勞役等制度。印加帝國隨之橫掃安第斯，安第斯高原的政治版圖也隨之擴大。',
      },
      {
        topic: 'mexico',
        era: 'mxnewspain',
        year: 1535,
        eventId: 'mx-1535',
        headline: '新西班牙總督轄區與銀礦經濟',
        narration:
          '一五三五年，西班牙王室派駐總督，新西班牙總督轄區建立文官架構。隨後中北部大型銀礦與汞齊提煉興起，白銀貿易也貫通歐亞美。',
      },
      {
        topic: 'peru',
        era: 'peviceroyalty',
        year: 1542,
        eventId: 'pe-1542',
        headline: '秘魯總督轄區與利馬中樞',
        narration:
          '一五四二年，西班牙國王頒行《印度新法》並創設秘魯總督轄區，以利馬為南美軍政與白銀貿易中心。殖民秩序由此收編，安第斯與沿海地區的統治體系也隨之整合。',
      },
      {
        topic: 'colombia',
        era: 'cocolonial',
        year: 1717,
        eventId: 'co-1717',
        headline: '新格拉納達總督轄區設立',
        narration:
          '一七一七年，波旁王室自秘魯總督轄區析出南美洲北部諸省，新格拉納達總督轄區設立並定都波哥大。加勒比海防、財政統攝與邊疆治理因此獲得強化。',
      },
      {
        topic: 'venezuela',
        era: 'vebolivar',
        year: 1811,
        eventId: 've-1811',
        headline: '七月五日委內瑞拉獨立宣言',
        narration:
          '一八一一年，委內瑞拉國民議會決議與馬德里決裂，七月五日獨立宣言頒行並確立第一共和國。西語美洲的獨立運動由此邁出關鍵一步。',
      },
      {
        topic: 'argentina',
        era: 'arindependence',
        year: 1816,
        eventId: 'ar-1816',
        headline: '圖庫曼國會宣告獨立',
        narration:
          '一八一六年，西北內陸議會集結聯省代表於圖庫曼國會，簽署建國文書並正式斷絕與伊比利王室的從屬關係。藍白國旗與主權邦國的法理地位也於此確立。',
      },
      {
        topic: 'colombia',
        era: 'cograncolombia',
        year: 1819,
        eventId: 'co-1819',
        headline: '博亞卡戰役與大哥倫比亞成立',
        narration:
          '一八一九年，玻利瓦爾與桑坦德爾率解放軍翻越皮斯巴山口，於博亞卡橋擊潰西班牙主力並解放波哥大。大哥倫比亞共和國由此締造，北安第斯的獨立歷程也隨之推進。',
      },
      {
        topic: 'brazil',
        era: 'brempire',
        year: 1822,
        eventId: 'br-1822',
        headline: '伊皮蘭加呼聲與巴西獨立建國',
        narration:
          '一八二二年，佩德羅親王抗拒葡萄牙議會復辟殖民舊制，於聖保羅伊皮蘭加河畔宣告獨立並登基稱帝。巴西由此獨立建國，帝國體制也隨之確立。',
      },
    ],
  },
  {
    id: 'north-atlantic-and-modern-americas',
    title: '北美聯邦與近代美洲變局：從獨立到民主制度',
    subtitle:
      '串聯美國獨立與內戰、加拿大聯邦自治、墨西哥革命與巴西阿根廷近代國家轉型，呈現西半球制度演進與跨洲連結。',
    themeTag: '近代美洲制度',
    durationLabel: '8 站 · 緩讀約十六分鐘',
    stops: [
      {
        topic: 'usa',
        era: 'uscolonial',
        year: 1776,
        eventId: 'us-1776',
        headline: '《獨立宣言》與美國獨立戰爭',
        narration:
          '一七七六年，北美十三州抗議重稅並爆發武裝衝突，費城大陸會議宣讀《獨立宣言》，決意擺脫王室統治。美國獨立戰爭由此展開，北美的政治秩序也隨之改寫。',
      },
      {
        topic: 'argentina',
        era: 'arbuilding',
        year: 1853,
        eventId: 'ar-1853',
        headline: '《一八五三年憲法》與聯邦共和制',
        narration:
          '一八五三年，聖菲全國代表借鏡美洲憲政典範，頒布《一八五三年憲法》，明定三權分立與聯邦共和制。開放內河航運、廣納歐洲移民的現代化立國綱領也於此確立。',
      },
      {
        topic: 'usa',
        era: 'uscivilwar',
        year: 1865,
        eventId: 'us-1865',
        headline: '阿波馬托克斯降約與內戰落幕',
        narration:
          '一八六五年，南軍統帥李於阿波馬托克斯向格蘭特簽訂降約，美國內戰落幕。聯邦獲存，美利堅聯盟國由此而亡，重建與國家統一的課題隨之推進。',
      },
      {
        topic: 'canada',
        era: 'caconfed',
        year: 1867,
        eventId: 'ca-1867',
        headline: '《英屬北美法案》與加拿大聯邦',
        narration:
          '一八六七年，四個英屬北美省份經夏洛特敦與魁北克協商，依《英屬北美法案》組成加拿大自治領。中央權威與省域分治兼具的議會聯邦由此建立。',
      },
      {
        topic: 'brazil',
        era: 'brempire',
        year: 1888,
        eventId: 'br-1888',
        headline: '《黃金法》與奴隸制廢除',
        narration:
          '一八八八年，攝政公主伊莎貝爾簽署《黃金法》及相關法令，無條件解放全國殘餘奴隸。西半球最後的蓄奴制度由此結束，巴西社會與勞動關係也隨之轉變。',
      },
      {
        topic: 'brazil',
        era: 'brrepublic',
        year: 1889,
        eventId: 'br-1889',
        headline: '巴西共和國成立與聯邦總統制',
        narration:
          '一八八九年，陸軍元帥豐塞卡發動政變終結帝制，巴西共和國成立並採聯邦總統制。隨後聖保羅與米納斯兩州的咖啡牛奶政治也形塑了中央政權的輪替格局。',
      },
      {
        topic: 'mexico',
        era: 'mxrevolution',
        year: 1910,
        eventId: 'mxr-1910',
        headline: '墨西哥革命爆發',
        narration:
          '一九一〇年，狄亞斯獨裁三十餘年後，馬德羅發布《聖路易斯波托西計畫》號召起義，北部與南方農民軍群起。墨西哥革命由此爆發，專制統治與社會訴求的矛盾也隨之表面化。',
      },
      {
        topic: 'argentina',
        era: 'arbuilding',
        year: 1912,
        eventId: 'ar-1912',
        headline: '《薩恩斯・佩尼亞法》與普遍秘密投票',
        narration:
          '一九一二年，阿根廷推動選舉革新，以兵役冊杜絕舞弊並落實無記名義務投票。普遍秘密投票與在野保障由此確立，和平的大眾政黨輪替時代也隨之開啟。',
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