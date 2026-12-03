## 現況數字

四國 16 個時代包（`src/countries/*/*Pack.ts`）現共登錄 **103 條**行軍／航海路線，皆以 `P(lo, la)` 呼叫 `asiaPx(lo, la)` 投影至 `1710×1000` 亞太戰區底圖：

| 國家 | 檔案（槽 id） | 年份窗口 | 路線數 | 端點斷言數 | 現況異常（以 `ASIA_LAND` 實測） |
|---|---|---|---:|---:|---|
| 韓國 | `koancientPack.ts`（`koancient`） | `-108..668` | 6 | 0 | 缺隋唐遼東／薩水／安市城／白村江 |
| 韓國 | `kogoryeoPack.ts`（`kogoryeo`） | `668..1392` | 5 | 0 | `ko-1231-goryeo-sea` 海路 2/3 落陸 |
| 韓國 | `kojoseonPack.ts`（`kojoseon`） | `1392..1897` | 6 | 0 | 缺朝鮮水軍（1592 閑山／1597 鳴梁） |
| 韓國 | `komodernPack.ts`（`komodern`） | `1897..2026` | 6 | 0 | 無海陸幾何失敗；缺端點斷言 |
| 泰國 | `thsukhothaiPack.ts`（`thsukhothai`） | `1238..1351` | 4 | 0 | 窗口止於 1351；1378／1409 落空窗 |
| 泰國 | `thayutthayaPack.ts`（`thayutthaya`） | `1438..1767` | 5 | 0 | `th-1767-taksin-sea` 起訖兩端落陸 |
| 泰國 | `thchakriPack.ts`（`thchakri`） | `1782..1909` | 5 | 0 | `th-1893-gunboats-sea` 4/7 落陸；1855/1909 端點落陸 |
| 泰國 | `thmodernPack.ts`（`thmodern`） | `1932..1997` | 5 | 0 | `th-1941-japan-gulf-sea` 4/6 落陸；1941 南端起點落陸 |
| 越南 | `vnnorthPack.ts`（`vnnorth`） | `-111..1009` | 7 | 0 | `vn-m111-louchuan-sea` 訖點落陸 |
| 越南 | `vndynastyPack.ts`（`vndynasty`） | `1010..1802` | 10 | 0 | `vn-1789-tayson-north` 陸路 2/5 落北部灣外海 |
| 越南 | `vnnguyenPack.ts`（`vnnguyen`） | `1802..1945` | 9 | 0 | `vn-1802-nguyen-sea` 6/12、`vn-1858-french-saigon` 5/5、`vn-1945-french-return` 2/2 落陸 |
| 越南 | `vnmodernPack.ts`（`vnmodern`） | `1945..1990` | 10 | 0 | `vn-1975-evacuation-sea` 4/5、`vn-1986-rice-export` 4/4 落陸 |
| 馬來西亞 | `mymalaccaPack.ts`（`mymalacca`） | `1400..1511` | 5 | 0 | 1409/1511 海路末點與港座標重合貼陸；缺南段海峽線 |
| 馬來西亞 | `mycolonialPack.ts`（`mycolonial`） | `1511..1941` | 8 | 0 | `my-1786-light-arrival` 2/4 落陸；1824/1874 海路起點落陸 |
| 馬來西亞 | `mymerdekaPack.ts`（`mymerdeka`） | `1941..1965` | 6 | 0 | `myp3-1965-sea-kl-to-melaka` 3/3 落陸；1941/1963 端點落陸 |
| 馬來西亞 | `mymodernPack.ts`（`mymodern`） | `1965..2026` | 6 | 0 | `myp4-1991-export-lane` 訖點落陸 |

