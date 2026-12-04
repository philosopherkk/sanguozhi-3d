# 地圖疆域幾何規劃（韓國・泰國・越南・馬來西亞）

> 執行模型：`ollama/qwen4-35b-a3b-q8`（單軌執行，見 `QUICK.md` 任務量上限）。所有幾何改動須遵守**來源紀律**：僅可採用可追溯之公開向量來源（Natural Earth `ne_10m_admin_0_countries`／`ne_10m_admin_1_states_provinces` 或 `world-atlas@2` 圖層＋要素鍵）或具名歷史地圖集；未完成追蹤之手繪多邊形必須保留 `approx: true` 與示意標記，供閘門誠實計數。

## 現況數字

### 1. 四國 × 時代現況（共 16 槽、16 個領域環，目前 100% 屬未剪裁示意多邊形）

| 國家 | 共用環陣列（`src/geo/asiaCountryDomains.ts`） | 環數（頂點數） | 時代槽（`src/countries/*/*Pack.ts`） | 快照年數（條目） | 幾何性質 |
|---|---|---|---|---|---|
| 韓國 | `KOREA_DOMAINS`（`ko_liaodong`/`ko_north`/`ko_central`/`ko_southwest`/`ko_southeast`） | 5（6,5,4,4,4） | `koancient`(-108..668), `kogoryeo`(668..1392), `kojoseon`(1392..1897), `komodern`(1897..2026) | 各 4（各 20；`koancient:-108` 含壞鍵 `[F.cmd]`） | 100% 手繪示意（未貼岸、未剪裁） |
| 泰國 | `THAILAND_DOMAINS`（`th_north`/`th_central`/`th_isan`/`th_south`） | 4（4,4,4,4） | `thsukhothai`(1238..1351), `thayutthaya`(1438..1767), `thchakri`(1782..1909), `thmodern`(1932..1997) | 4/4/5/5（16/16/20/20） | 100% 手繪四邊形示意 |
| 越南 | `VIETNAM_DOMAINS`（`vn_north`/`vn_central`/`vn_south`） | 3（4,5,4） | `vnnorth`(-111..1009), `vndynasty`(1010..1802), `vnnguyen`(1802..1945), `vnmodern`(1945..1990) | 4/6/4/5（12/18/12/15） | 100% 手繪四至五邊形示意 |
| 馬來西亞 | `MALAYSIA_DOMAINS`（`my_peninsula`/`my_singapore`/`my_sarawak`/`my_sabah`） | 4（5,4,4,5） | `mymalacca`(1400..1511), `mycolonial`(1511..1941), `mymerdeka`(1941..1965), `mymodern`(1965..2026) | 5/9/6/4（20/36/24/16） | 100% 手繪四至五邊形示意 |

- **底圖與投影**：`src/geo/asiaWarBase.ts` 之 `asiaPx(lon: number, lat: number): [number, number]`（等圓柱投影，經 `60–190°` 正規化至 `[60, 420)`、緯 `-14–62°`、畫布 `1710×1000`，陸地 `ASIA_LAND` 取自 Natural Earth 1:50m）。四國在 `COUNTRY_BASEMAPS`（`src/geo/asiaCountryDomains.ts`）各以 `view` 裁切：`korea` `{x:782.7,y:236.8,w:197.3,h:157.9}`、`thailand` `{x:420,y:520,w:255,h:235}`、`vietnam` `{x:490,y:488,w:245,h:235}`、`malaysia` `{x:486.7,y:664.5,w:315.7,h:184.2}`。
- **出處字串（現有誠實度缺陷）**：`src/geo/asiaCountryDomains.ts` 匯出 `ASIA_COUNTRY_GEOMETRY_PROVENANCE`（`approx: true`，聲明手繪經緯頂點投影至 1:50m 底圖），但**全站零引用**。`src/japanEras/DeepDiveMapStage.tsx:95` 實際傳給 `EraMapView` 的是 `ASIA_WAR_EXTENTS_GEOMETRY`（「再剪裁至 Natural Earth 1:50m 陸地」），且 `src/App.tsx:197` 之 `COUNTRY_TERRITORY_NOTE_ZH` 同樣錯寫「剪裁至真實海岸線」，與未剪裁現況不符。
- **既有閘門實測數字**：
  - `node scripts/audit_map_accuracy.mjs`：`幾何 id 224｜掃描 182 檔｜fail 0｜warn 0`（已納 `asiaCountryDomains.ts` 16 鍵，但四國 103 條 `P(lo,la)` 路線因無 `[x,y]` 字面量全數被計為「點數不足」跳過；`koancientPack.ts:247` 計算鍵 `[F.cmd]` 被 `controlKeys()` 漏掃）。
  - `node scripts/audit_war_shape.mjs`：`受測 750｜示意框 57｜自我相交 0`（`eraRegions: 2`、`asiaWarTerritory: 55`）。`schematic=` 指 `ring.length < 12` 或 `collinearRatio(ring) > 0.25`（最長近似共線段佔周長逾 25%）之環。`asiaCountryDomains.ts` 16 環因執行期才呼叫 `poly()` 產出 `d`，**目前完全未納入 `audit:war-shape` 計數**（若納入則 16/16 全屬 `schematic`）。

