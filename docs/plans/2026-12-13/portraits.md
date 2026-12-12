# 執行計畫（2026-12-13）— 頭像

本軌道工作為頭像補件與授權核對：授權口徑以 scripts/portrait_license.mjs 為準，NC／ND 不准。

本檔承襲 docs/plans/2026-12-12/portraits.md 之未完成 ☐ 行（原樣複製，含 blocked 標記；agent-queue 的待辦計數會排除 blocked 行）。

☐ 韓國 4 張（`ko-p-taejo`、`ko-p-sejong`、`ko-p-kimku`、`ko-p-synghman`）｜grok 依 `chosen` 參考像按 `_style/style-anchor.jpg` 轉繪 1024×1024，再用 `register_portrait.mjs` 逐張入庫（`basis` 抄 `basis_draft`）｜驗收=`node scripts/register_portrait.mjs --verify --country=korea`
☐ 泰國 5 張（`th-p-mongkut`、`th-p-chulalongkorn`、`th-p-rama7`、`th-p-phibun`、`th-p-taksin`）｜做法同上批，`th-p-phibun` 張要避開 1943 年刊物頁嘅報頭文字｜驗收=`node scripts/register_portrait.mjs --verify --country=thailand`
☐ 越南 4 張（`vnp4-baodai`、`vnp4-hochiminh`、`vnp4-ngodinhdiem`、`vnp2-lythuongkiet`）｜做法同上批；`vnp4-navarre` 無合格來源，**唔准改畫**，維持無圖退首字徽章｜驗收=`node scripts/register_portrait.mjs --verify --country=vietnam`
☐ 馬來西亞 5 張（`myp2-raffles`、`myp2-light`、`myp2-brooke`、`myp1-albuquerque`、`myp3-tunku`）｜做法同上批；`myp2-brooke` 係畫像非照片，轉繪時保留畫框邊界唔好裁走｜驗收=`node scripts/register_portrait.mjs --verify --country=malaysia`
☐ 全庫收口｜18 張全部入庫後跑 `npm run gates`，再把 `reports/gate-baseline.json` 嘅 `audit:portraits.linked`／`files` 基線由 352 更新為 370（`npm run gates -- --update-baseline` 只准喺其他閘門數字冇惡化時用）｜驗收=`node scripts/audit-portraits.mjs | grep -q 'fail 0, linked 370/370, files 370'`
