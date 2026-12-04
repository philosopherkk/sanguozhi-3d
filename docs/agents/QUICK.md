# 排程 agent 快速卡（本輪唯一必讀，約 45 行）

你是本機小模型。**只讀本卡就開工**；不要讀 `README.md`，也不要整檔讀完整手冊。
開工後先載入對應技能（`.agents/skills/hf-<key>/SKILL.md`）；commit 與收工載入 `hf-gate-commit`。
讀檔一律只取需要的那幾十行：`grep -n` 找行號，再取該段，不整檔讀入。

## 開工（照順序，不跳步）

```sh
cd <worktree>
git status --porcelain                      # 非空＝立刻停，報告，不要碰
git fetch origin && git switch agent/<key> && git rebase origin/main
test -f docs/agents/QUICK.md && echo QUICK_OK || exit 1
sh scripts/agent-run.sh start <key>         # GO 才繼續；WAIT／BUSY 就立即停止並報告
node scripts/agent-model-check.mjs          # 必須 MODEL_LOCK_OK，否則停
git rev-parse HEAD                          # 記為 BASE
node scripts/agent-queue.mjs plan --track=<key> --todo=2   # 先取計畫行（有就優先做）
node scripts/agent-queue.mjs <key>          # 計畫行做完才回既有佇列，不自己找事
```
計畫行的做法見 `.agents/skills/hf-plan/SKILL.md`：每行已寫好改哪個檔與「驗收」指令，
驗收通過才能把該行的 `☐` 改成 `☑`。

開工那段 `git rebase origin/main` 若出現衝突：立刻 `git rebase --abort` 還原工作區，本輪只做不依賴 rebase 的工作，並在報告中列明衝突檔名，留待人工處理；不要自行合併兩邊內容，也不要留下半完成的 rebase（下一輪會被卡住）。

## 每一項的標準節奏

```sh
# 改完、單項驗證之後，commit 前必跑：
git add -A
node scripts/agent-selfcheck.mjs origin/main > /tmp/sc-<key>.log 2>&1; echo sc=$?; tail -n 20 /tmp/sc-<key>.log
node scripts/agent-selfcheck.mjs --commits origin/main
npm run audit:chars > /tmp/chars-<key>.log 2>&1; echo exit=$?
git commit -m "type(<key>): 摘要"
sh scripts/agent-run.sh left <key>          # LEFT 繼續；TIMEUP／STOP／NOT_OWNER 就收尾
```

## 輸出大小（省 token，務必遵守）

- 任何指令的**長輸出都用重導向**，只看結論：`指令 > /tmp/x.log 2>&1; echo exit=$?; tail -n 20 /tmp/x.log`。
- **絕不用管線接 `grep`**（會把失敗碼吃掉）；`head`／`tail` 只在重導向之後用。
- 不用內嵌 Python 印明細；檢查與報告一律用現成腳本：`scripts/agent-queue.mjs`、`scripts/agent-report.sh`。
- 手冊與報告只讀相關段落；一次讀入超過 40 行就是浪費。

## 工作量上限（限時式，2026-11-30 改）

**一輪做到鎖的預算用完為止**，不是做滿 4 項就停。規則很簡單：

1. 每完成一項（已 commit）就跑 `sh scripts/agent-run.sh left <key>`。
2. 印 `LEFT`＝預算還有很多，**立刻領下一項繼續做**，不要提早收工。
3. 印 `TIMEUP`／`STOP`／`NOT_OWNER`＝開始收尾（跑全量閘門、push、報告、`end <key>`）。
4. 單輪預算由開工指令決定（正式整點輪 25 分鐘 `start <key> 25`，接力輪由排程腳本填入 10–25 分鐘）；以鎖檔第四行為準，預留緩衝讓下一輪無縫接上。
5. **配合本機 `qwen4-35b-a3b-q8` 思考模型上下文**：`enrich` 每輪上限 **6 項**、`accuracy`／`march`／`map` 每輪上限 **8 項**（滿項數或 `left <key>` 印 `TIMEUP` 即收尾；同一個檔連續失敗兩次才跳過）。每次只取 `--todo=1..2`，讀檔僅取目標前後 40 行。

**唯一可以提早收工的情況**：佇列真的空了（`agent-queue.mjs` 印「待辦 0 條」、或 plan 剩 0 條）。
這種情況照流程收工，並在報告第一行寫 `QUEUE_EMPTY`；不准自己捏造工作來湊時數。

## 收工

```sh
git status --porcelain                      # 必須空
npx tsc -b; echo tsc=$?
npm run build > /tmp/build-<key>.log 2>&1; echo build=$?
npm run lint > /tmp/lint-<key>.log 2>&1; echo lint=$?
sh scripts/agent-probe-if-ui.sh "${BASE:-origin/main}"     # 僅於改動 UI／CSS 時才跑手機 Chrome 探針
npm run gates > /tmp/gates-after-<key>.log 2>&1; echo gates=$?   # 單項可先用 --only=<閘門名> 快驗
sh scripts/agent-report.sh <key> <BASE> > /tmp/report-<key>.txt
sh scripts/agent-run.sh end <key>           # 最後一個指令（只在本機 commit，不 push；每日 08:00 統一收割推送）
```

## 鐵律

正體中文書面語、不編造、不混英文進中文句、引文逐字、scope 用自己的 key。
收工的 `mp` 非 0：先用 `--eras=<失敗時代>` 單獨重跑一次；仍紅就是本輪改動弄壞了手機版，還原最後一批再收工（手機版是整頁捲動設計，規範在 `docs/agents/ui.md` 前 40 行）。
報告數字以指令輸出為準，沒跑過的指令不要寫進報告。有疑問才讀 `docs/agents/README.md` 與手冊全文。
