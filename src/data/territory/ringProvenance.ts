/**
 * 手維登記表（本 repo 無生成腳本，本檔就是唯一資料來源）。登記每一條 ERA_RINGS 環編號的實際依據。
 * 新增環編號時在本檔加一條登記即可（kind 五級見下），audit:ranges 規則 17 以本檔為準。
 * 目的：把「示意」拆成可稽核的等級，讓疆域幾何的改進可以被逐環驗收。
 * approx 一律 true，直到 plate-traced／gis-import 的 GeoJSON 取代座標。
 */

export type RingKind =
  | 'modern-province-proxy'
  | 'natural-border'
  | 'schematic-box'
  | 'text-derived'
  | 'plate-traced'
  | 'gis-import'

export interface RingProvenance {
  /** 這條環實際代表什麼 */
  basis: string
  /** 點名依據（《》或『』內的書名、政書、圖幅名） */
  source: string
  /** 該環所假定的政區制度；無制度則 '無' */
  institution: string
  kind: RingKind
  approx: true
}

export const RING_PROVENANCE: Record<string, RingProvenance> = {
  hlj: { basis: '黑龍江：山川形勢——北循黑龍江・烏蘇里江江道（咸豐《璦琿條約》《中俄北京條約》所定江界）、西循大興安嶺主脊、南循松花江嫩江平原分水、東循烏蘇里江，非當時政區', source: '自然界示意（《璦琿條約》《中俄北京條約》江道；大興安嶺山脊）；非譚圖圖幅；通說整理，非逐字引文', institution: '無', kind: 'natural-border', approx: true },
  jl: { basis: '吉林：山川形勢——北循松花江谷地、西循大興安嶺東麓分界、南循鴨綠江源・長白山脊、東循圖們江上游分水（白城一帶屬科爾沁草原歸草原環），約當民國東三省界，非當時政區', source: '自然界示意（《中華民國史·地理志》吉林省；松花江・長白山脊）；非譚圖圖幅；通說整理，非逐字引文', institution: '無', kind: 'natural-border', approx: true },
  ln: { basis: '遼寧：民國東三省界，非當時政區', source: '現代行政界（民國東三省界）；非譚圖圖幅', institution: '無', kind: 'modern-province-proxy', approx: true },
  rehe: { basis: '熱河：南界燕山長城（古北口—喜峰口）、北包昭烏達卓索頓兩盟、東及努魯兒虎山之示意，近民國熱河省界（1928 始設）而非當時政區', source: '自然界與蒙盟地望示意（《讀史方輿紀要》古北口喜峰口；民國熱河省界參照）；非譚圖圖幅；通說整理，非逐字引文', institution: '無', kind: 'natural-border', approx: true },
  zhili: { basis: '直隸：清直隸省界，西界太行主脊—山西界（廣靈・陽高屬山西大同府不屬直），非當時政區', source: '現代行政界（清直隸省界）；非譚圖圖幅', institution: '無', kind: 'modern-province-proxy', approx: true },
  youyun: { basis: '幽薊（古）：北界燕山主脊（居庸・古北口・山海關在內）、西界太行—恒山主脊（蔚州不屬，恒山以東廣靈・靈丘屬代／雁門不屬幽）、南界拒馬河唐河低線（保定・天津不屬）、東循灤河下游至海，非圖幅矢量化', source: '《書·禹貢》幽州；《漢書·地理志》；山川形勢示意；通說整理，非逐字引文', institution: '無', kind: 'text-derived', approx: true },
  shandong: { basis: '山東：現代山東省界，非當時政區', source: '現代行政界（現代山東省界）；非譚圖圖幅', institution: '無', kind: 'modern-province-proxy', approx: true },
  henan: { basis: '河南：現代河南省界，非當時政區', source: '現代行政界（現代河南省界）；非譚圖圖幅', institution: '無', kind: 'modern-province-proxy', approx: true },
  shanxi: { basis: '山西：西北南三面阻河（大河府谷—壺口—龍門—潼關）、東界太行主脊（恒山以東廣靈・陽高屬代／雁門在內）之示意自然界，非當時政區', source: '自然界示意（《書·禹貢》冀河地勢參《讀史方輿紀要》）；非譚圖圖幅；通說整理，非逐字引文', institution: '無', kind: 'natural-border', approx: true },
  shaanxi: { basis: '陝西：北界長城（定邊—神木）、東界循河（府谷—壺口—龍門—潼關）、南界秦嶺巴山、西界秦嶺隴山分水（天水・固原・慶陽不屬）之示意自然界，非當時政區', source: '自然界示意（《書·禹貢》荊岐之域參《讀史方輿紀要·陝西》）；非譚圖圖幅；通說整理，非逐字引文', institution: '無', kind: 'natural-border', approx: true },
  yanan: { basis: '陝西北部（延安）：北界長城、東界黃河、西界子午嶺之示意自然界，非當時政區', source: '自然界示意（《讀史方輿紀要·延安府》）；非譚圖圖幅；通說整理，非逐字引文', institution: '無', kind: 'natural-border', approx: true },
  gansu: { basis: '甘肅：現代甘肅省界，非當時政區', source: '現代行政界（現代甘肅省界）；非譚圖圖幅', institution: '無', kind: 'modern-province-proxy', approx: true },
  ningxia: { basis: '寧夏：大河河套東岸灌溉平原（銀川—石嘴山—吳忠—中衛）與六盤山通道（固原）之自然界，西抵賀蘭山、東界大河、南抵六盤山，非當時政區', source: '自然界示意（《讀史方輿紀要·陝西》銀夏川山川形勢）；非譚圖圖幅；通說整理，非逐字引文', institution: '無', kind: 'natural-border', approx: true },
  qinghai: { basis: '青海：現代青海省界，非當時政區', source: '現代行政界（現代青海省界）；非譚圖圖幅', institution: '無', kind: 'modern-province-proxy', approx: true },
  xinjiang: { basis: '新疆：現代新疆維吾爾自治區界，非當時政區', source: '現代行政界（現代新疆維吾爾自治區界）；非譚圖圖幅', institution: '無', kind: 'modern-province-proxy', approx: true },
  tibet: { basis: '青藏高原本體：北界崑崙山至阿尼瑪卿山循柴達木盆地南緣（格爾木不屬）、東界巴顏喀山東麓橫斷山分水（昌都・玉樹在內，康定不屬）、南界喜馬拉雅山、西界喀喇崑崙，高原自然區示意，非歷代行政界', source: '自然界示意（《讀史方輿紀要·西藏》山川形勢）；非譚圖圖幅；通說整理，非逐字引文', institution: '無', kind: 'natural-border', approx: true },
  sichuan: { basis: '四川：山川形勢之自然界——北界米倉山大巴山（廣元在內）、東界峽口（奉節—萬州）、南沿雲貴高原北緣（遵義外）、西沿龍門山斷裂帶（德陽雅安外），非當時政區', source: '自然界示意（《讀史方輿紀要·四川》山川形勢）；非譚圖圖幅；通說整理，非逐字引文', institution: '無', kind: 'natural-border', approx: true },
  yunnan: { basis: '雲南：現代雲南省界，非當時政區', source: '現代行政界（現代雲南省界）；非譚圖圖幅', institution: '無', kind: 'modern-province-proxy', approx: true },
  guizhou: { basis: '貴州：山川形勢之自然界——北界赤水河桐梓河（赤水・桐梓在內，瀘州・武隆不屬）、東北萬山武陵山山脊（銅仁在內，懷化不屬）、南界南盤江紅水河（興義在內）、西界北盤江威寧高原（昆明・曲靖不屬），非當時政區', source: '自然界示意（《讀史方輿紀要·貴州》山川形勢）；非譚圖圖幅；通說整理，非逐字引文', institution: '無', kind: 'natural-border', approx: true },
  guangxi: { basis: '廣西：現代廣西省界，非當時政區', source: '現代行政界（現代廣西省界）；非譚圖圖幅', institution: '無', kind: 'modern-province-proxy', approx: true },
  guangdong: { basis: '廣東：現代廣東省界，非當時政區', source: '現代行政界（現代廣東省界）；非譚圖圖幅', institution: '無', kind: 'modern-province-proxy', approx: true },
  hunan: { basis: '湖南：現代湖南省界，非當時政區', source: '現代行政界（現代湖南省界）；非譚圖圖幅', institution: '無', kind: 'modern-province-proxy', approx: true },
  hubei: { basis: '湖北：現代湖北省界，非當時政區', source: '現代行政界（現代湖北省界）；非譚圖圖幅', institution: '無', kind: 'modern-province-proxy', approx: true },
  jiangxi: { basis: '江西：鄱陽湖盆地山川形勢之自然界——北界大江、西界羅霄山脈東麓、南界大庾嶺、東界武夷山（饒州—上饒—景德鎮在內，衢州外），非當時政區', source: '自然界示意（《讀史方輿紀要·江西》山川形勢）；非譚圖圖幅；通說整理，非逐字引文', institution: '無', kind: 'natural-border', approx: true },
  anhui_n: { basis: '皖北（淮北）：南界淮河道（阜陽—蚌埠）、北界廢黃河道（碭山—通灣）、東繞天長（高郵不屬）之山川形勢示意，非當時政區', source: '自然界示意（淮河—廢黃河河道形勢參《讀史方輿紀要》）；非譚圖圖幅；通說整理，非逐字引文', institution: '無', kind: 'natural-border', approx: true },
  anhui_s: { basis: '皖南：北界淮河道、西越大別山、南界大鄣山—天目山（婺源・開化在內，景德鎮不屬）、東循皖蘇界（六合・和縣屬蘇不屬）之山川形勢示意，非當時政區', source: '自然界示意（大別山—大鄣山山脊形勢參《讀史方輿紀要》）；非譚圖圖幅；通說整理，非逐字引文', institution: '無', kind: 'natural-border', approx: true },
  jiangsu_n: { basis: '江蘇北部（淮海）：現代江蘇省界之半，西界循皖蘇界——天長・滁州屬皖（界在天長以東），高郵湖西岸以東屬蘇，非當時政區', source: '現代行政界（現代江蘇省界之半）；非譚圖圖幅', institution: '無', kind: 'modern-province-proxy', approx: true },
  jiangsu_s: { basis: '江蘇南部（江南）：現代江蘇省界之半，西界循皖蘇界——馬鞍山・蕪湖屬皖（界在和縣—江寧間，六合在內），非當時政區', source: '現代行政界（現代江蘇省界之半）；非譚圖圖幅', institution: '無', kind: 'modern-province-proxy', approx: true },
  zhejiang_n: { basis: '浙江北部：現代浙江省界之半，非當時政區', source: '現代行政界（現代浙江省界之半）；非譚圖圖幅', institution: '無', kind: 'modern-province-proxy', approx: true },
  zhejiang_s: { basis: '浙江南部（溫台處）：現代浙江省界之半，西界循武夷山—仙霞嶺之閩贛・閩浙界（開化・常山在內，徽州在皖界一側），非當時政區', source: '現代行政界（現代浙江省界之半）；非譚圖圖幅', institution: '無', kind: 'modern-province-proxy', approx: true },
  fujian: { basis: '福建：現代福建省界，非當時政區', source: '現代行政界（現代福建省界）；非譚圖圖幅', institution: '無', kind: 'modern-province-proxy', approx: true },
  chahar: { basis: '察哈爾：山川形勢——南循長城（獨石口—商都—興和）、北循陰山北麓—黑山弧（與漠北環南界相接），陽高・天鎮適當界線，非當時政區', source: '自然界示意（長城線・陰山山麓；民國察哈爾省大勢）；非譚圖圖幅', institution: '無', kind: 'natural-border', approx: true },
  suiyuan: { basis: '綏遠：山川形勢——陰山（大青山—灰騰山）中橫，西南循黃河大彎北岸，南循長城—五加河一線，非當時政區', source: '自然界示意（黃河河套・陰山・長城線；民國綏遠省大勢）；非譚圖圖幅', institution: '無', kind: 'natural-border', approx: true },
  neimeng_w: { basis: '內蒙西部：山川形勢——東界賀蘭山—陰山西段，南界龍首山—合黎山—馬鬃山北麓，北至戈壁東緣，非當時政區', source: '自然界示意（賀蘭山・馬鬃山・戈壁東緣）；非譚圖圖幅', institution: '無', kind: 'natural-border', approx: true },
  steppe: { basis: '草原地帶：依文獻地望的手繪區——南界以陰山・黑山・大興安嶺西麓弧為分界（呼和浩特・包頭在陰山以南不屬，朝陽不屬），非圖幅矢量化', source: '《史記·匈奴列傳》；非編戶地帶；通說整理，非逐字引文', institution: '無', kind: 'text-derived', approx: true },
  yiluo: { basis: '伊洛盆地：依文獻地望的手繪區，非圖幅矢量化', source: '地理范圍；金文與《左傳》地望；通說整理，非逐字引文', institution: '無', kind: 'text-derived', approx: true },
  shang_yin: { basis: '商（殷墟期）：依文獻地望的手繪區，非圖幅矢量化', source: '《史記·殷本紀》世系與殷墟出土範圍；通說整理，非逐字引文', institution: '無', kind: 'text-derived', approx: true },
  zhou_wei: { basis: '西周王畿：依文獻地望的手繪區，非圖幅矢量化', source: '《詩·大雅》《逸周書》系；西周金文分布；通說整理，非逐字引文', institution: '無', kind: 'text-derived', approx: true },
  zhou_luoyi: { basis: '成周洛邑王畿：北阻大河（孟津）、東界虎牢、南界闕塞嵩高、西及新安之手繪區，非圖幅矢量化', source: '《書·洛誥》《書·召誥》卜澗水東瀍水西大意；何尊「宅茲中國」；通說整理，非逐字引文', institution: '無', kind: 'text-derived', approx: true },
  linzi: { basis: '齊都臨淄：依文獻地望的手繪區，非圖幅矢量化', source: '《史記·齊太公世家》；齊故城考古；通說整理，非逐字引文', institution: '無', kind: 'text-derived', approx: true },
  qi: { basis: '齊（春秋）：依文獻地望的手繪區，非圖幅矢量化', source: '《左傳》《國語·齊語》地望；通說整理，非逐字引文', institution: '無', kind: 'text-derived', approx: true },
  lu: { basis: '魯（春秋）：泰山之陽、汶泗之野、東及費南及鄒滕之手繪區，非圖幅矢量化', source: '《左傳》《國語·魯語》地望（「費」「鄒」見《左傳》《孟子》）；通說整理，非逐字引文', institution: '無', kind: 'text-derived', approx: true },
  yan_early: { basis: '燕（早期）：依文獻地望的手繪區，非圖幅矢量化', source: '《史記·燕世家》；克罍等金文；通說整理，非逐字引文', institution: '無', kind: 'text-derived', approx: true },
  chu_early: { basis: '楚（早期）：依文獻地望的手繪區，非圖幅矢量化', source: '《史記·楚世家》；荊山一帶；通說整理，非逐字引文', institution: '無', kind: 'text-derived', approx: true },
  jin_quwo: { basis: '晉（曲沃）：依文獻地望的手繪區，非圖幅矢量化', source: '《左傳》曲沃一系；天馬—曲村考古；通說整理，非逐字引文', institution: '無', kind: 'text-derived', approx: true },
  qin_guanzhong: { basis: '秦（關中）：南界秦嶺主脊（商洛在上洛山間不屬）、北界渭北台地南麓、東界大河河口（潼關在內）、西界隴山（寶雞在內，隴縣不屬）', source: '《史記·秦本紀》；雍、咸陽地望；山川形勢示意；通說整理，非逐字引文', institution: '無', kind: 'natural-border', approx: true },
  hanzhong: { basis: '漢中：山川形勢——北界秦嶺主脊（子午・老子嶺，西鄉在秦嶺山谷不屬）、南界大巴山北麓（勉縣—沔水谷）、西高田峪・青木川、東城固河口', source: '《書·禹貢》；《史記·高祖本紀》；秦嶺・大巴山形勢示意；通說整理，非逐字引文', institution: '無', kind: 'natural-border', approx: true },
  wu_delta: { basis: '吳（太湖）：依文獻地望的手繪區，非圖幅矢量化', source: '《史記·吳太伯世家》；《越絕書》；通說整理，非逐字引文', institution: '無', kind: 'text-derived', approx: true },
  yue_zhe: { basis: '越（浙江）：依文獻地望的手繪區，非圖幅矢量化', source: '《史記·越王句踐世家》；通說整理，非逐字引文', institution: '無', kind: 'text-derived', approx: true },
  han_state: { basis: '韓（戰國・徙都新鄭前）：豫中陽翟（今禹州）一帶手繪區，非圖幅矢量化；韓故國（陝南韓城）與徙都後之新鄭皆不在此環', source: '《史記·韓世家》「九年，鄭圍我陽翟」「二年，滅鄭，因徙都鄭」（Wikisource 可逐字比對）；陽翟即今禹州係通說', institution: '無', kind: 'text-derived', approx: true },
  wei_daliang: { basis: '魏（大梁）：依文獻地望的手繪區，非圖幅矢量化', source: '《史記·魏世家》；《戰國策》；通說整理，非逐字引文', institution: '無', kind: 'text-derived', approx: true },
  wei_hedong: { basis: '魏（河東）：依文獻地望的手繪區，非圖幅矢量化', source: '《史記·魏世家》；安邑地望；通說整理，非逐字引文', institution: '無', kind: 'text-derived', approx: true },
  zhao_handan: { basis: '趙（邯鄲）：依文獻地望的手繪區，非圖幅矢量化', source: '《史記·趙世家》；通說整理，非逐字引文', institution: '無', kind: 'text-derived', approx: true },
  zhao_dai: { basis: '趙（代）：依文獻地望的手繪區，非圖幅矢量化', source: '《史記·趙世家》；趙北邊；通說整理，非逐字引文', institution: '無', kind: 'text-derived', approx: true },
  longxi: { basis: '隴西：山川形勢——渭水上游谷地，西界鳥鼠山—洮河（臨洮以東），東界隴山（與關中分界），北界屈吳山—祖厲河', source: '《史記·秦本紀》；《漢書·地理志》隴西郡；隴山・渭水形勢示意；通說整理，非逐字引文', institution: '郡', kind: 'natural-border', approx: true },
  xia_yin: { basis: '夏—銀（定難軍，後西夏）：銀、夏、綏、宥、靜五州地之框，陝北無定河—大理河流域，依文獻地望的手繪區，非圖幅矢量化；舊登記「夏（二里頭期）」係誤標（環名「夏」指夏州，與二里頭無關；伊洛夏周核心見 yiluo 環）', source: '《宋史·夏國傳》「唐末，拓跋思恭鎮夏州，統銀、夏、綏、宥、靜五州地」（逐字核對）；環界北界毛烏素沙地南緣、南界無定河—大理河；通說整理，非逐字引文', institution: '無', kind: 'text-derived', approx: true },
  hexie: { basis: '河西走廊：山川形勢——北界馬鬃山—合黎山北麓，南界祁連山主嶺（門源・西寧不屬），東端至烏鞘嶺（蘭州不屬）', source: '《史記·大宛列傳》；漢四郡設後；祁連・合黎山形勢示意；通說整理，非逐字引文', institution: '郡', kind: 'natural-border', approx: true },
  jingnan: { basis: '荊南（南郡地）：山川形勢——北界武當山餘脈・荊北崗地南緣（襄樊不在內），東南海界華容—洞庭湖港（岳陽在湖之南屬長沙）', source: '《漢書·地理志》南郡；江陵・華容地望；崗地・湖港形勢示意；通說整理，非逐字引文', institution: '郡', kind: 'natural-border', approx: true },
  annam: { basis: '日南以南：依文獻地望的手繪區，非圖幅矢量化', source: '《漢書·地理志》；《後漢書·馬援傳》；通說整理，非逐字引文', institution: '郡', kind: 'text-derived', approx: true },
  goryeo: { basis: '高麗（918–1392）半島本領：北以鴨綠江與遼金為界，義州（保州）一帶北岸屬遼；依文獻地望的手繪區，非圖幅矢量化', source: '《高麗史·地理志》；《遼史·聖宗紀》保州之爭；《金史·地理志》；通說整理，非逐字引文', institution: '無', kind: 'text-derived', approx: true },
  daiyue: { basis: '安南（大越）：968 丁氏立國、1054 李氏改號大越、1225 陳氏代之；北包廣源、順州（高平）兩屬之地，南以橫山為 1069 年前占城界，西界山僚示意上限；依文獻地望的手繪區，非圖幅矢量化', source: '《宋史·交阯傳》；《大越史記全書·外紀》；《宋史·占城傳》；通說整理，非逐字引文', institution: '無', kind: 'text-derived', approx: true },
  tang_anbei: { basis: '安北都護府：山川形勢——南界陰山—黑山與漠南相接，西南循阿爾泰山東麓，北貝加爾湖（小海）以南，東大興安嶺', source: '《舊唐書・突厥傳》《資治通鑑》貞觀四年定突厥；《舊唐書·地理志》《唐會要》安北；山川草原大勢示意；通說整理，非逐字引文', institution: '羈縻', kind: 'natural-border', approx: true },
  tang_beiting: { basis: '北庭都護府：山川形勢——北界阿爾泰山（科布多・烏列蓋在嶺北不屬），南界天山主嶺，東伊州界，西額爾齊斯河上游', source: '《舊唐書·地理志》《新唐書·地理志》北庭都護府；阿爾泰・天山形勢示意；通說整理，非逐字引文', institution: '羈縻', kind: 'natural-border', approx: true },
  tang_anxi: { basis: '安西都護府：山川形勢——北界天山南麓（碎葉・龜茲・于闐・疏勒四鎮），南界崑崙—阿爾金山主嶺（吐谷渾・吐蕃界），西蔥嶺東麓，東樓蘭—且末', source: '《舊唐書·地理志》《新唐書·西域傳》；天山・崑崙形勢示意；通說整理，非逐字引文', institution: '羈縻', kind: 'natural-border', approx: true },
  tang_yalu: { basis: '安東／遼東：依文獻地望的手繪區，非圖幅矢量化', source: '《舊唐書·地理志》安東都護府；通說整理，非逐字引文', institution: '羈縻', kind: 'text-derived', approx: true },
  tang_silla: { basis: '新羅：依文獻地望的手繪區，非圖幅矢量化', source: '《舊唐書·新羅傳》《三國史記》；通說整理，非逐字引文', institution: '無', kind: 'text-derived', approx: true },
  tang_hehuang: { basis: '河湟（鄯廓河三州地）：山川形勢——湟水谷地為核心，北界大通山—祁連東段，南界積石山，西青海湖東緣', source: '《舊唐書·吐蕃傳》；長慶會盟界線；湟水・積石山形勢示意；通說整理，非逐字引文', institution: '無', kind: 'natural-border', approx: true },
  hebei_song: { basis: '河北（宋）：現代河北省界代替河北路／京東路，非當時政區', source: '現代行政界（現代河北省界代替河北路／京東路）；非譚圖圖幅', institution: '無', kind: 'modern-province-proxy', approx: true },
  shanxi_n: { basis: '山西北部（代北雲中之屬）：以勾注之險分帶之山西自然界北部示意，非當時政區', source: '自然界示意（勾注之險參《讀史方輿紀要·代州》）；非譚圖圖幅；通說整理，非逐字引文', institution: '無', kind: 'natural-border', approx: true },
  shanxi_s: { basis: '山西南部（河東、太原盆地之屬）：山西自然界南部示意，非當時政區', source: '自然界示意（同上）；非譚圖圖幅', institution: '無', kind: 'natural-border', approx: true },
  shanxi_song: { basis: '山西（宋）：現代山西省界代替河東路，非當時政區', source: '現代行政界（現代山西省界代替河東路）；非譚圖圖幅', institution: '無', kind: 'modern-province-proxy', approx: true },
  shaanxi_rest: { basis: '陝西（不含關中）：現代陝西省界，非當時政區', source: '現代行政界（現代陝西省界）；非譚圖圖幅', institution: '無', kind: 'modern-province-proxy', approx: true },
  qi_west: { basis: '齊（戰國西境）：依文獻地望的手繪區，非圖幅矢量化', source: '《史記·田敬仲完世家》；戰國齊界；通說整理，非逐字引文', institution: '郡', kind: 'text-derived', approx: true },
  qi_east: { basis: '齊（戰國東境）：依文獻地望的手繪區，非圖幅矢量化', source: '同上', institution: '郡', kind: 'text-derived', approx: true },
  hubei_n: { basis: '湖北北部：現代湖北省界之半，非當時政區', source: '現代行政界（現代湖北省界之半）；非譚圖圖幅', institution: '無', kind: 'modern-province-proxy', approx: true },
  hubei_s: { basis: '湖北南部：現代湖北省界之半，非當時政區', source: '現代行政界（現代湖北省界之半）；非譚圖圖幅', institution: '無', kind: 'modern-province-proxy', approx: true },
  anhui: { basis: '安徽：現代安徽省界，非當時政區', source: '現代行政界（現代安徽省界）；非譚圖圖幅', institution: '無', kind: 'modern-province-proxy', approx: true },
  jiangsu: { basis: '江蘇：現代江蘇省界，非當時政區', source: '現代行政界（現代江蘇省界）；非譚圖圖幅', institution: '無', kind: 'modern-province-proxy', approx: true },
  zhejiang: { basis: '浙江：現代浙江省界，非當時政區', source: '現代行政界（現代浙江省界）；非譚圖圖幅', institution: '無', kind: 'modern-province-proxy', approx: true },
  hebei: { basis: '河北：現代河北省界，非當時政區', source: '現代行政界（現代河北省界）；非譚圖圖幅', institution: '無', kind: 'modern-province-proxy', approx: true },
  taiwan: { basis: '台灣：現代台灣島界，非當時政區', source: '現代行政界（現代台灣島界）；非譚圖圖幅', institution: '無', kind: 'modern-province-proxy', approx: true },
  hainan: { basis: '海南：現代海南島界，非當時政區', source: '現代行政界（現代海南島界）；非譚圖圖幅', institution: '無', kind: 'modern-province-proxy', approx: true },
  realm_prc_1949: { basis: '1949 實控：依政書清單的手繪大勢框，非圖幅矢量化', source: '《共同綱領》；其時西南、沿海未定；通說整理，非逐字引文', institution: '省', kind: 'schematic-box', approx: true },
  realm_prc_1951: { basis: '1951 西藏協議後：依政書清單的手繪大勢框，非圖幅矢量化', source: '十七條協議；協議不等於行政推行', institution: '省', kind: 'schematic-box', approx: true },
  realm_qing_1668: { basis: '清康熙初：依政書清單的手繪大勢框，非圖幅矢量化', source: '《清史稿·地理志》；通說整理，非逐字引文', institution: '省', kind: 'schematic-box', approx: true },
  realm_qing_high: { basis: '清盛時邊疆區：依政書清單的手繪大勢框，非圖幅矢量化', source: '《清史稿·地理志》；將軍轄區；通說整理，非逐字引文', institution: '省', kind: 'schematic-box', approx: true },
  realm_ming_1368: { basis: '明初：依政書清單的手繪大勢框，非圖幅矢量化', source: '《明史·地理志》；《明太祖實錄》；通說整理，非逐字引文', institution: '省', kind: 'schematic-box', approx: true },
  realm_yuan_1368: { basis: '元末：依政書清單的手繪大勢框，非圖幅矢量化', source: '《元史·地理志》；通說整理，非逐字引文', institution: '省', kind: 'schematic-box', approx: true },
  realm_ming_1420: { basis: '明永樂後：依政書清單的手繪大勢框，非圖幅矢量化', source: '《明史·地理志》13 布政司；交趾布政司；通說整理，非逐字引文', institution: '省', kind: 'schematic-box', approx: true },
  realm_sui_581: { basis: '隋受禪初：依政書清單的手繪大勢框，非圖幅矢量化', source: '《隋書·高祖紀》；《隋書·地理志》大業前制；通說整理，非逐字引文', institution: '郡', kind: 'schematic-box', approx: true },
  realm_chen_581: { basis: '陳末：依政書清單的手繪大勢框，非圖幅矢量化', source: '《陳書》《南史》；其時江南郡縣；通說整理，非逐字引文', institution: '郡', kind: 'schematic-box', approx: true },
  realm_sui_589: { basis: '隋滅陳後：依政書清單的手繪大勢框，非圖幅矢量化', source: '《隋書·高祖紀》；《隋書·地理志》；通說整理，非逐字引文', institution: '郡', kind: 'schematic-box', approx: true },
  realm_tang_660: { basis: '唐初（顯慶前）：依政書清單的手繪大勢框，非圖幅矢量化', source: '《舊唐書·地理志》貞觀十道；《新唐書·地理志》；通說整理，非逐字引文', institution: '道', kind: 'schematic-box', approx: true },
  realm_tang_701: { basis: '唐長安二年十三道：依政書清單的手繪大勢框，非圖幅矢量化', source: '《舊唐書·地理志》；《唐會要》諸道；通說整理，非逐字引文', institution: '道', kind: 'schematic-box', approx: true },
  realm_yuan_1271: { basis: '元建國號後：依政書清單的手繪大勢框，非圖幅矢量化', source: '《元史·世祖紀》《元史·地理志》；通說整理，非逐字引文', institution: '省', kind: 'schematic-box', approx: true },
  realm_song_1271: { basis: '南宋末：依政書清單的手繪大勢框，非圖幅矢量化', source: '《宋史·地理志》；通說整理，非逐字引文', institution: '路', kind: 'schematic-box', approx: true },
  realm_yuan_1279: { basis: '元滅宋後：依政書清單的手繪大勢框，非圖幅矢量化', source: '《元史·地理志》行省；通說整理，非逐字引文', institution: '省', kind: 'schematic-box', approx: true },
  realm_qin_221: { basis: '秦并天下後：依政書清單的手繪大勢框，非圖幅矢量化', source: '《史記·秦始皇本紀》；譚第二冊秦圖（未矢量化）；通說整理，非逐字引文', institution: '郡', kind: 'schematic-box', approx: true },
  realm_qin_214: { basis: '秦嶺南定後：依政書清單的手繪大勢框，非圖幅矢量化', source: '《史記·秦始皇本紀》；桂林、象郡；通說整理，非逐字引文', institution: '郡', kind: 'schematic-box', approx: true },
  realm_han_202: { basis: '漢初郡國：依政書清單的手繪大勢框，非圖幅矢量化', source: '《漢書·地理志》；《史記》漢初封國；通說整理，非逐字引文', institution: '郡', kind: 'schematic-box', approx: true },
  realm_han_111: { basis: '西漢盛時：依政書清單的手繪大勢框，非圖幅矢量化', source: '《漢書·地理志》；河西四郡、交州九郡；通說整理，非逐字引文', institution: '郡', kind: 'schematic-box', approx: true },
  realm_han_25: { basis: '東漢開始：依政書清單的手繪大勢框，非圖幅矢量化', source: '《續漢書·郡國志》；建武并省；通說整理，非逐字引文', institution: '郡', kind: 'schematic-box', approx: true },
  realm_han_36: { basis: '東漢統一完成：依政書清單的手繪大勢框，非圖幅矢量化', source: '《後漢書·光武帝紀》；建武十二年；通說整理，非逐字引文', institution: '郡', kind: 'schematic-box', approx: true },
  realm_liao: { basis: '遼五京道：依政書清單的手繪大勢框，非圖幅矢量化', source: '《遼史·地理志》；通說整理，非逐字引文', institution: '道', kind: 'schematic-box', approx: true },
  realm_song_1004: { basis: '北宋澶淵後：依政書清單的手繪大勢框，非圖幅矢量化', source: '《宋史·地理志》23 路；通說整理，非逐字引文', institution: '路', kind: 'schematic-box', approx: true },
  realm_jin_1141: { basis: '金皇統後：依政書清單的手繪大勢框，非圖幅矢量化', source: '《金史·地理志》19 路；通說整理，非逐字引文', institution: '路', kind: 'schematic-box', approx: true },
  realm_song_1141: { basis: '南宋紹興和議後：依政書清單的手繪大勢框，非圖幅矢量化', source: '《宋史·地理志》；淮水—大散關界；通說整理，非逐字引文', institution: '路', kind: 'schematic-box', approx: true },
  realm_qing_1644: { basis: '清入關初：依政書清單的手繪大勢框，非圖幅矢量化', source: '《清史稿·地理志》；通說整理，非逐字引文', institution: '省', kind: 'schematic-box', approx: true },
  realm_dashun_1644: { basis: '大順：依政書清單的手繪大勢框，非圖幅矢量化', source: '《明季北略》《甲申傳信錄》；存續極短；通說整理，非逐字引文', institution: '無', kind: 'schematic-box', approx: true },
  realm_ming_1644: { basis: '明末：依政書清單的手繪大勢框，非圖幅矢量化', source: '《明史·地理志》15 布政司；通說整理，非逐字引文', institution: '省', kind: 'schematic-box', approx: true },
}
