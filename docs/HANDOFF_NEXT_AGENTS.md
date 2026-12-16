# 本機代理接手交接文件（HistoryFirst｜2026-12-04）

> **目前排程狀態（2026-12-06 修正）**：本專案嘅排程自動化**全部 `active`**，唔再係 12-04 寫嗰段「全面暫停」：四條軌道 `accuracy`／`enrich`／`map`／`march`（cron 照登記表輪值）＋`每日收割 agent 分支`（`0 8 * * *`，用 `--apply --and-land`）＋`補跑被吃掉嘅排程時段`（`15 * * * *`）＋`非同步接力排程`（零 token shell 派工）＋`watchdog-relay-cron`。權威登記表：**`/Library/Application Support/historyfirst/schedule-registry.json`**（root 444＋`schg`，watchdog 讀呢份）；來源份喺 **`~/.agent-runtime/v2/schedule-registry.json`**，改完用 `sh ~/.agent-runtime/v2/stage-v2.sh` 再 `sudo sh /tmp/hf-install-v2/install.sh`。
> 遷移註：12-06 把整個 runtime 目錄由 `~/Documents/my-project/.agent-runtime/` 搬到 `~/.agent-runtime/`（TCC 令代理讀唔到 `~/Documents`），舊目錄已冇任何程式碼引用；`~/.agent-runtime/v2/stage-v2.sh` 有護欄：registry 出現 `"paused": true` 即 `REFUSE`（12-05 舊份四條全部 paused，裝落去會靜靜熄晒四條軌道）。
> 註：`WW2` 專案側嘅 `ww2-keep-awake` 亦係 `active`（`sqlite3 ~/.local/share/opencode/opencode.db "select name from automation where status='active'"` 可核），與本專案共用同一把互斥鎖 `$HOME/.historyfirst-agent.lock`；本 repo 嘅代理唔受佢影響，照搶鎖就得。

---

## 一、主線現況與未併入分支清單（對齊 `origin/main` `633b3471`）

1. **主線已落地**：Antigravity 詳細版 UI 重構（PR #275 `f13467c8`）及 12-04 每日收割（PR #276 `633b3471`）均已通過全量 `gates` 與 CI 併入 `origin/main`。
2. **四個工作區目前分支狀態（皆 `dirty=0`）**：

| 軌道 | 工作區路徑 | 本機分支 | 領先 `main` | 衝突狀態 | 接手處理方式 |
|---|---|---|---:|---|---|
| **`accuracy`** | `historyfirst-wt-accuracy` | `agent/accuracy` (`8b982f9e`) | 3 條 | **0 衝突** | 可直接 `git rebase origin/main` 或隨下次收割合併 |
| **`map`** | `historyfirst-wt-map` | `agent/map` (`9d65b1bd`) | 10 條 | **0 衝突** | 可直接 `git rebase origin/main` 或隨下次收割合併 |
| **`march`** | `historyfirst-wt-march` | `agent/march` (`517461cc`) | 5 條 | **0 衝突** | 可直接 `git rebase origin/main` 或隨下次收割合併 |
| **`enrich`** | `historyfirst-wt-enrich` | `agent/enrich` (`6bcc9d8a`) | **151 條** | **5 檔衝突** | **首要任務**：須先以合併樹合解該 5 檔、跑過 `npm run gates` 落地後，再把 `agent/enrich` 重設回 `main` |

- **`agent/enrich` 衝突 5 檔**：
  - `src/countries/malaysia/mycolonialPack.ts`
  - `src/countries/thailand/thchakriPack.ts`
  - `src/countries/vietnam/vndynastyPack.ts`
  - `src/countries/vietnam/vnnguyenPack.ts`
  - `src/imperial/data/liaosongPack.ts`
- **合解紀律**：切勿在 `historyfirst-wt-enrich` 內用 `git rebase` 硬解 151 個 commit；請另開臨時分離工作區 `git worktree add --detach ../wt-enrich-land origin/main`，執行 `git merge --no-commit --no-ff refs/heads/agent/enrich`，逐一保留雙方內容（`march` 的行軍線／`accuracy` 的出處註解 ＋ `enrich` 的事件卡／三層意譯），以 `read-tree` 壓成單親 commit 跑通 `npm run gates` 後開 PR 併入 `main`，最後再 `git -C historyfirst-wt-enrich reset --hard origin/main`。

---

## 二、主線現存實測數字與剩餘待辦（`633b3471`）