## P0 佇列（本機代理今天可做，<=12 條）

☑ src/countries/korea/koancientPack.ts｜將 `-108` 快照誤寫的計算鍵 `[F.cmd]: F.han` 改為 `ko_liaodong: F.han`（原鍵實值 `'漢四郡'` 不在 `KOREA_DOMAINS`，致遼東不上色）｜驗收=`test -f src/countries/korea/koancientPack.ts && test -z "$(grep -n '\[F\.cmd\]: F\.han' src/countries/korea/koancientPack.ts)" && grep -q 'ko_liaodong: F.han' src/countries/korea/koancientPack.ts && node scripts/country_check.mjs src/countries/korea/koancientPack.ts`
☑ src/countries/korea/komodernPack.ts｜修正 `1987` 快照 `ko_central: F.dprk` 為 `F.rokkuk`（`ko_central` 含首爾 `37.57N`，1987 不應塗為北韓）｜（2026-12-01 批次 B1 改判：中部改用 `ko_central_n`／`ko_central_s` 兩塊，開城歸北、漢城歸南，本條本旨——漢城不塗北——由新塊承接，驗收指令同步更新）｜驗收=`grep -q '1987: { ko_liaodong: F.prc, ko_north: F.dprk, ko_central_n: F.dprk, ko_central_s: F.rokkuk' src/countries/korea/komodernPack.ts && grep -q '1950: { ko_liaodong: F.prc, ko_north: F.dprk, ko_central_n: F.dprk, ko_central_s: F.dprk' src/countries/korea/komodernPack.ts && node scripts/country_check.mjs src/countries/korea/komodernPack.ts`
☑ src/countries/korea/komodernPack.ts｜`ko-1950-pva` 第二點與 `places`「楚山」（第 203、260 行）都寫 `128.2, 41.9`，該值是甲山／惠山，不是鴨綠江渡口；兩處同改 `126.40, 41.02`——依同檔集安 `P(126.2, 41.1)` 與 ko.wiki 滿浦 `126.29E,41.157N`（楚山渡口在其南約 13 km）交叉核得；**不得照抄 `wp_coord.py Chosan --lang en` 的 `125.31E,40.60N`**（該值是 en.wiki 條目代表點／州廳位置，與滿浦實測點差約 100 km，不是渡口）｜驗收=`test -f src/countries/korea/komodernPack.ts && test -z "$(grep -n '128.2, 41.9' src/countries/korea/komodernPack.ts)" && grep -q '126.40, 41.02' src/countries/korea/komodernPack.ts && node scripts/country_check.mjs src/countries/korea/komodernPack.ts`
☑ src/japanEras/DeepDiveMapStage.tsx｜於無 `mapWindow` 且採 `ASIA_LAND` 矢量底圖（依 `pack.id` 或 `pack.mapBase.credit` 區分四國）時改傳 `ASIA_COUNTRY_GEOMETRY_PROVENANCE`（自 `src/geo/asiaCountryDomains.ts` 匯入），停用錯掛的 `ASIA_WAR_EXTENTS_GEOMETRY`｜驗收=node --experimental-strip-types scripts/audit-wiring.ts && npx oxlint src/japanEras/DeepDiveMapStage.tsx
☑ src/App.tsx｜改寫 `COUNTRY_TERRITORY_NOTE_ZH`，刪除與現況不符之「剪裁至真實海岸線」，改為誠實聲明「以經緯度示意多邊形繪於今測海岸線之上（未逐段剪裁海岸線）」｜驗收=node --experimental-strip-types scripts/audit-chars.ts src/App.tsx && npx oxlint src/App.tsx
☑ src/geo/asiaCountryDomains.ts｜照 `scripts/check_country_ring_landmarks.py` 之地標斷言調整朝鮮半島色塊：`ko_liaodong` 南緣退出義州（今新義州，渡口歸 `ko_north`）、`ko_southeast` 東緣包住蔚山。座標已收在本檔 LANDMARKS（條目代表點，en.wiki Sinŭiju／Ulsan），如需另查用 `python3 scripts/wp_coord.py <條目> --lang en`；**禁止為了過閘去改斷言或縮容差**，要改斷言必須連依據一齊改並寫明理由｜驗收=python3 scripts/check_country_ring_landmarks.py --only=ko_liaodong,ko_north,ko_southeast
☑ src/geo/asiaCountryDomains.ts｜照同一檔之地標斷言調整馬來色塊：`my_singapore` 北緣收進柔佛海峽（新山 103.76E,1.46N 必須在外）、`my_peninsula` 東北角包住哥打巴魯（102.25E,6.13N）、`my_sabah` 西北緣包住亞庇（116.07E,5.97N）。本條離界下限新山只放兩公里（海峽最狹處僅數百米），其餘維持十公里｜驗收=python3 scripts/check_country_ring_landmarks.py --only=my_singapore,my_peninsula,my_sabah
☑ src/geo/asiaCountryDomains.ts｜照同一檔之地標斷言調整泰國色塊：`th_central` 東南角包住尖竹汶（102.10E,12.61N）・羅勇（101.28E,12.67N），`th_isan` 北緣推到湄公河南岸包住廊開（102.74E,17.87N）而不得越河入寮國。西緣是否越界只能靠報告裡逐點列出座標與判斷，點斷言管不到河線｜驗收=python3 scripts/check_country_ring_landmarks.py --only=th_central,th_isan
☑ src/geo/asiaCountryDomains.ts｜照同一檔之地標斷言調整越南色塊：`vn_north` 包住高平（106.00E,22.67N）・奠邊府（103.03E,21.40N），`vn_central` 包住歸仁（109.23E,13.77N）・芽莊（109.19E,12.24N），並消去 `vn_south` 與 `vn_central` 之間之 `12.5–13.0N` 斷裂帶。要包住高平・奠邊府這等山州，`vn_north` 之名「紅河三角洲」已嫌狹隘，須同步改名（如「北部（紅河三角洲・昇龍・山州）」）或在 `shadeNotes` 寫明口徑，不得只挪邊界不改名。邦美蜀尚無可引用座標（zh／en 條目皆無 lead coordinate），本輪不設斷言，誰查得來源再補｜驗收=python3 scripts/check_country_ring_landmarks.py --only=vn_north,vn_central,vn_south
☑ scripts/check_country_ring_landmarks.py｜新建四國領域名之地標歸屬斷言檢查器：從 `asiaCountryDomains.ts` 解析 16 塊之 `poly()` 頂點（一個 object 一個 object 拆，欄位間有註解也不會靜靜漏解析），對 56 個今地名作 in／out 判斷並量距邊界公里數，離界不足十公里算不穩；座標一律註明取自 `wp_coord.py` 之條目代表點或通行定位，改斷言必須連依據一齊改｜驗收=python3 scripts/check_country_ring_landmarks.py --teeth && node --experimental-strip-types scripts/audit-chars.ts scripts/check_country_ring_landmarks.py
☑ package.json｜把四國色塊之地標斷言接入閘門：新增 `"audit:country-rings": "python3 scripts/check_country_ring_landmarks.py"` ＋ `:teeth` 變體並列入 `gate-ci`；**必須等 boundary 五行那 13 條失敗全部改好才能進場**（hard 類規則要求零值進場，否則全站 CI 從此常紅，反而掩掉別人的紅）｜驗收=`node -e "const s=require('./package.json').scripts;if(!s['audit:country-rings']||!s['audit:country-rings:teeth']||!/audit:country-rings/.test(s['gate-ci']))process.exit(1)"` && python3 scripts/check_country_ring_landmarks.py
☑ src/geo/asiaCountryDomains.ts｜收窄 `vn_south` 西界：金邊（104.92E,11.55N，今柬埔寨首都、17—19 世紀真臘王都）現在被塗進「湄公河三角洲（嘉定・西貢）」，須循今越棉邊界把西緣東移，使金邊落在色塊之外且離界十公里以上；不得動 `LANDMARKS` 裡這條斷言來過閘｜驗收=python3 scripts/check_country_ring_landmarks.py --only=vn_south
☑ src/countries/thailand/thchakriPack.ts｜將 `1893` 快照 `th_isan: F.france` 改為 `F.chakri`（1893 割讓地為湄公河東岸寮國，非呵叻高原），並更新 `shadeNotes[1893]` 口徑｜驗收=`test -f src/countries/thailand/thchakriPack.ts && test -z "$(grep -n 'th_isan: F.france' src/countries/thailand/thchakriPack.ts)" && grep -q 'th_isan: F.chakri' src/countries/thailand/thchakriPack.ts && node scripts/country_check.mjs src/countries/thailand/thchakriPack.ts`
☑ src/countries/thailand/thchakriPack.ts｜用 `python3 scripts/wp_coord.py "Alor Setar" "Kota Bharu" --lang en` 核對馬來四邦在 `th_south`（`6.2–12.8N`）南緣之外，將 `1909` 快照 `th_south: F.malay` 改回 `F.chakri` 並更新 `shadeNotes[1909]`｜驗收=`test -f src/countries/thailand/thchakriPack.ts && test -z "$(grep -n 'th_south: F.malay' src/countries/thailand/thchakriPack.ts)" && grep -q 'th_south: F.chakri' src/countries/thailand/thchakriPack.ts && node scripts/country_check.mjs src/countries/thailand/thchakriPack.ts`
☑ src/countries/malaysia/mymalaccaPack.ts｜依同檔 `shadeNotes[1446]`「北婆羅洲不著色」及史實（馬六甲未轄砂拉越），將 `1446`/`1489` 之 `my_sarawak` 改為 `F.minor` 並移除 `my_sabah` 著色（同步改 `shadeNotes[1446]`）｜驗收=`test -f src/countries/malaysia/mymalaccaPack.ts && test -z "$(grep -n '1446: {.*my_sarawak: F.malacca' src/countries/malaysia/mymalaccaPack.ts)" && test -z "$(grep -n '1489: {.*my_sarawak: F.malacca' src/countries/malaysia/mymalaccaPack.ts)" && node scripts/country_check.mjs src/countries/malaysia/mymalaccaPack.ts`
☑ src/countries/korea/kojoseonPack.ts:169｜六路巡幸路線的 note 寫「咸興—甲山—楚山」，但 `points` 末兩點 `P(128.2, 41.0), P(129.8, 42.4)` 走向豆滿江口（鍾城／慶興），楚山在鴨綠江（西），二者不相符；把 note 的「楚山」改成實際終點地名（鍾城或慶興），或改用真正走向楚山的點，二者擇一並在報告寫明取捨｜驗收=`test -f src/countries/korea/kojoseonPack.ts && test -z "$(grep -n '咸興—甲山—楚山' src/countries/korea/kojoseonPack.ts)" && node scripts/country_check.mjs src/countries/korea/kojoseonPack.ts`

