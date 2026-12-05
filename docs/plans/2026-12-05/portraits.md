# 執行計畫（2026-12-05）— 頭像（暫不排程）

本檔係 2026-12-05 從機器佇列生成嘅執行計畫（`docs/plans/2026-11-28` 各軌道已見底）。每一行嘅「驗收」喺編寫時已即時跑過，確認**而家係紅**（未做就 exit 非 0），先至寫得落喺度；做完照規矩把行首 `☐` 改 `☑` 並同一 commit 送交，`scripts/plan_verify.mjs` 喺合併樹逐條重跑。

以下 9 條係由 `docs/plans/2026-11-28/portraits.md` 原樣搬來（`agent-queue.mjs plan` 只讀最新一個日期目錄，唔搬就會見唔到）。

☐ `scripts/fetch_pd_reference.py`｜新建：讀 `reports/portraits-pd-<國>.json` 嘅 `chosen`，用 `from qsrc import ssl_context` 落 Commons 原圖到**倉外** `~/.historyfirst-portrait-refs/<era>/<id>.<ext>`（嚴禁寫入 `public/`），逐筆印「來源｜授權｜尺寸｜md5」；`--list` 唯讀唔落盤；結尾要印「盤點 N 筆｜可落地 M 筆」呢一行｜驗收=`python3 scripts/fetch_pd_reference.py --list --country=korea | grep -q '可落地 4 筆'`
☐ `scripts/register_portrait.mjs`｜新建（即下面「工具缺口」第 3 條）：`--era --id --pack --basis` 單張原子入庫（驗 1024×1024 → 只產該張兩級縮圖 → 喺 `id:` 22 行視窗內插 `portrait`／`portrait_note` → 入 `manifest.json` 並重算 `count`），任何一步失敗即回滾；再加 `--selftest`（離線：用暫存副本證明缺圖／錯尺寸／漏 manifest 三種破壞都會回滾）同 `--verify --country=<國>`（唯讀：該國每個有 `chosen` 嘅人物都要有庫圖＋`_thumb` 兩級＋manifest 列＋pack 掛載，且庫圖 md5 **必須唔同於** Commons 原圖 md5）｜驗收=`node scripts/register_portrait.mjs --selftest`
☐ `scripts/audit-portraits.mjs`｜補下面「工具缺口」第 2 條嘅三項：（a）`_thumb/<era>/<id>-{80,192}.jpg` 兩級必存在；（b）`basis` 非空且不少於 6 字；（c）反向掃描資料檔 `portrait:` 路徑，未入 manifest 即 fail。三項各加一條 `--teeth` 探針（而家 4 條 → 7 條），並喺輸出末行印「探針 7 項」｜驗收=`node scripts/audit-portraits.mjs --teeth | grep -q '探針 7 項'`
☐ `scripts/gen_portrait_thumbs.mjs`｜加 `--check`（唯讀：manifest 每筆缺 80／192 縮圖即 exit 1 並列路徑；唔准改動現行產圖邏輯，亦唔准喺 `--check` 時寫檔）｜驗收=`grep -q -- '--check' scripts/gen_portrait_thumbs.mjs && node scripts/gen_portrait_thumbs.mjs --check`
☐ 韓國 4 張（`ko-p-taejo`、`ko-p-sejong`、`ko-p-kimku`、`ko-p-synghman`）｜grok 依 `chosen` 參考像按 `_style/style-anchor.jpg` 轉繪 1024×1024，再用 `register_portrait.mjs` 逐張入庫（`basis` 抄 `basis_draft`）｜驗收=`node scripts/register_portrait.mjs --verify --country=korea`
☐ 泰國 5 張（`th-p-mongkut`、`th-p-chulalongkorn`、`th-p-rama7`、`th-p-phibun`、`th-p-taksin`）｜做法同上批，`th-p-phibun` 張要避開 1943 年刊物頁嘅報頭文字｜驗收=`node scripts/register_portrait.mjs --verify --country=thailand`
☐ 越南 4 張（`vnp4-baodai`、`vnp4-hochiminh`、`vnp4-ngodinhdiem`、`vnp2-lythuongkiet`）｜做法同上批；`vnp4-navarre` 無合格來源，**唔准改畫**，維持無圖退首字徽章｜驗收=`node scripts/register_portrait.mjs --verify --country=vietnam`
☐ 馬來西亞 5 張（`myp2-raffles`、`myp2-light`、`myp2-brooke`、`myp1-albuquerque`、`myp3-tunku`）｜做法同上批；`myp2-brooke` 係畫像非照片，轉繪時保留畫框邊界唔好裁走｜驗收=`node scripts/register_portrait.mjs --verify --country=malaysia`
☐ 全庫收口｜18 張全部入庫後跑 `npm run gates`，再把 `reports/gate-baseline.json` 嘅 `audit:portraits.linked`／`files` 基線由 352 更新為 370（`npm run gates -- --update-baseline` 只准喺其他閘門數字冇惡化時用）｜驗收=`node scripts/audit-portraits.mjs | grep -q 'fail 0, linked 370/370, files 370'`