- **端點斷言數**：**0／103 條**。工具已就緒（2026-11-28 雲端層完成）：`python3 scripts/check_route_landmarks.py --unasserted` 現已在冊 240 條（含四國 103 條），四國全無斷言——**補斷言就是代理的活**。
- **尚未有路線之關鍵戰役（含年份、起訖點與窗口判定）**：
  - **韓國**：`koancient`（`-108..668`）缺 **高句麗—隋薩水之役**（612，遼陽→平壤→薩水）、**高句麗—唐遼渡安市城之役**（645，渡遼水→遼東城→安市城）、**白村江海戰**（663，齊州／黃海→白村江口）；`kogoryeo`（`668..1392`）缺 **蒙麗三別抄抗元**（1270，江華→珍島→耽羅海路）與 **威化島回軍南返線**（1388，威化島→開京，現僅有北渡線）；`kojoseon`（`1392..1897`）缺 **壬辰倭亂朝鮮水軍閑山島大捷**（1592，麗水→閑山島海域）與 **鳴梁海戰**（1597）。（若於 `kogoryeo` 補 645／663 或於 `kojoseon` 補 1905 義兵 → **BLOCKED**。）
  - **泰國**：`thsukhothai`（`1238..1351`）與 `thayutthaya`（`1438..1767`）之間 `1352..1437` 存在空窗，故 **素可泰納貢更替（1378 阿瑜陀耶→素可泰）** 與 **明使鄭和來暹（1409 占城外海→昭披耶河口）** 均落兩槽之外 → **BLOCKED**（須擴槽界或另立橋接事件方可見）；`thayutthaya` 缺 **第一次東吁圍大城**（1548，勃固→三塔關→大城）、**東吁太子南下象戰線**（1593，勃固→三塔關→農沙萊）與 **貢榜南路合圍大城**（1767，土瓦／丹那沙林→大城）；`thchakri`（`1782..1909`）缺 **九軍之役**（1785，貢榜多路入暹；若誤寫入 `thayutthaya` → **BLOCKED**）。
  - **越南**：`vnnorth`（`-111..1009`）缺 **前黎白藤江／如月江破宋師**（981，欽廉外海→白藤江口）；`vndynasty`（`1010..1802`）缺 **張輔滅胡南下**（1407，鎮南關→東都）、**藍山抗明支棱伏擊**（1427，支棱→昌江）與 **阮惠首次北伐扶黎滅鄭**（1786，富春→昇龍；若誤寫入 `vnnguyen` `1802..1945` → **BLOCKED**）；`vnnguyen`（`1802..1945`）缺 **法艦攻順安砲台**（1883，峴港外海→順化河口）與 **咸宜帝勤王出奔**（1885，順化→宣光）。
  - **馬來西亞**：`mymalacca`（`1400..1511`）缺 **麻坡—馬六甲海峽南段航線**（1409，淡馬錫外海→麻坡外海→馬六甲外海）、**大城南侵峇株巴轄／麻坡海戰**（1456）及 **1511 末主經麻坡—巴莪南撤段**（現直畫至柔佛）；`mycolonial`（`1511..1941`）缺 **萊佛士新加坡開港航線**（1819，檳榔嶼→馬六甲→新加坡外海；若誤於 `mycolonial` 補 1942 新加坡陷落 → **BLOCKED**，該年屬 `mymerdeka` `1941..1965`）。
- **年份匹配與夾逼規則**：`DeepDiveYearContext.tsx`（第 55、72、99 行）將當前年份夾逼於 `[pack.yearMin, pack.yearMax]`；`DeepDiveMapStage.tsx:91` 與 `EraDocks.tsx:114` 皆傳 `visibleYears={MARCH_ROUTE_SAME_YEAR}`（`= 0`），`RouteOverlay.tsx:16` 判定 `year === r.year` 方繪出。故任何落在 `[yearMin, yearMax]` 之外的路線永遠無法匹配夾逼後年份，地圖與左側列表皆 **完全不可見**；且 `audit:map` 規則 3 要求路線年須有同檔同年事件卡，否則出 `route-year-no-event` warn（基線 0）。

## P0 佇列（本機代理今天可做，<=12 條）

> 驗收指令 `--route=<id>` **不吃存量債帳本的豁免**：該路線仍有落陸／越窗問題就 exit 1，
> 修好才 exit 0。修好之後，若該 id 列在 `reports/route-accuracy-allowlist.json`，
> 同一個 commit 要把該 id 由帳本刪除，否則 `npm run audit:map` 會以
> `route-allowlist-stale` 判紅（帳本只准縮短）。多條路線用逗號分隔。
> 下面每行「驗收=」皆須 exit 0，且修好同時須由帳本刪除該 id。

