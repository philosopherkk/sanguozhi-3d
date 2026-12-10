---
name: hf-gate-commit
description: Two-tier gate for historyfirst agents — per-commit fast gate (~15s: selfcheck, audit:chars, targeted track check), pure-data wrap-up, with full build/lint/gates centralized in the 3x daily harvest (08/14/20 HKT) and PR CI. Use before every commit and at wrap-up.
---

# gate-commit｜雙層閘門：提交前自檢與收工流程

2026-12-10 起（效率計畫 Batch 1）：舊流程「每輪 commit 前後都跑 build／lint／gates」
改為雙層閘門。逐 commit 只跑約 15 秒的快閘；完整驗證集中於每日三次收割
（08/14/20 HKT，`harvest-agents.mjs --apply --and-land`）與 PR 的 CI。

## 第一層：Fast-Gate（每一項 commit 前必跑）
```sh
git add -A
node scripts/agent-selfcheck.mjs origin/main > /tmp/sc.log 2>&1; echo sc=$?; tail -n 20 /tmp/sc.log
node scripts/agent-selfcheck.mjs --commits origin/main
npm run audit:chars > /tmp/chars.log 2>&1; echo chars=$?; tail -n 10 /tmp/chars.log
```
- 確認 `sc=0`、`chars=0`，並人工核對 `/tmp/sc.log` 列出的「新出現的漢字」碼位正確。
- 定向軌道檢查：只跑本輪改動軌道的秒級稽核，不跑全庫 gates。
  - 各軌一律先重跑本輪完成工作單行的 `驗收=` 指令（每條工作單的驗收都設計為可紅→綠重跑）。
  - 另按軌道補一道定向稽核：
    - `enrich`／`enrich2`：改動國家包時跑 `node scripts/country_check.mjs <pack>`（含單檔維基死鏈與灌水偵測）；改動帝制／日本包時跑 `node scripts/audit_event_depth.mjs --only <目錄>` 及該單驗收。
    - `map`：`npm run audit:map`（約 0.3 秒）。
    - `march`：`node scripts/country_check.mjs <pack> --no-wiki` ＋ `python3 scripts/check_route_landmarks.py`。
    - `accuracy`／`citations`：`npm run audit:quotes` 或該單驗收。
    - `portraits`：`npm run audit:portraits` ＋ `npm run audit:credits`。
- `git commit -m "type(<key>): 摘要"`（`scope` 必須是自己的 `<key>`）。
- `sh scripts/agent-run.sh left <key>`（印 `TIMEUP`/`STOP`/`NOT_OWNER` 立即停止開新項）。

## 第二層：收工（純資料輪，嚴禁以 grep 接管線；長輸出重導向後只看 tail -n 20）
```sh
git status --porcelain
npx tsc -b; echo tsc=$?
sh scripts/agent-probe-if-ui.sh "${BASE:-origin/main}"
sh scripts/agent-report.sh <key> "${BASE:-origin/main}" > /tmp/report.txt
sh scripts/agent-run.sh end <key>
```
- **純資料輪**（只改 `src/**/data/*Pack.ts` 的資料欄位、`docs/`）：不跑 build／lint／gates，
  完整驗證由收割排程與 PR CI 集中執行；收工只做上列五步。
- **UI／腳本／設定輪**（改動 `.tsx`／`.css`／`.html`／`scripts/`／`package.json`）：
  收工仍須補跑完整三件套，且放鎖前確認全綠：
  ```sh
  npm run build > /tmp/build.log 2>&1; echo build=$?; tail -n 10 /tmp/build.log
  npm run lint > /tmp/lint.log 2>&1; echo lint=$?; tail -n 10 /tmp/lint.log
  npm run gates > /tmp/gates-after.log 2>&1; echo gates=$?; tail -n 20 /tmp/gates-after.log
  ```
- 本機代理一律只在本機 `agent/<key>` commit，**不執行 `git push`**
  （每日 08/14/20 HKT 由收割排程統一推一次並部署 Vercel／Pages）。
- `agent-probe-if-ui.sh` 僅於改動 `.tsx`/`.css`/`.html` 時啟動 Chrome，其餘資料或腳本輪次會直接印 `mp=SKIP(no-ui-diff)`。
- 若 `gates` 非 0，檢查 `/tmp/gates-after.log` 結尾「惡化」區；若是你的 commit 造成，先 `git revert` 再重驗。
- 將 `/tmp/report.txt` 補齊完成項目、放棄清單與下輪建議作為最終輸出。

## 放鎖與交接
- `sh scripts/agent-run.sh end <key>` 才是放鎖；`left` 只刷心跳。
- 放鎖不等於交貨完成：收工五步（UI／腳本／設定輪再加完整三件套）全部跑畢才准 `end`。
