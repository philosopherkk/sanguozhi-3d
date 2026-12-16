# 排程 Agent 規章（2026-11-11 立，OpenCode 原生排程）

> 本檔為五支排程 agent 的共同鐵律。各 agent 每輪開工前必讀本檔與 `AGENTS.md`。
> 執行環境：OpenCode 背景服務（桌面 app），本機模型 `strata/qwen4-35b-a3b-gsq-rco-q4_k_s`。
> 併發上限：**任何時刻最多一支** agent 執行（本機模型一次只載一個；由 `scripts/agent-run.sh` 互斥鎖把關）。
> 每支 agent 的逐步手冊在 `docs/agents/`（README.md 加各自的 `<key>.md`），排程提示只負責開工 bootstrap。

## 0. 真確性鐵律（最高優先，違反即本輪作廢）

1. **一字不虛**：任何事件、人物、年份、數字、疆域、路線，必須有一手史料或等同級公文書支撐。
   能在 Wikisource 逐字比對者方可逐字引用；取不到逐字原文，一律於 `source` 標
   「通說整理，非逐字引文」，並於 `note` 說明原因。
2. **有疑即標**：凡年份、數字、歸屬、名分有異說或爭議，必設 `"disputed": true`，
   並於 `note` 寫明分歧各說與出處，**絕不自行取定數**。寧可標爭議，不可編造確數。
3. **純正體中文**：全站（UI、資料欄位 name/note/source、程式註解）一律繁體中文書面語。
   禁簡體字、禁日本新字混入中文、禁粵語口語虛詞（嘅、唔、咗、咩、佢等）。
   寫完中文即跑 `node --experimental-strip-types scripts/audit-chars.ts`，硬傷必須為 0。
4. **史料分級**（詳見 `AGENTS.md`）：中國用《三國志》裴注／《後漢書》／《資治通鑑》／《晉書》等正史；
   日本用《日本書紀》《古事記》『吾妻鏡』《徳川実紀》法令與條約原文及防衛省戰史叢書等；
   軍記文學（《平家物語》等）可引但 `source` 須標「文學作品，非史實記錄」；**絕不用《三國演義》式二次創作**。
5. 近現代（中國 1912 起／日本 1868 起）用現代中文簡述＋三層意譯＋四段結構，出處用條約／法令／白書／公文書；
   分歧數字（南京事件、沖繩戰、英帕爾等）一律 `disputed`。

## 0.5 模型鐵律（與真確性同級）

**本專案所有排程 agent 只准由本機模型 `strata/qwen4-35b-a3b-gsq-rco-q4_k_s` 執行。**
不得改用、回退或借用任何雲端模型（poe／xai／openai／anthropic 等一律禁止）。理由：內容查證屬本機
資料，且本機模型可 24 小時輪值。

機制（已生效，實測過）：
- 每個排程 worktree 根目錄有 `.opencode/opencode.json`（已列入 `.gitignore`，各 worktree 一份），內容為
  1. `model` 與 `agents.build/plan/general/explore/title/summary/compaction` 全部 pin 在
     `strata/qwen4-35b-a3b-gsq-rco-q4_k_s`；**尤其 `explore`／`general` 等 subagent 與 `title`／`summary`／
     `compaction` 等輔助 agent 不會自動繼承工作階段的模型**，未 pin 就會偷偷用雲端模型（實測過會漏）。
  2. `policies`：先 `provider.use * deny`，再 `provider.use strata allow`——其他 provider 從目錄中消失，
     選了會直接報 `Model unavailable`，不是提示而是硬擋。
