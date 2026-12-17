# enrich2 輪值報告

> `agent/enrich-imperial`（enrich2 軌道）排程輪值之逐輪記錄，格式依 `docs/agents/README.md` §6。
> 只記錄已執行指令的輸出；未經指令證實者不寫。舊輪次往後堆。

## 待辦摘要（每輪收工時更新，不超過 30 行）

- 佇列：`node scripts/agent-queue.mjs plan --track=enrich2` — 尚餘 42 條／共 54 條（已做 12）。
- 下輪先做：uamodernPack 第 1 階（檔內第 21 行，事件 3→≥7、人物 4→≥7），其第 2、3 階相鄰，可一氣連做；每階仍須分別通過驗收並個別提交。
- 工具注意：zh-wiki API 對本機 IP 限流；條目錨點改以直接抓頁面驗證（`zh.wikipedia.org/wiki/<編碼標題>`，`redirect:'manual'`，200／301 即存在）。部分中文條目僅存消歧頁（如斯維亞托斯拉夫一世、伊戈爾·留里克），此類不算錨點成立。
- 收尾必跑 `npx tsc -b`：本輪發現前輪（哥薩克包）誤將兩條 READINGS 格式條目置入 DETAILS，致 tsc 報錯，已於 108b2984 修正；下輪收工仍須跑 tsc 確認。
- 舊輪次往後堆；本節只寫「尚餘／下輪先做」。

## 【enrich2｜2026-12-17 06:34】

基準：3ddc4e9c → 本輪 HEAD：50b4ee85（3 個 commit）
工作區：`git status --porcelain` 輸出＝空

### 完成項目

1. **uacossackPack 第 1 階**（a3b34c5e）／`src/countries/ukraine/uacossackPack.ts`：補四事件（ua-1651 別列斯特奇科、ua-1659 科諾托普、ua-1667 安德魯索沃、ua-1775 毀滅新謝契）與三人物（維霍夫斯基、克里沃諾斯、卡爾內謝夫斯基）；事件 3→7、人物 4→7。驗收：`node scripts/country_check.mjs src/countries/ukraine/uacossackPack.ts --no-wiki --min-events=7 --min-people=7` → PASS（提交時跑；收工後再核同 PASS）。
2. **uacossackPack 第 2 階**（81e9b214）／同檔：補四事件（ua-1649 茲博羅夫和約、ua-1658 哈佳奇條約、ua-1708 巴圖林屠城、ua-1764 廢酋長之職）與一人物（彼得羅・多羅申科）；事件 7→11、人物 7→8。驗收：`… --min-events=11 --min-people=8` → PASS（提交時跑；收工後再核同 PASS）。
3. **uacossackPack 第 3 階**（50b4ee85）／同檔：補四事件（ua-1648b 科爾孫之捷、ua-1648c 皮利亞夫齊之捷、ua-1708b 卡爾十二世率軍入烏克蘭、ua-1768 俄土戰爭爆發）；事件 11→15、人物 8→8。驗收：`… --min-events=15 --min-people=8` → PASS（提交時跑；收工後再核同 PASS）。

三項均過 15 秒快閘：`agent-selfcheck` origin/main 命中 0、`agent-selfcheck --commits` 命中 0、`npm run audit:chars` 硬傷 0。全部新增僅用該包既有領域鍵與史料口徑（`source` 一律「通說整理，非逐字引文」或具名條目撮述），未動任何既有 `id`／`year`／`disputed` 值。

### 放棄清單

無。佇列下一項 uakyivanPack 第 1 階未領取：收工時剩 14 分鐘，新 Pack 七事件七人物連史料查證無法按時完成，依「不確定就跳過」跳過。

### 指標

uacossackPack 事件 3 → 15、人物 4 → 8；chars exit=0（`npm run audit:chars` 硬傷 0，三階段快閘各跑一次）；gates／tsc／build＝未跑（本輪任務指令僅跑快閘，不跑完整 gates）。