### 工作單進度（`node scripts/agent-queue.mjs plan`）
- `citations`：**0 條待辦**（12/12 完成）
- `map`：**0 條待辦**（24/24 完成；四國領域環 20/20 已剪裁至 Natural Earth 1:10m，`audit:country-rings` 66/66 全綠）
- `march`：**0 條待辦**（38/38 完成；266 條在冊路線，僅餘前裁豁免之 14 條無斷言）
- `enrichment`：**剩 7 條 `☐`**（42/49 完成；15 世紀最後 1 條成語＋高麗 `892`/`901`/`907`/`926`/`935`/`936` 六個關鍵年）
- `portraits`：**剩 9 條 `☐`**（10/19 完成；留交 Grok，**禁止排入本機 cron**）

### 各軌道主佇列剩餘存量
1. **`enrich`（存量最大）**：
   - 計畫單：7 條 `☐`（尤其 `src/chengyu/data/idioms.json` 15 世紀第 3 條完成後，`audit:chengyu-coverage` **缺口總數將由 1 降至 0**）。
   - 三層深度（`audit:event-depth`）：**283 條**未達標（中學生 141／大學生 142；日本三層未達已為 0）。
   - 關鍵事變（`audit:critical`）：40 槽 402 個關鍵年中已有卡 339 個，**尚餘缺口 44 個、未標 39 個**（戰國／幕末等皆已清零）。
2. **`accuracy`**：
   - 引文查證（`audit:quotes`）：3,106 條中已有引文 584 條、**未查證 0 條**、意譯／通說 211 條、錯誤 0 條；目前主要為抽樣覆核與「出處具名無原文」補查。
3. **`map`**：
   - `audit:war-shape` 57 個示意框註解與邊界檢核、`check_ring_landmarks --unasserted` 剩 `zhao_dai` 與 `annam` 2 環。
4. **`march`**：
   - 主佇列 38/38 已清零；僅餘前裁 14 條與 `audit:critical` 關鍵年補線檢查（或可與 `enrich` 合流後再降頻）。

---

## 三、本機代理運作鐵律與環境護欄

1. **模型鎖與單線互斥**：
   - 工作區內本機模型鎖定為 `strata/qwen4-35b-a3b-gsq-rco-q4_k_s`，開工必驗 `node scripts/agent-model-check.mjs`；**絕不**在代理工作區改用雲端模型。
   - 互斥鎖 `$HOME/.historyfirst-agent.lock`（`scripts/agent-run.sh`）由 `historyfirst` 四軌與 `WW2` 共用，任何時刻最多僅有一支跑動。
2. **只本地 commit、每日 08:00 統一推送一次**：
   - 四支代理只在本機 `agent/<key>` commit，**絕不執行 `git push`**（已更新 `QUICK.md`、`hf-gate-commit`、`v2/prompts/common.txt`；`vercel.json` 已封鎖 `agent/*` 與 `harvest/*` 自動預覽建置）。
   - 每日 `08:00` HKT 由 `scripts/harvest-agents.mjs --apply --and-land --wait=35` 統一合併、跑全量 `npm run gates`、推一次 PR 落地並本機重設四支分支。
3. **驗證必讀**：
   - `npx tsc -b`（非 `tsc --noEmit`）、`npm run audit:chars`、`node scripts/agent-selfcheck.mjs origin/main --branch --commits`、`npm run gates`（跑期間禁改檔，免 `teeth-mutations` 判責失敗）。
   - 代理快速卡唯一必讀：`docs/agents/QUICK.md`；排程口徑詳 `docs/SCHEDULED_AGENTS.md` §5。

---

## 四、接手／恢復執行清單

1. **先合解 `agent/enrich`（151 條成果）並併入 `main`**（見第一節方法，以免日後 `enrich` 繼續撞 `REBASE_CONFLICT`）。
2. **將 `historyfirst-wt-{accuracy,enrich,map,march}` 同步至最新 `origin/main`**（確認各自 `dirty=0` 且無鎖）。
3. **恢復排程**（依需求二選一）：
   - **恢復單一專案或 50/50 接力**：將 `v2/schedule-registry.json` 四支改回 `paused: false`、執行 `sh stage-v2.sh`＋`sudo sh /tmp/hf-install-v2/install.sh`，並把 OpenCode 7 條自動化（4 支 cron＋`每日收割 agent 分支`＋`補跑被吃掉嘅排程時段`＋`非同步接力排程`）逐一 `resume`；
   - **若要讓接力腳本完全配合 50/50**：`非同步接力排程` 指向 `~/.historyfirst-reaper/unified-relay.mjs`（每 2 分鐘依 `compute-usage.json` 24h 持鎖分鐘數 50/50 調度 `historyfirst` 與 `worldwarpedia`）。
4. **重新評估配額**：`march` 已無 `☐` 待辦，恢復後可視情況把 `march`（目前 6 輪/日）進一步減頻，集中算力給 `enrich`（283 三層＋44 關鍵年＋7 條 `☐`）。