- 排程工作階段（session）本身亦已存 `model=strata/qwen4-35b-a3b-gsq-rco-q4_k_s`。
- 該鎖定檔由 **root 擁有、444、並設 `schg`（系統不可變旗標）**：連檔案擁有者都無法修改或刪除
  （`chmod`／`rm`／`git clean` 對它會報 `Operation not permitted`）。有一支 root LaunchDaemon
  （`com.historyfirst.model-watchdog`，每 15 分鐘）負責驗證內容、把被改動的排程與會話模型改回來，
  並在無法自動修復時發 macOS 通知。所以：
  - 看到 `Operation not permitted` 之類錯誤，**不要設法解除旗標**（你也解不了），照 §0.5 self-check
    的規定停止並報告即可。
  - **不要嘗試以 `git clean -fdx`、`git reset --hard` 之類動作動它**：兩者都不會動到它。

每輪開工 self-check（缺檔即停止本輪並在報告說明，**絕不可自行刪除或改寫此檔以繞過限制**）：

```bash
test -f .opencode/opencode.json \
  && grep -q '"action": "provider.use", "resource": "\*", "effect": "deny"' .opencode/opencode.json \
  && grep -q '"resource": "strata", "effect": "allow"' .opencode/opencode.json \
  && echo MODEL_LOCK_OK || echo MODEL_LOCK_MISSING
```

兩條都要核（只查 strata 存在，擋不住「留 allow、抽走 deny-all」的改動）。
該檔權限為 `444`（唯讀）。若遭破壞，由使用者或協調者跑
`sh ~/.agent-runtime/ensure-model-lock.sh` 復原；**agent 不准自行復原或改寫**。
（2026-12-06 該檔與整個 runtime 目錄已遷至 `~/.agent-runtime/`：舊位 `~/Documents/my-project/.agent-runtime/`
受 macOS TCC 保護，而執行代理嘅 app 無「Documents Folder／Full Disk Access」授權，代理一讀就 `Operation not permitted`。）

若任何工具回報 `Model unavailable` 或 `Blocked by configuration policy`：**即視為本輪失敗**，
於報告貼出訊息原文；不准改用其他模型續跑，不准嘗試解除鎖定。

## 1. 工作區與交付紀律（每支 agent 相同）

- 各 agent 有專屬 git worktree 與 branch（見下表），**絕不 `cd` 去別人的 worktree 或主 checkout**。
- 開工序：
  1. `git status` → 若工作區有非本 agent 的改動（且非本輪自己產出）→ **停止本輪並於報告說明**。
  2. `git fetch origin`；`git switch <本branch>`；`git rebase origin/main`（有衝突先解或 abort 後報告）。
  3. 做事（見各自任務）。**每一批 2–4 條就 commit 一次**（runner 曾多次做完未落盤）。
  4. push 到自己的 branch，**核實落地**：`git ls-remote --heads origin <branch>` 的 SHA
     必須等於 `git rev-parse HEAD`；不等＝本輪失敗，報告貼出 push 完整輸出。
     禁 `--force`；rebase 後只准 `--force-with-lease`。
  5. 無 OPEN PR 就 `gh pr create --base main --head <branch>`；回報貼 PR URL 與
     `gh pr view <n> --json state,mergeable` 實際輸出。
- **每輪係限時式批次**：開工先 `sh scripts/agent-run.sh start <key>`（攞鎖，預設預算 45 分鐘），
  做完一項就跑 `left <key>`：印 `LEFT` 即刻領下一項，印 `TIMEUP`／`STOP`／`NOT_OWNER` 先收尾落盤。
  唔使為跑滿預算而找事，亦唔好做滿 4 項就早收；細節見 `docs/agents/QUICK.md`。
- 禁改：`reports/gate-baseline.json`、`scripts/audit-*`、`scripts/gate-ci.mjs` 的門檻、
  `AGENTS.md`、`.cursorrules`、`.opencode/opencode.json`（模型鎖定，見 §0.5）（除非使用者明令）。禁跑任何 `--update-baseline`。

## 2. 閘門（每輪收尾必跑，記前後數字，只准降不准升）

```
npm run gates          # 總閘門（與 reports/gate-baseline.json 比較，惡化即失敗）
npm run build          # 必須 exit 0
npm run lint           # 0 error
```