## P1 批次（工作單）

☑ src/geo/asiaCountryDomains.ts｜批次 A1／A2：建立 `scripts/gen_asia_country_domains.mjs`，將 16 塊與新增之 38 線／17 度線南北分塊（`ko_central_n`／`ko_central_s`、`vn_central_n`／`vn_central_s`）全面與 Natural Earth 1:10m 陸地求交集剪裁出海岸線，並於 `scripts/check_country_ring_landmarks.py` 補齊 `polys()` 與 8 條新斷言｜驗收=npm run audit:country-rings && npm run audit:country-rings:teeth
☑ src/data/territory/provenance.ts｜批次 A3：更新 `ASIA_COUNTRY_GEOMETRY_PROVENANCE` 之 `source` 欄，誠實列明 Natural Earth 1:10m 海岸剪裁與 `approx: true` 示意界線口徑｜驗收=`test -f src/data/territory/provenance.ts && grep -q '1:10m' src/data/territory/provenance.ts && node --experimental-strip-types scripts/audit-chars.ts src/data/territory/provenance.ts`
☑ src/countries/korea/komodernPack.ts｜批次 B1：將 `1950` 與 `1987` 快照改用 `ko_central_n`／`ko_central_s` 並更新 `shadeNotes`（停戰線後開城歸北、漢城歸南，1950 反映開戰後南推而不再用單塊 `ko_central` 混同）｜驗收=`test -f src/countries/korea/komodernPack.ts && grep -q 'ko_central_n' src/countries/korea/komodernPack.ts && grep -q 'ko_central_s' src/countries/korea/komodernPack.ts && node scripts/country_check.mjs src/countries/korea/komodernPack.ts`
☑ src/countries/korea/kogoryeoPack.ts｜批次 B2：核對 `918` 與 `1231` 之 `ko_liaodong` 歸屬——`1231` 遼東已非契丹主控（改 `F.mongol` 或移除無實控著色並於 `shadeNotes[918]`、`shadeNotes[1231]` 寫明遼／金／元邊境流動，不以舊說留 `ko_liaodong: F.khitan` 於 `1231`）｜驗收=`test -f src/countries/korea/kogoryeoPack.ts && test -z "$(sed -n '/1231:/,/1388:/p' src/countries/korea/kogoryeoPack.ts | grep 'ko_liaodong: F\.khitan')" && node scripts/country_check.mjs src/countries/korea/kogoryeoPack.ts`
☑ src/countries/vietnam/vnmodernPack.ts｜批次 C1：將 `1954` 與 `1968` 快照改用 `vn_central_n`（`F.drv`）與 `vn_central_s`（`F.sviet`／`F.rgv`）並更新 `shadeNotes`，反映 17 度線南北分治而不把清化—廣平畫入南越｜驗收=`test -f src/countries/vietnam/vnmodernPack.ts && grep -q 'vn_central_n' src/countries/vietnam/vnmodernPack.ts && grep -q 'vn_central_s' src/countries/vietnam/vnmodernPack.ts && node scripts/country_check.mjs src/countries/vietnam/vnmodernPack.ts`
☑ src/countries/vietnam/vndynastyPack.ts｜批次 C2：將 `1288`、`1407`、`1428`（1471 年滅占城前）改用 `vn_central_n`（`F.tran`/`F.ming`/`F.houle`）與 `vn_central_s`（`F.champa`）並更新 `shadeNotes`，修正占城未亡前整條中圻被抹除之誤差｜驗收=`test -f src/countries/vietnam/vndynastyPack.ts && grep -q 'vn_central_n' src/countries/vietnam/vndynastyPack.ts && grep -q 'vn_central_s' src/countries/vietnam/vndynastyPack.ts && node scripts/country_check.mjs src/countries/vietnam/vndynastyPack.ts`
☑ src/countries/malaysia/mycolonialPack.ts｜批次 D1：補齊 `shadeNotes[1511]` 與 `shadeNotes[1786]`（目前兩年在 `territoryByYear` 有著色卻無 `shadeNotes`），明寫葡／英當時僅控馬六甲與檳榔嶼等港口據點、半島內陸仍屬馬來諸邦｜驗收=`test -f src/countries/malaysia/mycolonialPack.ts && test -n "$(sed -n '/shadeNotes:/,/emptyHint:/p' src/countries/malaysia/mycolonialPack.ts | grep -E '1511:')" && test -n "$(sed -n '/shadeNotes:/,/emptyHint:/p' src/countries/malaysia/mycolonialPack.ts | grep -E '1786:')" && node scripts/country_check.mjs src/countries/malaysia/mycolonialPack.ts`
☑ src/countries/malaysia/mymerdekaPack.ts｜批次 D2：核對 `1957`／`1963`／`1965` 之 `my_singapore` 歸屬，並於 `shadeNotes[1965]` 補註 1965 年 8 月新加坡脫離聯邦獨立（僅限新加坡島、不含柔佛南岸）｜驗收=`test -f src/countries/malaysia/mymerdekaPack.ts && test -n "$(sed -n '/shadeNotes:/,/emptyHint:/p' src/countries/malaysia/mymerdekaPack.ts | grep '不含柔佛南岸')" && node scripts/country_check.mjs src/countries/malaysia/mymerdekaPack.ts`