push：`git ls-remote` 與 `git rev-parse HEAD` ＝ 不一致（遠端 無／本機 50b4ee854acf1f2a61e364f4de8b855fee0937d0）
PR：無（分支未 push，由 harvest cron 統一推送）
下輪建議：由 uakyivanPack 第 1 階（檔內第 18 行）起做，其第 2、3 階相鄰可連做。
## 【enrich2｜2026-12-17 06:49】

基準：bbc36e50 → 本輪 HEAD：108b2984（4 個 commit）
工作區：`git status --porcelain` 輸出＝空

### 完成項目

1. **uakyivanPack 第 1 階**（bc16f3df）／`src/countries/ukraine/uakyivanPack.ts`：補柳別奇會議與卡爾卡河之戰兩事件、奧列格與蒙古先鋒三人物；事件 3→7、人物 4→7。驗收：`node scripts/country_check.mjs src/countries/ukraine/uakyivanPack.ts --no-wiki --min-events=7 --min-people=7` → PASS。
2. **uakyivanPack 第 2 階**（0d6fc429）／同檔：補 1132 姆斯季斯拉夫一世之歿、1169 基輔陷落、1253 丹尼爾加冕、1349 加利西亞－沃里尼亞王國亡四事件與姆斯季斯拉夫一人物；事件 7→11、人物 7→8。驗收：`… --min-events=11 --min-people=8` → PASS。
3. **uakyivanPack 第 3 階**（9c21d4e0）／同檔：補 ua-911 奧列格遠征君士坦丁堡與最初之羅斯條約（`disputed: true`，遠征之年 907／911 異說並存）、ua-980 弗拉基米爾即位與異教改革之敗（`disputed: true`，即位之年《往年紀事》記 980、《弗拉基米爾大公頌》記 978）、ua-981 西向拓境取佩列梅什利、ua-1147 莫斯科首見於編年史四事件；事件 11→15、人物 8→8。驗收：`… --min-events=15 --min-people=8` → PASS。錨點均以 zh-wiki 條目全文核對（奧列格、弗拉基米爾一世·斯維亞托斯拉維奇、莫斯科、尤里·多爾戈魯基），`source` 一律「通說整理，非逐字引文」；四事件均 `critical: false` 並附 note 說明不在 keyYears／territoryByYear 之列。
4. **fix（108b2984）**／`src/countries/ukraine/uacossackPack.ts`：收工跑 `npx tsc -b` 發現前輪（50b4ee85 一帶）誤將 ua-1708、ua-1708b 兩條 READINGS 格式條目（quote／source／layers）置入 DETAILS（型別 EraDetail），致 tsc 報錯；將兩條移回 READINGS（ua-1667 與 ua-1709 之間）。修正後 `npx tsc -b` exit=0、`country_check … uacossackPack --min-events=15 --min-people=8` 復核 PASS。此為跨輪修正，非佇列項。

三項佇列項均過 15 秒快閘：`agent-selfcheck origin/main` 命中 0、`agent-selfcheck --commits origin/main` 命中 0、`npm run audit:chars` 硬傷 0。全部新增僅用該包既有領域鍵（F.kyiv／F.galicia／F.steppe）與既有史料口徑，未動任何既有 `id`／`year`／`disputed` 值。

### 放棄清單

- uamodernPack 第 1 階未領取：第 3 階提交後剩 21 分鐘，扣收尾（tsc＋報告＋提交）約 6 分鐘，實剩約 15 分鐘；該階須事件 3→7、人物 4→7，且 zh-wiki API 限流中、條目錨點未驗證，依「不確定就跳過」跳過。

### 指標

uakyivanPack 事件 3 → 15、人物 4 → 8；chars exit=0（`npm run audit:chars` 硬傷 0，三階段快閘各跑一次）；`npx tsc -b` exit=0（收尾跑，含哥薩克包修正複核）；gates／build＝未跑（本輪任務指令僅跑快閘＋收尾 tsc，不跑完整 gates）。

push：分支未 push，由 harvest cron 統一推送。
PR：無。
下輪建議：由 uamodernPack 第 1 階（檔內第 21 行）起做，其第 2、3 階相鄰可連做；收尾必須跑 `npx tsc -b`。