個別閘門：`audit:event-depth`、`audit:detail-depth`、`audit:reading-layers`、`audit:chars`、
`audit:quotes`、`audit:wiki-links`、`audit:chengyu-coverage`、`audit:map`、`audit:war-shape`、
`audit:ranges`、`audit:geo`。**本輪負責的指標要往下走，其餘指標不得上升。**

## 3. 查證工具

- `python3 scripts/qsrc.py 後漢書/卷71 '大賢良師'`（中文逐字核對 Wikisource）
- `python3 scripts/qsrc.py --host ja.wikisource.org --search <詞>`（日本史料）
- `node scripts/exa.mjs search "<查詢>" --num 5`（語意搜尋，金鑰自 `~/.exa_api_key` 三層查找；
  **Exa 回傳為二手網頁，只用來找「一手引文在哪」與「學界爭議在哪」，引文仍要回到原典逐字核對**）。
- 維基連結死活：只信 MediaWiki API `action=query&redirects=1&titles=` 的 `missing` 欄；
  **HTTP 200 不等於條目存在**。

## 4. 五支 agent、職責與檔案擁有權

| Agent (branch) | 任務 | 主要負責檔案 | 主閘門 |
|---|---|---|---|
| `agent/enrich` | 內容加厚（敘事三段、三層意譯、詳情、人物維基連結、成語覆蓋） | 各 `*/data/timeline*.ts`、`readingLayers`、`detail`/`details`、`studentEvents`、`src/chengyu/data/idioms.json`、人物 `wiki` 欄 | `audit:event-depth`、`audit:detail-depth`、`audit:reading-layers`、`audit:chengyu-coverage` |
| `agent/map` | 疆域／版圖精度（示意邊界、era rings、勢力控制幾何、底圖） | `src/geo/**`、`src/data/territory/**`、`src/data/{provinces,basemapProvinces,territoryControl,historicalBasemaps}.ts`、imperial `realmRanges/outerRings/tangRings/yananRing/liaoWest/warlordRanges/modernChina.ts`、sengoku `regions/tracedDomains/codhKokugunMeshes`、bakumatsu 藩域 mesh、`jpDomains.ts` | `audit:war-shape`、`audit:geo`、`audit:ranges` |
| `agent/march` | 行軍／進軍路線（陸海路徑、箭頭座標、路線年份與事件對齊） | `src/data/marchRoutes.ts`（僅 `CHINA_MARCH_ROUTES` 與型別）、各 `*/data/marchRoutes*.ts`、imperial `routesSuitang/routesNanbei/line/waypoints.ts`、`src/components/map/RouteOverlay.tsx`、`MapRouteLegend.tsx` | `audit:map`（路線海陸與年份一致性） |
| `agent/accuracy` | 內容正確性查證（引文可核性、出處、年份、數字口徑、死鏈） | 任何資料檔的 `source`／`note`／年份欄與維基連結；**只准三類修改：加出處、降調措辭、修死鏈**；不新增敘事 | `audit:quotes`、`audit:wiki-links` |
| `agent/ui` | 簡易版「時光機」介面（手機排版、kid 層，工作單在 `docs/plans/<日期>/ui.md`） | `src/kid/{strings.ts,icons.tsx,KidShell.tsx,uiMode.ts,stories.ts,useKidStories.ts}`、`src/lib/timelineBridge.ts`、`scripts/audit_kid_ui.mjs`、`scripts/kid_probe.mjs`；手機整頁捲動規範見本檔 §6 | `audit:kid-ui`、`audit:mobile` |

### 檔案衝突帶（map 與 march、accuracy 與 enrich 共用檔的協調）
- `src/data/marchRoutes.ts` 同時含路線（march）與 `FRONTIER_ZONES` 疆域（map）：**march 只動路線與型別、map 只動 `FRONTIER_ZONES`**。
- imperial 各 pack 與 japan deep-dive 各 pack 同檔含 `routes:`（march）與 `snapshots/control/domains`（map）：**各改各欄，勿動對方欄位**。
- 地圖類 `.tsx`（Map2D、各 Map/Stage/Docks）同時渲染疆域與路線：改動前先 `git fetch`＋rebase，盡量只改自己那段；無法避免時於 PR 說明。
- `accuracy` 與 `enrich` 可能動到同一資料檔的不同欄位（accuracy 改 source/note/年份、enrich 改敘事）：各在自己 branch，靠 rebase 解衝突。