### 批次 D：`src/countries/malaysia/mycolonialPack.ts` 與 `src/countries/malaysia/mymerdekaPack.ts`
- 上列 `☐` 行已取代舊段落；跑完該行驗收再 `--done=<N>` 勾選。

> ⚠ **邊界類五行（`src/geo/asiaCountryDomains.ts`：朝鮮半島、馬來三塊、泰國兩塊、越南三塊＋金邊）已改成逐點斷言驗收**：`python3 scripts/check_country_ring_landmarks.py --only=<domain>` 會把地名逐個作 radiating 判斷，離界不足十公里（新山一條放兩公里）也算不穩。2026-11-29 以現行色塊跑全檔為 `56 條斷言／失敗 13 條`，即這五行進場時全紅，改好才綠；本工具尚未入 `gate-ci`，待五行清零再由「`audit:country-rings` 接入閘門」一條接上。

## 工具缺口（要雲端那層我來建）

1. **四國領域環生成器**（`scripts/gen_asia_country_domains.mjs`，比照 `gen_asia_war_territory.mjs`）
   - 輸入：Natural Earth 1:10m admin-0/admin-1 TopoJSON/GeoJSON（`scripts/.cache/ne_10m_admin_1_states_provinces.json`）與每國 `domainId → [NE 要素鍵清單 / 經緯裁切框]` 映射表。
   - 輸出：覆寫 `src/geo/asiaCountryDomains.ts` 各國靜態 `d` 字串與註解內要素來源清單（使用 `asiaPx` 投影，經 `simplifyRing`＋`uncrossRing` 去自交與亞像素碎環）。
   - 通過/失敗標準：每環頂點數 `>= 12`、`selfIntersecting === false`、同國相鄰環重疊面積 `< 1%`、保留歷史示意框仍須在註解與 provenance 明確標記 `schematic`。