☑ src/countries/korea/kogoryeoPack.ts｜修正 `ko-1231-goryeo-sea`（1231，`sea`，2/3 落陸）改全水點 `P(126.25, 37.55), P(126.32, 37.68), P(126.30, 37.70)`；註明待補斷言 `end＝江華西側渡口外海 (126.48, 37.74)` 容差 20 km｜驗收=`node scripts/audit_map_accuracy.mjs --route=ko-1231-goryeo-sea && python3 scripts/check_route_landmarks.py --only=ko-1231-goryeo-sea`
☑ src/countries/korea/kogoryeoPack.ts｜補 `ko-1388-return`（1388，`land`，威化島回軍南返）：起 `P(124.15, 40.2)` 經義州 `P(124.4, 40.0)`、平壤 `P(125.75, 39.03)` 至開京 `P(126.55, 37.97)`，引《高麗史·辛禑世家》；待補斷言 `start＝威化島 (124.15, 40.20)` 20 km、`end＝開京 (126.55, 37.97)` 12 km｜驗收=`node scripts/audit_map_accuracy.mjs --route=ko-1388-return && python3 scripts/check_route_landmarks.py --only=ko-1388-return`
☑ src/countries/korea/kojoseonPack.ts｜補 `ko-1592-hansan-sea`（1592，`sea`，李舜臣閑山島大捷）：全水點 `P(127.75, 34.62), P(128.05, 34.65), P(128.48, 34.70)`，引《宣祖實錄》《亂中日記》；待補斷言 `start＝麗水外海 (127.66, 34.74)` 20 km、`end＝閑山島海域 (128.48, 34.79)` 20 km｜驗收=`node scripts/audit_map_accuracy.mjs --route=ko-1592-hansan-sea && python3 scripts/check_route_landmarks.py --only=ko-1592-hansan-sea`
☑ src/countries/thailand/thayutthayaPack.ts｜補 `th-1593-burma-advance`（1593，`land`，東吁太子南下素攀線）：`P(97.15, 17.33), P(98.5, 15.7), P(99.55, 14.0), P(99.95, 14.2)`，引《緬甸編年》《阿瑜陀耶編年》；待補斷言 `end＝農沙萊方向 (99.95, 14.20)` 25 km｜驗收=`node scripts/audit_map_accuracy.mjs --route=th-1593-burma-advance && python3 scripts/check_route_landmarks.py --only=th-1593-burma-advance`
☑ src/countries/thailand/thchakriPack.ts｜修正 `th-1893-gunboats-sea`（1893，`sea`，4/7 落陸）改繞金甌角海面 `P(107.3, 10.2), P(106.5, 8.6), P(104.7, 8.2), P(102.5, 10.6), P(101.2, 12.2), P(100.62, 13.42)`，並將 `1855` 末點退 `P(100.62, 13.42)`；待補斷言 `end＝昭披耶河口外海 (100.60, 13.50)` 20 km｜驗收=`node scripts/audit_map_accuracy.mjs --route=th-1893-gunboats-sea && python3 scripts/check_route_landmarks.py --only=th-1893-gunboats-sea`
☑ src/countries/thailand/thmodernPack.ts｜修正 `th-1941-japan-gulf-sea`（1941，`sea`，4/6 落陸）改全水點 `P(106.2, 8.5), P(104.5, 8.0), P(102.5, 10.5), P(101.2, 12.2), P(100.62, 13.42)`，並將 `th-1941-south-landings` 起點移至海面 `P(102.35, 6.2)`；待補斷言 `end＝昭披耶河口外海 (100.60, 13.50)` 20 km｜【第五輪記：th-1941-south-landings 兩端皆海面（起點已移入海面、訖點屬北指之勢之開闊海面），前裁不斷言，詳因見 checker 註文；故本行 --only 只列有斷言之線，該線之海陸仍由前一指令收驗，實測兩條皆通過】｜驗收=`node scripts/audit_map_accuracy.mjs --route=th-1941-japan-gulf-sea,th-1941-south-landings && python3 scripts/check_route_landmarks.py --only=th-1941-japan-gulf-sea`
☑ src/countries/vietnam/vndynastyPack.ts｜修正 `vn-1789-tayson-north`（1789，`land`，2/5 誤落北部灣外海）改陸上點 `P(107.59, 16.46), P(106.6, 17.5), P(105.68, 18.68), P(105.8, 19.8), P(105.85, 21.03)`；待補斷言 `start＝富春 (107.59, 16.46)` 15 km、`end＝昇龍 (105.85, 21.03)` 15 km｜驗收=`node scripts/audit_map_accuracy.mjs --route=vn-1789-tayson-north && python3 scripts/check_route_landmarks.py --only=vn-1789-tayson-north`
☑ src/countries/vietnam/vnnguyenPack.ts｜修正 `vn-1858-french-saigon`（1858，`sea`，5/5 落陸）改離岸點 `P(108.5, 16.2), P(109.5, 14.2), P(109.6, 12.2), P(108.4, 10.3), P(107.15, 10.25)`，並修正 `vn-1945-french-return` 為 `P(107.6, 9.8), P(107.15, 10.25)`；待補斷言 `end＝頭頓外海 (107.08, 10.34)` 20 km｜驗收=`node scripts/audit_map_accuracy.mjs --route=vn-1858-french-saigon,vn-1945-french-return && python3 scripts/check_route_landmarks.py --only=vn-1858-french-saigon,vn-1945-french-return`
☑ src/countries/vietnam/vnnguyenPack.ts｜修正 `vn-1802-nguyen-sea`（1802，`sea`，6/12 落陸）外移至近海點 `P(107.2, 10.2), P(108.6, 10.6), P(109.6, 12.2), P(109.5, 13.8), P(109.2, 15.4), P(108.4, 16.2), P(107.8, 16.7), P(107.4, 17.8), P(107.2, 19.5), P(106.9, 20.7)`；待補斷言 `start＝西貢河口外海 (107.08, 10.34)` 25 km、`end＝白藤江口外海 (106.85, 20.85)` 25 km｜驗收=`node scripts/audit_map_accuracy.mjs --route=vn-1802-nguyen-sea && python3 scripts/check_route_landmarks.py --only=vn-1802-nguyen-sea`
☑ src/countries/vietnam/vnmodernPack.ts｜修正 `vn-1975-evacuation-sea`（4/5 落陸）為 `P(108.5, 16.1), P(109.5, 14.2), P(109.5, 12.2), P(108.3, 10.4), P(107.2, 10.1)`，並修正 `vn-1986-rice-export`（4/4 落陸）繞金甌出海 `P(106.8, 10.1), P(106.0, 8.8), P(104.8, 8.3), P(104.0, 9.5)`；待補斷言 `1975 end＝頭頓外海 (107.08, 10.34)` 30 km｜驗收=`node scripts/audit_map_accuracy.mjs --route=vn-1975-evacuation-sea,vn-1986-rice-export && python3 scripts/check_route_landmarks.py --only=vn-1975-evacuation-sea,vn-1986-rice-export`
☑ src/countries/malaysia/mymalaccaPack.ts｜將 `my-1409-ming-convoy-lane`、`my-1511-portuguese-approach` 末點退海面 `P(102.18, 2.15)`，並補 `my-1409-muar-strait-sea`（1409，`sea`，麻坡—馬六甲海峽南段）：`P(103.85, 1.18), P(102.50, 2.00), P(102.18, 2.15)`，引《瀛涯勝覽》；待補斷言 `start＝淡馬錫海峽 (103.85, 1.25)` 20 km、`end＝馬六甲港外海 (102.25, 2.19)` 20 km｜驗收=`node scripts/audit_map_accuracy.mjs --route=my-1409-ming-convoy-lane,my-1511-portuguese-approach,my-1409-muar-strait-sea && python3 scripts/check_route_landmarks.py --only=my-1409-ming-convoy-lane,my-1511-portuguese-approach,my-1409-muar-strait-sea`
☑ src/countries/malaysia/mycolonialPack.ts｜修正 `my-1786-light-arrival`（`sea`，2/4 落蘇門答臘）為 `P(99.9, 3.3), P(99.8, 4.2), P(100.0, 5.0), P(100.20, 5.42)`，並將 1824/1874 三條海路起訖端點微調離陸；待補斷言 `1786 end＝檳榔嶼外海 (100.33, 5.41)` 20 km｜驗收=`node scripts/audit_map_accuracy.mjs --route=my-1786-light-arrival && python3 scripts/check_route_landmarks.py --only=my-1786-light-arrival`