## 5. 併發時鐘（OpenCode 排程，Asia/Hong_Kong，皆於整點 :10 觸發）

設計使**任一時刻最多一支**執行：2026-11-29 起改為 24/7 輪值——每個鐘頭 `:10` 恰好得一支開工，五支按存量加權輪流，24 個鐘頭全部排滿，構造上不會有兩支同一鐘點起跑。單輪預算 45 分鐘（`HF_AGENT_BUDGET_MIN`，2026-11-30 由 60 調低），另外 15 分鐘是留給下一支準時開工的緩衝；配合「限時式」工作量（`docs/agents/QUICK.md`：做到 `left <key>` 印 `TIMEUP` 才收工），一輪應該用滿 45 分鐘而不是做滿 4 項就走。鎖的活性規則兜底（本機模型每步約 2 至 3 分鐘；v5 精簡 prompt 之後實測單輪 8 至 38 分鐘）。2026-11-18—19 曾連環 BUSY 三輪：排程工作階段實際開工可遲 50—90 分鐘，舊鎖只按開工時間判「仍在跑」，把後續輪次卡死，故改為下述活性規則：

- 開工未滿 45 分鐘：視為仍在跑。
- 45 至 90 分鐘：只有鎖主在最近 35 分鐘內跑過 `left <key>` 才算仍在跑。
- 滿 90 分鐘（`HF_AGENT_HARD_MIN`）：一律視為已死。外部收割程式（見下）會中止該 session 並釋放鎖。
- 心跳只有鎖主自己跑 `left <key>` 才會刷新；別人誤跑只會收到 `NOT_OWNER`。

下一支開工時若鎖仍有效，`start` 會等最多 100 秒並印 `WAIT`（提示原樣重跑一次）。預設 `HF_AGENT_MAXWAIT_MIN=0`，即不累計等待，直接印 `BUSY` 放棄本輪；五支排程 prompt 的第 5 步都寫明「非 GO 就立刻停止」。所以某一輪跑超時只會令下一個鐘點空跳一輪，不會疊上去。

| Agent | cron | 每日次數 |
|---|---|---|
| `agent/enrich` | `10 0,3,6,9,11,13,16,19,22 * * *` | 9 |
| `agent/accuracy` | `10 2,4,8,12,17,21 * * *` | 6 |
| `agent/march` | `10 1,5,10,14,18,20 * * *` | 6 |
| `agent/map` | `10 7,15,23 * * *` | 3 |

每日共 24 輪整點骨幹（2026-12-01 裁定停用簡易版、`ui` 軌道功成身退，把 3 輪配額全數撥予內容與行軍線；每小時 `:10` 一支、無連鐘點），另加**無縫接力調度器**（`scripts/relay-dispatch.mjs`，每 5 分鐘 `*/5 * * * *` 以 0-token shell 自動化檢查）：
- 正式 `:10` 輪預算調為 **30 分鐘**（`sh scripts/agent-run.sh start <key> 30`），且四支軌道全面**取消「上限 12 項」限制**（純受 `left <key>` 的 `TIMEUP` 控制；過去 `accuracy` 3 分鐘做完 12 條就空等 50 分鐘）。
- 任何一輪提早結束、只要鎖已放開、模型在線且距下一輪 `:10` ≥ 18 分鐘（且避開 07:50–08:35 每日收割窗），接力排程即依權重（`enrich:9, accuracy:6, march:6, map:3`，自動略過已真空的計畫軌道、絕不連投同一支）起出 12–28 分鐘接力輪，讓本機模型 24/7 近乎無間斷跑滿而絕不雙開。
- **每日 08:00 統一推送一次**（2026-12-01 起）：四支代理只在本機 `agent/<key>` commit，**收工不執行 `git push`**，免除全天候輪次重複觸發 Vercel 預覽而爆額度；`vercel.json` 亦停用 `agent/*` 與 `harvest/*` 自動部署，只讓 `main` 建置。每日 `08:00`（`0 8 * * *`）由 `每日收割 agent 分支` 執行 `harvest-agents.mjs --apply --and-land --wait=35`，全站每日只向 GitHub／Vercel 推送並部署一次。
- 舊版單輪 45 分鐘預設（`HF_AGENT_BUDGET_MIN`）保留作未傳 `$3` 時的兜底。

