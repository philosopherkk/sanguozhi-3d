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