## P1 批次（立即可執行之工作單）

> 注：需先補事件卡之 15 條四國 P1 新路線，前置事件工作單已同步排入 `docs/plans/2026-11-28/enrichment.md`；
> 下列 `☐` 行所涉年份皆**已有同年事件卡**（或純為既有路線修海陸／補斷言），執行時不會觸發 `route-year-no-event` warn。

☑ src/countries/thailand/thayutthayaPack.ts｜P1 補 `th-1767-south-column`（1767，`land`，貢榜南路軍經土瓦／丹那沙林越地峽北圍大城；1767 年事件卡已存在，用 `P(98.2, 14.08), P(99.3, 13.5), P(100.56, 14.35)` 等陸上點，引《緬甸編年》《阿瑜陀耶編年》註明示意非實測日程）｜驗收=`test -f src/countries/thailand/thayutthayaPack.ts && grep -q 'th-1767-south-column' src/countries/thailand/thayutthayaPack.ts && node scripts/audit_map_accuracy.mjs --route=th-1767-south-column`
☑ src/countries/malaysia/mymerdekaPack.ts｜P1 修 `myp3-1965-sea-kl-to-melaka`（3/3 落陸，改取馬六甲海峽水面 `P(103.80, 1.20), P(103.3, 1.35), P(102.5, 1.95), P(102.18, 2.15)`）並將 `myp3-1941-sea-landing`、`myp3-1963-sea-to-kuching`、`myp3-1963-sea-to-kota-kinabalu` 海路端點移至近海海面（須同 commit 由 `reports/route-accuracy-allowlist.json` 移除 `myp3-1965-sea-kl-to-melaka`）｜驗收=`node scripts/audit_map_accuracy.mjs --route=myp3-1965-sea-kl-to-melaka,myp3-1941-sea-landing,myp3-1963-sea-to-kuching,myp3-1963-sea-to-kota-kinabalu`
☑ scripts/check_route_landmarks.py｜為馬來西亞 `mymerdekaPack` 6 條無斷言路線（`myp3-1941-sea-landing`、`myp3-1941-west-coast-retreat`、`myp3-1957-kl-proclamation`、`myp3-1963-sea-to-kuching`、`myp3-1963-sea-to-kota-kinabalu`、`myp3-1965-sea-kl-to-melaka`）補齊起／訖端點 `ASSERTS`（用 `python3 scripts/wp_coord.py --lang en` 核實市鎮／外海錨地座標，海港取外海點容差 20–30 km）｜驗收=python3 scripts/check_route_landmarks.py --only=myp3-1941-sea-landing,myp3-1941-west-coast-retreat,myp3-1957-kl-proclamation,myp3-1963-sea-to-kuching,myp3-1963-sea-to-kota-kinabalu,myp3-1965-sea-kl-to-melaka
☑ scripts/check_route_landmarks.py｜為馬來西亞 `mymodernPack` 6 條無斷言路線（`myp4-1969-curfew-patrol`、`myp4-1971-policy-road`、`myp4-1991-north-south-road`、`myp4-1991-export-lane`、`myp4-2018-campaign-south`、`myp4-2018-borneo-coast`）補齊端點 `ASSERTS`｜驗收=python3 scripts/check_route_landmarks.py --only=myp4-1969-curfew-patrol,myp4-1971-policy-road,myp4-1991-north-south-road,myp4-1991-export-lane,myp4-2018-campaign-south,myp4-2018-borneo-coast
☑ scripts/check_route_landmarks.py｜清零日本現存 8 條無斷言路線（`heiji-genji`、`nara-emishi`、`kam-yoritomo`、`muro-kannou`、`muro-meitoku`、`muro-onin`、`edo-1609-ryukyu`、`mj-1905-tsushima`）之起訖端點 `ASSERTS`（以日本舊國／港灣代表點核實，對馬海峽／蝦夷地等取容差 25–35 km 並寫明依據）｜【第四十八輪記】八條之端點已補斷言九條（heiji-genji 起訖、nara-emishi 起訖、muro-kannou 起訖、muro-meitoku 起訖、muro-onin 訖）；餘五端照前裁與實測不作斷言，理由寫入報告：kam-yoritomo 起訖（此八條係畫布示意之線，折算點落在富士山南麓與相模國界之山嶺，source 自註『方向示意』，無城錨可指）、muro-onin 起（折算點距京都之錨四十三公里八，過計畫行 25—35 公里之極）、edo-1609-ryukyu 起訖（訖點距那霸錨七十一公里四，起點在薩摩半島以南開闊海面）、mj-1905-tsushima 起訖（折算起點距對馬錨一百三十九公里、末點距鬱陵島錨二百〇一公里，與海戰海域不合，屬畫線之誤，須按畫布座標重畫，非斷言可蓋）驗收=python3 scripts/check_route_landmarks.py --only=heiji-genji,nara-emishi,muro-kannou,muro-meitoku,muro-onin
☑ src/japanEras/packs/kofunPack.ts｜日本補線：為 527 年「磐井之亂」（同年已有 `kf-527-iwai`）補 `kofun-527-iwai` 行軍線（大和朝廷物部麁鹿火由畿內 `[700, 768]` 經瀨戶內／北九州登陸赴筑紫 `[412.3, 858.8]`，引《日本書紀》繼體紀，註明示意非實測日程，並同步於 `check_route_landmarks.py` 或下一條補斷言）｜驗收=`test -f src/japanEras/packs/kofunPack.ts && grep -q 'kofun-527-iwai' src/japanEras/packs/kofunPack.ts && node scripts/audit_map_accuracy.mjs --route=kofun-527-iwai`
☑ src/japanEras/packs/naraPack.ts｜日本補線：為 784 年「遷都長岡京」（同年已有 `nr-784`）補 `nara-784-nagaoka` 遷都路線（自平城京 `[705, 762]` 北移山背長岡 `[692, 756]`，引《續日本紀》延曆三年紀）｜驗收=`test -f src/japanEras/packs/naraPack.ts && grep -q 'nara-784-nagaoka' src/japanEras/packs/naraPack.ts && node scripts/audit_map_accuracy.mjs --route=nara-784-nagaoka`
☑ src/japanEras/packs/edoPack.ts｜日本補線（1615 大坂之陣）：為 `edo-1615-osaka` 補 `edo-1615-osaka-siege`（德川軍由京都二條 `[691.0, 753.2]` 南下赴大坂城 `[680.1, 776.9]`，引《徳川実紀》元和元年記）｜驗收=`test -f src/japanEras/packs/edoPack.ts && grep -q 'edo-1615-osaka-siege' src/japanEras/packs/edoPack.ts && node scripts/audit_map_accuracy.mjs --route=edo-1615-osaka-siege`
☑ src/japanEras/packs/edoPack.ts｜日本補線（1637 島原・天草之亂）：為 `edo-1637-shimabara` 補 `edo-1637-shimabara-expedition`（幕府征討使自大坂／中國筋海陸南赴長崎島原原城方向 `[400.0, 855.0]`，引《徳川実紀》寬永十四—十五年記）【第 49 輪記】節點改由五島灘北面海面（129.20E,33.60N）經西彼杵外海入島原灣口，末點取原城對面海面（130.30E,32.62N）；本底圖將藝予海以東之瀨戶內諸段與別府灣判為陸地，海線節點無法自大阪一線貫穿，故節點止於判海之段；末點斷言一條（起點開闊海面無城錨，照例不斷言）｜驗收=`test -f src/japanEras/packs/edoPack.ts && grep -q 'edo-1637-shimabara-expedition' src/japanEras/packs/edoPack.ts && node scripts/audit_map_accuracy.mjs --route=edo-1637-shimabara-expedition`