除四支 agent 之外，仲有兩條唔使模型嘅排程（都係 OpenCode automation，唔入 root 登記表，watchdog 唔會碰）：
每日 08:00 跑統一收割落地（`0 8 * * *`）、每小時 `:15` 跑補跑哨兵（`15 * * * *`，見 §5，避開 08 時段）。
補跑選 `:15` 唔係隨便揀：嗰一刻去下一條整點排程仲有 55 分鐘，夠一輪 20 分鐘嘅補跑收口放鎖；
`:55` 就只得 15 分鐘，補跑一定撞住下一支（`--selftest` 有呢兩格）。模型本身嘅存活由使用者層
LaunchAgent `com.historyfirst.strata-keepalive`（300 秒）負責，詳情見 `~/.historyfirst-reaper/keepalive.sh`。

改頻率時務必維持兩條：「同一鐘點至多一支起跑」同「同一支不要連續兩個鐘點」。cron 一改，watchdog 才會用新提示重建排程（只改提示文字不會被發現）；改完記得 `sh stage-v2.sh` ＋ `sudo sh /tmp/hf-install-v2/install.sh`，否則 root 登記表仍係舊 cron，watchdog 十分鐘內會把 live 排程改返舊值。

### 每日收割（把五支的成果收成一個 PR）

一天 24 輪，未合併的 commit 累積很快，故每天固定把 `agent/*` 收成一個 PR。指令一律由人工或排程在**任何一支 agent 工作區**執行（預設唯讀，只報告每支領先多少 commit、能否零衝突、各 `hard` 閘門現值）：

- `--apply`：用 `git merge-tree` 在 object DB 內起出合併樹，不佔用工作區、不碰任何 agent 工作區；有衝突即中止。零衝突才建立單一個 commit，**推送前必在合併樹跑 `npm run gates`**，惡化即中止不推，通過才 push `harvest/<日期>` 並開 PR。
- `gh pr merge --rebase`（人工確認 CI 後執行，保留 PR 紀錄）。
- `--land=<PR>`：先反查 PR 狀態為已合併，再把 `agent/*` 重建到 main 並 `git worktree repair`。漏跑這一步，下一輪就會由舊基線 rebase，把 main 上的 commit 全部重寫。
- `--rebuild=<key,key|all>`：補跑被跳過的分支。合併後該支又跑了新一輪（兩棵樹不同）即跳過，留待下一輪收割。
- 重建的判準是**內容佐證**：`merge-tree(main, agent/<k>)` 的樹 oid 等於 main 的樹 oid，即證明該支內容已全數在 main，此時才 `--force-with-lease`。祖先關係不可作為證據——rebase 式合併重寫 sha，`agent/*` 的 commit 永遠不會成為 main 的祖先。
- 收割工作區固定在 `../harvest-agents`，隔天以 `checkout -B harvest/<新日期>` 重複使用；每日 06:35 由排程自動化跑一次收割報告。
- 寫入模式（`--apply`／`--land`／`--rebuild`）會先取得同一把互斥鎖（鎖主記作 `harvest`）：收割要起工作區、跑完整閘門、開 PR，前後可達十餘分鐘；期間若讓 `:10` 的排程開工，對方會以舊 main rebase，等 PR 落地後必在 append-only 檔案（`reports/source-audit.md`、`scripts/quote-audit-ledger.json`、工作單）撞衝突（11-30 實錄）。有人持鎖時預設立即放棄（exit 6），`--wait=<分鐘>` 可改等。被擋的 agent 依 `BUSY` 指示回報「因 harvest 仍在執行而跳過」即可，不算故障。
- `--apply` 與 `--land` 是兩次執行，中間的 CI 空檔（實測約四分鐘）鎖是放開的，`:10` 的排程仍可能插隊開工，等 `--land` 把 `agent/*` 重建到 main 時，那一輪就落在舊基線上（11-30 21:10 的 enrich 正是這樣插進來）。要一次做完用 `--apply --and-land`：腳本自己輪詢 `statusCheckRollup` 等到綠燈再落地，全程不放手（每 20 秒刷新心跳，`--ci-wait=<分鐘>` 預設 20）。判讀只看 `conclusion`：Vercel 的「Deployment rate limited」是額度不是程式碼，列為可忽略並印提示；真紅燈則不落地（exit 4），PR 留著人工處理。