2. ~~**四國地標歸屬斷言檢查器**~~ **已建成（2026-11-29，`scripts/check_country_ring_landmarks.py`）**
   - 現況：16 個領域名共 56 條斷言（正例 33／反例 23），每塊至少一正一反；`--only`／`--unasserted`／`--px`／`--teeth` 皆可用，`--teeth` 三種破壞（挪環、抽掉一個 domain、縮環）全被咬到。
   - 仍未做：(a) 尚未入 `gate-ci`（現行色塊失敗 13 條，須先把上列 boundary 五行改好，再由「接入閘門」那條接手）；(b) 只讀 `poly()` 直寫之頂點，改用執行期 `ring` 或字串 `d` 時工具會明確中止，不會靜靜跳過。
3. **形狀與投影健全度閘門擴充**（修補 `scripts/audit_war_shape.mjs` 與 `scripts/audit_map_accuracy.mjs`）
   - 輸入：`src/geo/asiaCountryDomains.ts`（補掃 16 環，不再漏算）與 `src/countries/*/*Pack.ts`（補掃 `P(lo,la)` 路線與 `[expr]` 計算鍵）。
   - 輸出：`audit:war-shape` 分列 `asiaCountryDomains` 之 `schematic` 與 `selfInt` 數（誠實納管，不減不偽）；`audit:map` 補驗四國 103 條路線海陸與 `COUNTRY_BASEMAPS[c].view` 框內檢查。
   - 通過/失敗標準：既有 `fail` 維持 `0`，`selfInt` 必須為 `0`；未追蹤環仍記於 `schematic` 基線，待生成器落地後方可下調。

## 禁止事項

- **禁止為無固定領土之勢力臆造疆域環**：如明朝（鄭和船隊）、早期的海權貿易據點或游動游擊區，維持僅畫路線或僅在 `shadeNotes` 說明，不硬畫成片色塊。
- **禁止偽造或粉飾幾何出處字串**：未經 Natural Earth 要素追蹤或歷史地圖集矢量化之多邊形，必須維持 `approx: true` 與 `schematic` 標記；不得寫「已剪裁至海岸線」若實際未剪裁。
- **禁止觸動中國・日本底圖與既有閘門門檻**：不動 `src/geo/eraRegions.ts`、`src/geo/asiaWarTerritory.ts`、`src/sengoku/data/tracedDomains.ts`、`scripts/audit_geo.py` 及 `reports/gate-baseline.json` 中既有的中國／日本指標。
- **禁止更動預設地圖圖層開關**：不得修改 `EraMapView.tsx` 之 `useMapLayers` 預設值（`territory`/`routes` 桌機開・手機關、`places` 關）及 `MARCH_ROUTE_SAME_YEAR`。
- **禁止使用簡體字、日本新字形或粵語口語寫入程式碼與註解**：每次提交前須通過 `audit-chars.ts` 與 `agent-selfcheck.mjs`。