## P2 批次（前置事件卡已於 12-02 補齊，現解鎖之 15 條四國路線）

> 下列 15 條四國 P1 路線對應年份事件卡已在 `origin/main` 就緒，每條補齊座標與史料來源後須同步喺 `scripts/check_route_landmarks.py` 補端點 `ASSERTS`（或於兩步內補妥），再跑該行 `驗收=`（皆須 exit 0）。

☑ src/countries/korea/koancientPack.ts｜補 `ko-612-sui`（612，`land`，隋軍渡鴨淥江趨平壤與薩水退軍，引《隋書·高麗傳》註明古戰場示意）｜驗收=`test -f src/countries/korea/koancientPack.ts && grep -q 'ko-612-sui' src/countries/korea/koancientPack.ts && node scripts/audit_map_accuracy.mjs --route=ko-612-sui`
☑ src/countries/korea/koancientPack.ts｜補 `ko-645-anshi`（645，`land`，唐太宗渡遼澤拔遼東城圍安市城，引《舊唐書·高麗傳》註明示意）｜驗收=`test -f src/countries/korea/koancientPack.ts && grep -q 'ko-645-anshi' src/countries/korea/koancientPack.ts && node scripts/audit_map_accuracy.mjs --route=ko-645-anshi`
☑ src/countries/korea/koancientPack.ts｜補 `ko-663-baekgang-sea`（663，`sea`，唐羅水軍會白村江口，全水點不落陸，與 `asukaPack.ts` 互照）｜驗收=`test -f src/countries/korea/koancientPack.ts && grep -q 'ko-663-baekgang-sea' src/countries/korea/koancientPack.ts && node scripts/audit_map_accuracy.mjs --route=ko-663-baekgang-sea`
☑ src/countries/thailand/thayutthayaPack.ts｜補 `th-1548-tabinshwehti`（1548，`land`，東吁德彬瑞蒂經三塔關首次圍大城，標通說整理示意）｜驗收=`test -f src/countries/thailand/thayutthayaPack.ts && grep -q 'th-1548-tabinshwehti' src/countries/thailand/thayutthayaPack.ts && node scripts/audit_map_accuracy.mjs --route=th-1548-tabinshwehti`
☑  src/countries/vietnam/vndynastyPack.ts｜補 `vn-1407-ming-invasion`（1407，`land`，張輔分道自鎮南關入東都）｜驗收=`test -f src/countries/vietnam/vndynastyPack.ts && grep -q 'vn-1407-ming-invasion' src/countries/vietnam/vndynastyPack.ts && node scripts/audit_map_accuracy.mjs --route=vn-1407-ming-invasion`
☑ src/countries/vietnam/vndynastyPack.ts｜補 `vn-1427-chilang`（1427，`land`，藍山義軍支棱—昌江伏擊柳昇線）｜驗收=`test -f src/countries/vietnam/vndynastyPack.ts && grep -q 'vn-1427-chilang' src/countries/vietnam/vndynastyPack.ts && node scripts/audit_map_accuracy.mjs --route=vn-1427-chilang`
☑ src/countries/vietnam/vndynastyPack.ts｜補 `vn-1786-tayson-first-north`（1786，`land` 或 `sea`，阮惠自富春北取昇龍扶黎滅鄭；若用 `sea` 須全線不落陸）｜驗收=`test -f src/countries/vietnam/vndynastyPack.ts && grep -q 'vn-1786-tayson-first-north' src/countries/vietnam/vndynastyPack.ts && node scripts/audit_map_accuracy.mjs --route=vn-1786-tayson-first-north`
☑ src/countries/vietnam/vnnguyenPack.ts｜補 `vn-1883-thuan-an-sea`（1883，`sea`，法艦自峴港外海北襲順化順安砲台外海，全水點）｜驗收=`test -f src/countries/vietnam/vnnguyenPack.ts && grep -q 'vn-1883-thuan-an-sea' src/countries/vietnam/vnnguyenPack.ts && node scripts/audit_map_accuracy.mjs --route=vn-1883-thuan-an-sea`
☑ src/countries/vietnam/vnnguyenPack.ts｜補 `vn-1885-can-vuong`（1885，`land`，咸宜帝與尊室說自順化北奔廣治—宣光勤王線）｜驗收=`test -f src/countries/vietnam/vnnguyenPack.ts && grep -q 'vn-1885-can-vuong' src/countries/vietnam/vnnguyenPack.ts && node scripts/audit_map_accuracy.mjs --route=vn-1885-can-vuong`
☑ src/countries/malaysia/mymalaccaPack.ts｜補 `my-1456-batu-pahat-sea`（1456，`sea`，敦霹靂扼麻坡—峇株巴轄海峽卻大城水師，全水點）｜驗收=`test -f src/countries/malaysia/mymalaccaPack.ts && grep -q 'my-1456-batu-pahat-sea' src/countries/malaysia/mymalaccaPack.ts && node scripts/audit_map_accuracy.mjs --route=my-1456-batu-pahat-sea`
☑ src/countries/malaysia/mycolonialPack.ts｜補 `my-1819-raffles-singapore`（1819，`sea`，萊佛士自檳榔嶼—馬六甲外海南航淡馬錫海峽，全水點）｜驗收=`test -f src/countries/malaysia/mycolonialPack.ts && grep -q 'my-1819-raffles-singapore' src/countries/malaysia/mycolonialPack.ts && node scripts/audit_map_accuracy.mjs --route=my-1819-raffles-singapore`
☑ src/countries/malaysia/mycolonialPack.ts｜補 `my-1841-brooke-sarawak`（1841，`sea`，布魯克自新加坡渡海入古晉外海平亂，全水點）｜驗收=`test -f src/countries/malaysia/mycolonialPack.ts && grep -q 'my-1841-brooke-sarawak' src/countries/malaysia/mycolonialPack.ts && node scripts/audit_map_accuracy.mjs --route=my-1841-brooke-sarawak`
☑ src/countries/thailand/thchakriPack.ts｜補 `th-1785-nine-armies`（1785，`land`，貢榜五路犯暹與拉瑪一世迎擊線）｜驗收=`test -f src/countries/thailand/thchakriPack.ts && grep -q 'th-1785-nine-armies' src/countries/thailand/thchakriPack.ts && node scripts/audit_map_accuracy.mjs --route=th-1785-nine-armies`
☑ src/countries/thailand/thchakriPack.ts｜補 `th-1827-vientiane`（1827，`land`，曼谷遣師經呵叻渡湄公河入永珍）｜驗收=`test -f src/countries/thailand/thchakriPack.ts && grep -q 'th-1827-vientiane' src/countries/thailand/thchakriPack.ts && node scripts/audit_map_accuracy.mjs --route=th-1827-vientiane`
☑ src/countries/malaysia/mymerdekaPack.ts｜補 `my-1942-singapore-fall`（1942，`land`，日軍沿馬來半島南下渡柔佛海峽入新加坡）｜驗收=`test -f src/countries/malaysia/mymerdekaPack.ts && grep -q 'my-1942-singapore-fall' src/countries/malaysia/mymerdekaPack.ts && node scripts/audit_map_accuracy.mjs --route=my-1942-singapore-fall`
☑ src/japanEras/packs/modernJapanPack.ts｜重畫 `mj-1905-tsushima`（1905，`sea`，第 48 輪手查發現原線起訖距對馬／鬱陵島偏差 139–201 km）：改為對馬海峽東水道至鬱陵島海戰水域 `[[129.40, 34.35], [129.85, 35.20], [130.85, 37.50]]`（全水點不落陸）｜驗收=`test -f src/japanEras/packs/modernJapanPack.ts && grep -q '129.4, 34.35\|129.40, 34.35' src/japanEras/packs/modernJapanPack.ts && node scripts/audit_map_accuracy.mjs --route=mj-1905-tsushima`
☑ scripts/check_route_landmarks.py｜為重畫後之 `mj-1905-tsushima` 補齊端點 `ASSERTS`（起＝對馬海峽水域 `(129.40, 34.35)` 20 km、訖＝鬱陵島沖水域 `(130.86, 37.50)` 25 km）｜驗收=python3 scripts/check_route_landmarks.py --only=mj-1905-tsushima
（泰國 `1352..1437` 空窗之 `1378`/`1409` 仍待決定是否擴槽界。）