### 產出哨兵（零產出偵測）

排程「正常觸發」與「有成果」是兩件事，而排程側永遠報正常。11-29 夜至 11-30 晨，本機模型（Strata.app 傾聽 `127.0.0.1:47831`）停擺，五支 automation 全部 `last_outcome=fired`、`failures=0`、`run_count` 照加，整晚卻零 commit；事後只能靠 watchdog log 的連環「本機模型 endpoint 不可用」與分支頭時間才看得出。判測因此寫進收割報告（唯讀報告自帶，`--check-output` 為只看哨兵、靜默時 exit 3 的形態）：

- 判準：由排程登記表（root 的 `schedule-registry.json` 為準，讀不到退回內建值）取各支 cron，數「距上一次成果至今應已觸發幾多輪」，達到門檻（`--silent=N`，預設 2 輪）即判靜默。上次成果以**主線上的收割 commit** 為主來源（`--land` 會把每支分支頭指回 main，只看分支頭會讓一支停擺被其他支掩蓋），查無紀錄才退回分支頭時間，報告會註明用的是哪個。
- 靜默時自動探測本機模型端點（`~/.config/opencode/opencode.json` 的 strata `baseURL`／`apiKey`）：`🔴 端點不可用`＝靜默失敗，要立刻修（把 Strata.app 開回來）；`🟠 端點正常`＝可能只是佇列已空或每輪都被 BUSY 擋，查該軌道的 agent 報告即可。`--no-probe` 可關掉探測。
- 同一種靜默每 6 小時只記帳一次到 `~/.historyfirst-reaper/harvest-alerts.log`（判準是「上次報過的那次靜默之後有沒有出新成果」，出新成果就會再報），避免 06:35 排程與人工重跑把同一件事寫好幾遍。
- 五支同時靜默會另印一行提示：那通常是排程側或模型側整體故障，不是五支剛好同時沒事做。

### 互斥鎖與自檢工具

