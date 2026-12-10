# 執行計畫（2026-12-10）— 地圖色塊幾何（示意框環逐 key 改善）

本檔由 `scripts/gen_work_orders.mjs` 產生，按 `audit_war_shape.mjs --json` 的去重 key 清單（共 26 個）逐 key 一單，供排程代理 `map` 領單執行。

工作規則：
1. 幾何改善只准改環的座標序列，不准改領域鍵、不准新增政權。
2. 每條的驗收同時斷言該 key 已無示意框環，且全庫 `audit:map` 維持綠。
3. 做完即跑該行驗收，exit 0 後把行首 `☐` 改 `☑` 並提交。

☐ asiaWarTerritory｜色塊 andaman 幾何改善：共 1 個環（計 5 點）被判定為示意框（最長共線段佔環周長過高或點數不足）；改繪為貼合史實疆域的曲折邊界，僅用既有領域鍵，不准憑空造政權；若環分布於其他源檔（無）一併修正｜驗收=node scripts/audit_war_shape.mjs --require=andaman && npm run audit:map
☐ asiaWarTerritory｜色塊 attu_kiska 幾何改善：共 1 個環（計 9 點）被判定為示意框（最長共線段佔環周長過高或點數不足）；改繪為貼合史實疆域的曲折邊界，僅用既有領域鍵，不准憑空造政權；若環分布於其他源檔（無）一併修正｜驗收=node scripts/audit_war_shape.mjs --require=attu_kiska && npm run audit:map
☐ asiaWarTerritory｜色塊 borneo 幾何改善：共 3 個環（計 35 點）被判定為示意框（最長共線段佔環周長過高或點數不足）；改繪為貼合史實疆域的曲折邊界，僅用既有領域鍵，不准憑空造政權；若環分布於其他源檔（無）一併修正｜驗收=node scripts/audit_war_shape.mjs --require=borneo && npm run audit:map
☐ asiaWarTerritory｜色塊 celebes 幾何改善：共 1 個環（計 9 點）被判定為示意框（最長共線段佔環周長過高或點數不足）；改繪為貼合史實疆域的曲折邊界，僅用既有領域鍵，不准憑空造政權；若環分布於其他源檔（無）一併修正｜驗收=node scripts/audit_war_shape.mjs --require=celebes && npm run audit:map
☐ asiaWarTerritory｜色塊 chishima 幾何改善：共 3 個環（計 25 點）被判定為示意框（最長共線段佔環周長過高或點數不足）；改繪為貼合史實疆域的曲折邊界，僅用既有領域鍵，不准憑空造政權；若環分布於其他源檔（無）一併修正｜驗收=node scripts/audit_war_shape.mjs --require=chishima && npm run audit:map
☐ asiaWarTerritory｜色塊 french_ic 幾何改善：共 2 個環（計 10 點）被判定為示意框（最長共線段佔環周長過高或點數不足）；改繪為貼合史實疆域的曲折邊界，僅用既有領域鍵，不准憑空造政權；若環分布於其他源檔（無）一併修正｜驗收=node scripts/audit_war_shape.mjs --require=french_ic && npm run audit:map
☐ asiaWarTerritory｜色塊 henan_w 幾何改善：共 1 個環（計 4 點）被判定為示意框（最長共線段佔環周長過高或點數不足）；改繪為貼合史實疆域的曲折邊界，僅用既有領域鍵，不准憑空造政權；若環分布於其他源檔（無）一併修正｜驗收=node scripts/audit_war_shape.mjs --require=henan_w && npm run audit:map
☐ asiaWarTerritory｜色塊 hongkong 幾何改善：共 1 個環（計 17 點）被判定為示意框（最長共線段佔環周長過高或點數不足）；改繪為貼合史實疆域的曲折邊界，僅用既有領域鍵，不准憑空造政權；若環分布於其他源檔（無）一併修正｜驗收=node scripts/audit_war_shape.mjs --require=hongkong && npm run audit:map
☐ eraRegions｜色塊 hubei_n 幾何改善：共 1 個環（計 6 點）被判定為示意框（最長共線段佔環周長過高或點數不足）；改繪為貼合史實疆域的曲折邊界，僅用既有領域鍵，不准憑空造政權；若環分布於其他源檔（無）一併修正｜驗收=node scripts/audit_war_shape.mjs --require=hubei_n && npm run audit:map
☐ asiaWarTerritory｜色塊 imphal 幾何改善：共 1 個環（計 4 點）被判定為示意框（最長共線段佔環周長過高或點數不足）；改繪為貼合史實疆域的曲折邊界，僅用既有領域鍵，不准憑空造政權；若環分布於其他源檔（無）一併修正｜驗收=node scripts/audit_war_shape.mjs --require=imphal && npm run audit:map
☐ asiaWarTerritory｜色塊 jp_home 幾何改善：共 3 個環（計 29 點）被判定為示意框（最長共線段佔環周長過高或點數不足）；改繪為貼合史實疆域的曲折邊界，僅用既有領域鍵，不准憑空造政權；若環分布於其他源檔（無）一併修正｜驗收=node scripts/audit_war_shape.mjs --require=jp_home && npm run audit:map
☐ asiaWarTerritory｜色塊 kanto 幾何改善：共 1 個環（計 11 點）被判定為示意框（最長共線段佔環周長過高或點數不足）；改繪為貼合史實疆域的曲折邊界，僅用既有領域鍵，不准憑空造政權；若環分布於其他源檔（無）一併修正｜驗收=node scripts/audit_war_shape.mjs --require=kanto && npm run audit:map
☐ asiaWarTerritory｜色塊 korea 幾何改善：共 1 個環（計 26 點）被判定為示意框（最長共線段佔環周長過高或點數不足）；改繪為貼合史實疆域的曲折邊界，僅用既有領域鍵，不准憑空造政權；若環分布於其他源檔（無）一併修正｜驗收=node scripts/audit_war_shape.mjs --require=korea && npm run audit:map
☐ asiaWarTerritory｜色塊 malaya 幾何改善：共 1 個環（計 4 點）被判定為示意框（最長共線段佔環周長過高或點數不足）；改繪為貼合史實疆域的曲折邊界，僅用既有領域鍵，不准憑空造政權；若環分布於其他源檔（無）一併修正｜驗收=node scripts/audit_war_shape.mjs --require=malaya && npm run audit:map
☐ asiaWarTerritory｜色塊 mengjiang 幾何改善：共 1 個環（計 6 點）被判定為示意框（最長共線段佔環周長過高或點數不足）；改繪為貼合史實疆域的曲折邊界，僅用既有領域鍵，不准憑空造政權；若環分布於其他源檔（無）一併修正｜驗收=node scripts/audit_war_shape.mjs --require=mengjiang && npm run audit:map
☐ asiaWarTerritory｜色塊 myanmar 幾何改善：共 1 個環（計 10 點）被判定為示意框（最長共線段佔環周長過高或點數不足）；改繪為貼合史實疆域的曲折邊界，僅用既有領域鍵，不准憑空造政權；若環分布於其他源檔（無）一併修正｜驗收=node scripts/audit_war_shape.mjs --require=myanmar && npm run audit:map
☐ asiaWarTerritory｜色塊 nansho 幾何改善：共 1 個環（計 11 點）被判定為示意框（最長共線段佔環周長過高或點數不足）；改繪為貼合史實疆域的曲折邊界，僅用既有領域鍵，不准憑空造政權；若環分布於其他源檔（無）一併修正｜驗收=node scripts/audit_war_shape.mjs --require=nansho && npm run audit:map
☐ asiaWarTerritory｜色塊 newguinea_n 幾何改善：共 2 個環（計 14 點）被判定為示意框（最長共線段佔環周長過高或點數不足）；改繪為貼合史實疆域的曲折邊界，僅用既有領域鍵，不准憑空造政權；若環分布於其他源檔（無）一併修正｜驗收=node scripts/audit_war_shape.mjs --require=newguinea_n && npm run audit:map
☐ asiaWarTerritory｜色塊 philippines 幾何改善：共 5 個環（計 32 點）被判定為示意框（最長共線段佔環周長過高或點數不足）；改繪為貼合史實疆域的曲折邊界，僅用既有領域鍵，不准憑空造政權；若環分布於其他源檔（無）一併修正｜驗收=node scripts/audit_war_shape.mjs --require=philippines && npm run audit:map
☐ asiaWarTerritory｜色塊 qingdao 幾何改善：共 1 個環（計 10 點）被判定為示意框（最長共線段佔環周長過高或點數不足）；改繪為貼合史實疆域的曲折邊界，僅用既有領域鍵，不准憑空造政權；若環分布於其他源檔（無）一併修正｜驗收=node scripts/audit_war_shape.mjs --require=qingdao && npm run audit:map
☐ asiaWarTerritory｜色塊 rabaul 幾何改善：共 4 個環（計 27 點）被判定為示意框（最長共線段佔環周長過高或點數不足）；改繪為貼合史實疆域的曲折邊界，僅用既有領域鍵，不准憑空造政權；若環分布於其他源檔（無）一併修正｜驗收=node scripts/audit_war_shape.mjs --require=rabaul && npm run audit:map
☐ asiaWarTerritory｜色塊 solomons_n 幾何改善：共 2 個環（計 11 點）被判定為示意框（最長共線段佔環周長過高或點數不足）；改繪為貼合史實疆域的曲折邊界，僅用既有領域鍵，不准憑空造政權；若環分布於其他源檔（無）一併修正｜驗收=node scripts/audit_war_shape.mjs --require=solomons_n && npm run audit:map
☐ asiaWarTerritory｜色塊 su_karafuto 幾何改善：共 3 個環（計 25 點）被判定為示意框（最長共線段佔環周長過高或點數不足）；改繪為貼合史實疆域的曲折邊界，僅用既有領域鍵，不准憑空造政權；若環分布於其他源檔（無）一併修正｜驗收=node scripts/audit_war_shape.mjs --require=su_karafuto && npm run audit:map
☐ asiaWarTerritory｜色塊 sumatra 幾何改善：共 8 個環（計 52 點）被判定為示意框（最長共線段佔環周長過高或點數不足）；改繪為貼合史實疆域的曲折邊界，僅用既有領域鍵，不准憑空造政權；若環分布於其他源檔（無）一併修正｜驗收=node scripts/audit_war_shape.mjs --require=sumatra && npm run audit:map
☐ asiaWarTerritory｜色塊 thailand 幾何改善：共 7 個環（計 44 點）被判定為示意框（最長共線段佔環周長過高或點數不足）；改繪為貼合史實疆域的曲折邊界，僅用既有領域鍵，不准憑空造政權；若環分布於其他源檔（無）一併修正｜驗收=node scripts/audit_war_shape.mjs --require=thailand && npm run audit:map
☐ eraRegions｜色塊 zhou_luoyi 幾何改善：共 1 個環（計 8 點）被判定為示意框（最長共線段佔環周長過高或點數不足）；改繪為貼合史實疆域的曲折邊界，僅用既有領域鍵，不准憑空造政權；若環分布於其他源檔（無）一併修正｜驗收=node scripts/audit_war_shape.mjs --require=zhou_luoyi && npm run audit:map