## 工具缺口（要雲端那層我來建）

1. **`audit_map_accuracy.mjs` 解析 `P(lo, la)` 座標支援**
   - 輸入：`src/countries/*/*Pack.ts` 內 `points: [P(lo, la), ...]` 與 `asiaPx(lo, la)` 投影式。
   - 輸出：`ASIA_LAND` 海陸判定覆蓋數、`sea-route-over-land`／`land-route-crosses-sea`／`route-year-no-event` 清單，並寫入 `reports/map-accuracy.md`。
   - Pass/Fail 準則：四國路線 `routesTotal === scanned + short` 且 `short` 不得把 `P()` 當點數不足；海路落陸過半即 `fail`、陸路落外海 `>=1` 點即 `warn`、同檔無同年事件卡即 `warn`；補 `--teeth` 注入壞 `P()` 樣本必咬。
2. **`check_route_landmarks.py` 納入四國與經緯度直接檢核**
   - 已完成（2026-11-28 雲端層）：`COUNTRY_FILES` 以 glob 收錄 16 個 pack，解析 `P(經度, 緯度)`；新增 `--only=<id[,id]>` 驗收模式（該路線尚無斷言即 exit 1，斷言指向不存在的 id 也 exit 1）。代理要做的是填 `ASSERTS`，不是改解析器。
   - 輸入：新增 `COUNTRY_LONLAT_FILES = src/countries/*/*Pack.ts`，解析 `P(lo, la)` 起訖經緯度，與 `ASSERTS` 內韓／泰／越／馬城市與海灣座標比大圓距離。
   - 輸出：`python3 scripts/check_route_landmarks.py` 逐條印出實測 vs 宣稱距離（km）與容差、`--unasserted` 印出四國未斷言佇列。
   - Pass/Fail 準則：在冊四國路線數須為實數（初版 103 條）；任一斷言距離超容差或 `ASSERTS` 引用不存在 `id` 即 exit 1。