- `sh scripts/agent-run.sh start|left|end <key>`：鎖檔 `$HOME/.historyfirst-agent.lock`，`start` 印 `GO`、`WAIT` 或 `BUSY`，`left` 印 `LEFT`、`TIMEUP`、`STOP` 或 `NOT_OWNER`。活性規則是「未滿 45 分鐘算在跑；45—90 分鐘要看 35 分鐘內有無心跳；滿 90 分鐘一律已死」，`scripts/harvest-agents.mjs` 讀同一份規則（改一邊要改另一邊，`--selftest` 會用 `agent-run.sh left` 實測兩邊判定是否一致）。
- 收割程式 `~/.historyfirst-reaper/reap.py`（使用者層 launchd，每 10 分鐘）：鎖開工滿 90 分鐘就呼叫 `/api/session/<id>/interrupt` 中止鎖主，把該 worktree 未 commit 的改動以 `git stash push -u` 保存（避免下一輪因工作區不乾淨而停擺），再刪鎖。紀錄在 `~/.historyfirst-reaper/reaper.log`。。
- `node scripts/agent-selfcheck.mjs [base]`：查新增行的簡體字、粵語虛詞（`src/`）、拉丁亂碼、工具呼叫殘骸、衝突標記，並列出新漢字供人工核對。只看已追蹤或已 `git add` 的檔案。
- 快速卡 `docs/agents/QUICK.md`（約 45 行）：**每輪唯一必讀**，已寫進五支排程 prompt 的第 6 步；完整手冊只在 QUICK 講不清楚時讀開頭「速查」段（最多 30 行），不整檔讀入。
- 省 token 守則：長輸出重導向後只看 `tail -n 20` 並另 `echo exit=$?`，絕不用管線接 `grep`；不用內嵌 Python 印明細，改用 `agent-queue.mjs`／`agent-report.sh`。一輪嘅上限係鎖嘅預算（45 分鐘）而唔係項數，詳見 QUICK.md。
- 統一佇列 `node scripts/agent-queue.mjs [key]`：agent 不再自行設計工作，照佇列第一項做。
- 模型鎖核對 `node scripts/agent-model-check.mjs`：比對鎖檔內容與權威 registry，取代只看檔案是否存在。
- 報告骨架 `sh scripts/agent-report.sh <key> <BASE>`：數字由指令抓，模型只補文字。
- commit 標題自檢 `node scripts/agent-selfcheck.mjs --commits origin/main`；gates 內有 `audit:commit-msgs` 閘門。
- 單閘門快驗 `npm run gates -- --only=<閘門名>`（收工仍要跑全量）。
- 每日收割 `node scripts/harvest-agents.mjs`：預設唯讀報告（五支分支領先多少、有無衝突、產出哨兵）；`--apply` 用 `git merge-tree` 起合併樹、於 harvest 工作區跑完整 gates，通過才推 `harvest/<日期>` 分支開單一 PR；`--land=<PR>` 才併入，並把遠端 `agent/*` 重建到 main ＋ `git worktree repair`；`--check-output` 只看產出哨兵（見上），`--and-land` 讓 `--apply` 等到 CI 綠燈就在同一把鎖下落地，`--selftest` 自檢新邏輯（cron 解析、輪數、告警去重、CI 判讀、鎖活性與 `agent-run.sh` 的一致性）。24/7 之後每日可累積二三十條 commit，不會自行消失，需每日收割一次。
- 重建 `agent/*` 的兩條證路（12-01 修）：舊版只認「`merge-tree(main, agent/k)` 嘅樹 oid ＝ main 樹」，但 **squash 式落地之後** append-only 檔（`source-audit`／`quote-audit-ledger`／`citations`／`timeline.json`）必然撞衝突，道門會永久拒絕（當日 enrich 被卡喺舊基線）。故加第二條：把該支改過嘅檔逐行核對 — 新增行要全部喺 main、講好刪走嘅有意義行要唔喺 main — 證明成立先 `force-with-lease`。同一套證明亦用在「工作區未推 N 條」呢道門（cron 係先 rebase 再搶鎖，收到 BUSY 就停工，本地往往領先一條「其實就係 main」嘅 commit）。
- 判讀 CI 只認 `conclusion` 會出事（12-01 實錄：`--and-land` 空等 20 分鐘不落地）：Vercel 係 **commit status**，喺 `statusCheckRollup` 入面只有 `state` 欄（`SUCCESS`／`PENDING`），無 `status`／`conclusion`；`gh` 間中仲會吐一個全空物件。判讀要三種拼法都讀，空物件當無此檢查。
- **補跑被吃掉嘅時段** `node scripts/harvest-agents.mjs --catch-up`：模型缺席（Strata 未開）嘅時段
  會照樣報 `fired`、`run_count` 照加而零成果（11-30 實錄：00:06–08:02 八輪全部 `ECONNREFUSED`）。
  本模式喺端點返嚟之後，俾嗰個時段多一次機會：貼一條一分鐘後嘅一次性排程，該輪照搶 `agent-run.sh`
  鎖，構造上唔會出現兩支同時工作。判準係**睇成果，唔睇觸發欄位** — 該軌道最近一個已過去 25 分鐘
  嘅時段之後冇新 commit 先補（12-01 教訓：觸發欄位喺模型缺席時會講大話，靠佢一定誤判）。
  四道閘，缺一即唔補（報告會印出跳過原因）：
  1. **存在證明** — 狀態檔記每條自動化 id 首次見到嘅時間與上次 `runCount`；新 id 或 `runCount` 倒退
     代表啱啱俾人 `repost-automations.py` 重貼過，「佢嗰時有冇跑」無從證明 → 唔補（12-01 凌晨
     23:53 重貼令 22:10／23:10 被當「從未觸發」，補咗兩輪反而餓死 01:10 march 同 02:10 ui）；
  2. **唔准食咗下一輪** — 距任何一條整點排程不足 25 分鐘（`--lead`）就唔補。補跑輪嘅預算係
     20 分鐘（`--catch-budget`，寫入鎖檔第四行，`agent-run.sh` 睇 `left` 時照嗰行判 TIMEUP），
     所以補跑排程要喺 `:15` 觸發（`15 * * * *`）：嗰一刻距下一檔 55 分鐘，補得完；`--selftest`
     已經計住呢兩格（`:15` 得 55 分鐘、`:55` 得 15 分鐘）；
  3. **冷卻與上限** — 同一支 180 分鐘內唔補第二次（`--cooldown`）、24 小時最多 2 次（`--per-day`），
     防住「佇列真係空」變成每個鐘燒一輪；
  4. **避開每日收割** — `:35` 嗰個鐘（預設 `--skip-hour=6`）唔補，唔然補跑會撞入 `--apply` 揸鎖
     嘅時段，成日就冇 Harvested。
  狀態與報告喺 `~/.historyfirst-reaper/catch-up.state.json`／`catch-up.log`（後者係每次 tick 嘅快照，
  首行寫住「下一條排程幾多分鐘後」）。12-01 之前嘅狀態檔名與鍵格式已唔同，舊檔會自然廢止。
- 早期收工都要記帳（12-01 修）：有人揸鎖、模型唔通呢兩個 return 之前，先把五條自動化寫入狀態檔。
  存在證明係由「首次見到」開始累積，如果連食幾輪早收都唔寫檔，狀態檔永遠建唔起來，到真需要補跑
  嗰陣就一律判「歷史未知」而補唔到。首行亦會寫明邊支揸鎖、仲要等幾多分鐘先放鎖（之前係
  `[object Object] 正在持鎖`，睇 log 嘅人無從判斷）。
- 佇列工具：`scripts/audit_event_depth.mjs`（enrich）、`scripts/quote-audit-ledger.json`（accuracy）、`scripts/check_route_landmarks.py --unasserted`（march）、`scripts/check_ring_landmarks.py --unasserted`（map）、`scripts/wp_coord.py`（查座標）。

## 6. 教訓（每條都付過學費）

1. 做完未 commit／push＝零交付：每 2–4 條落盤。
2. 開放式跨模組任務易零產出：收窄成「單檔＋明確佇列＋一輪做得完」。
3. 簡體字 IME 殘留反覆出現：寫完即跑 `audit:chars`。
4. 判「死鏈」前先證明自己的方法沒錯（用批量 `titles=` API）。
5. `.env` 在 worktree 不存在：金鑰走絕對路徑 `~/.exa_api_key`。
6. fixed 元素自成 stacking context（UI 層級見 `App.css` z-index 階：內容 ≤9｜分頁條 41｜詳情窗 50）。
7. 疆域是示意，禁引入譚其驤《中國歷史地圖集》幾何；`landMask.ts` 是執行時檔案，地理判斷用 `ASIA_LAND`。