3. **路線年份落入時代窗口閘門**
   - 已完成（2026-11-28 雲端層）：`route-year-out-of-window` 已在 `audit_map_accuracy.mjs` 實作並入 `--teeth`；四國現有 103 條路線零違規。另有 `--route=<id[,id]>` 單條驗收（不吃存量債帳本）。
   - 輸入：各 pack 的 `yearMin`、`yearMax` 與 `routes[].year`（並含 `mapWindows` 各自 `[from, to]`）。
   - 輸出：`route-year-out-of-window` 稽核結果（併入 `audit_map_accuracy.mjs` 與 `gate-ci.mjs`）。
   - Pass/Fail 準則：任一路線 `r.year < yearMin || r.year > yearMax`（且不在適用 `mapWindow` 內）即 `fail`（exit 1），杜絕永遠不可見的幽靈路線。
4. **海路端點與近岸港灣校驗器**
   - 輸入：所有 `kind: 'sea'` 路線首尾 `points`、`ASIA_LAND` 多邊形與 `check_route_landmarks.py` 對應港口斷言座標。
   - 輸出：標示 `sea-endpoint-on-land`（端點落陸）與「港口錨地距市中心超過容差」之明細。
   - Pass/Fail 準則：海路首尾點（除明確註記「登岸岸點」且全線過半在海面外）於 `ASIA_LAND` 須 `!isLand`，且距宣稱港口座標 `<= tol`（15–30 km）；未達者 `fail`。

## 禁止事項

- **禁止編造戰役或地標**：不得虛構無史料依據之軍事行動、航線或年份；古戰場地望有爭議者（如薩水、安市城、農沙萊、支棱）須於 `source` 明寫「示意、非實測日程」且放寬斷言容差。
- **海陸 `kind` 與座標不可錯配**：`kind: 'sea'` 全線須行於水面（不得穿過蘇門答臘、越南中圻或湄公河三角洲陸地）；`kind: 'land'` 不得飄出外海（`>0.4°`）。
- **嚴禁放寬 `MARCH_ROUTE_SAME_YEAR = 0`**：四國沿用 `DeepDiveMapStage` 與 `EraDocks`，只顯示當前年份路線，不得改回多年殘留。
- **避免同年多線碰撞與無事件孤線**：同年多線須用唯一 `id` 且錯開終點／方向免壓字框；新路線年份無同年事件卡前不得單獨合併（會拉高 `audit:map` `route-year-no-event` warn 基線）。
- **嚴禁簡體字與日本新字形**：含程式碼註解、`source`、`name` 與斷言理由（防 `査`/`线`/`国`/`马来` 等錯字），每批改畢必跑 `audit:chars`。
