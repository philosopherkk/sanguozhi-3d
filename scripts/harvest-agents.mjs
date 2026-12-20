#!/usr/bin/env node
/**
 * harvest-agents.mjs —— 把五支排程 agent 的分支收成一個 PR（每日收割）
 *
 * 為什麼要有：2026-11-29 起五支 agent 每日 24 輪，分支每天可累積二三十條 commit。
 * 合併是本專案歷史上最常出事的地方：11-17 曾在 rebase 半途用 `git add -A`
 * 把帶衝突標記的檔案寫進歷史；11-25 曾出現「四支各自 CI 全綠、合併樹卻紅」。
 * 所以把整條收割流程寫成確定性腳本：模型只負責讀報告與下決定，不親手碰 git。
 *
 * 用法：
 *   node scripts/harvest-agents.mjs            唯讀報告（不寫入任何地方）
 *   node scripts/harvest-agents.mjs --apply    推 harvest 分支並開 PR（不自動併入）
 *     若最新 docs/plans 的 enrichment、march、map 已無未封鎖的 ☐，
 *     先在收割樹上執行 gen_work_orders.mjs --write，再跑閘門。
 *     五支分支都不領先時，只要補發產生了新的 ☐，仍會提交並開 PR，
 *     提交說明為 chore(plans): 補發 <日期> 工作單。
 *   node scripts/harvest-agents.mjs --land=231 等 CI 綠燈後併入 PR #231，再把 agent/* 重建到 main
 *                                             （加 --no-wait-ci 可跳過 CI 輪詢；--ci-wait=N 調整上限，預設 35 分鐘）
 *
 *   node scripts/harvest-agents.mjs --rebuild=ui 只重建指定分支（--rebuild=all 全部）
 *
 * 產出哨兵（零產出偵測）：
 *   node scripts/harvest-agents.mjs --check-output
 *      只查「排程照觸發、分支卻沒有成果」，靜默時 exit 3，否則 exit 0。
 *      唯讀報告裡預設也會跑一次（只印結果，不影響 exit code）。
 *      --silent=N  判準：距上一次成果期間「應已觸發」幾輪才算靜默（預設 2）
 *      --no-probe  不探測本機模型端點（靜默時無法區分「沒工作可做」與「模型沒開」）
 *
 * 補跑（把模型沒開時被吃掉的時段補回來）：
 *   node scripts/harvest-agents.mjs --catch-up
 *      11-30 實錄：Strata 朝早 08:02 先開，00:06–08:02 八輪全部 ECONNREFUSED，
 *      排程仍報「已觸發」、run_count 照加，成果為零。本模式喺端點返嚟之後，
 *      俾嗰個時段多一次機會：貼一條一分鐘後嘅一次性排程，該輪照搶 agent 鎖，
 *      構造上唔會出現兩支同時工作。
 *      判準係睇成果，唔係睇觸發紀錄：該軌道最近一個已過去 --min-age 分鐘嘅時段之後
 *      冇新 commit 先補（12-01 教訓：模型缺席時 lastRunAt／lastOutcome 照樣報 fired）。
 *      前提兩條：無人持鎖＋模型端點可用，否則只印原因就結束。
 *    存在證明＋四道閘（12-01 實錄：23:53 重貼排程令 runCount 歸零，22:10／23:10
 *      被誤判「從未觸發」，補咗兩輪按 45 分鐘揸鎖，反餓死 01:10 march 同 02:10 ui）：
 *      1. 存在證明 — 狀態檔記每條自動化 id 首次見到嘅時間與上次 runCount；新 id 或
 *         runCount 倒退＝啱啱俾人重貼過，「佢嗰時有冇跑」無從證明，一律唔補。
 *      2. 唔准食咗下一輪 — 距任何一條整點排程不足 --lead 分鐘就唔補（補跑輪預算只有
 *         --catch-budget 分鐘，寫入鎖檔第四行，agent-run.sh 照嗰行判 TIMEUP）。
 *      3. 冷卻與上限 — 同一支 --cooldown 分鐘內唔補第二次、24 小時最多 --per-day 次。
 *      4. 避開每日收割 — --skip-hour 指定嘅鐘頭唔補，唔然會撞入 --apply 揸鎖嘅時段。
 *      每個時段最多補一次；狀態與報告喺 ~/.historyfirst-reaper/catch-up.*
 *      --max=N           一輪最多補幾支（預設 1）
 *      --min-age=N       時段過去幾多分鐘先算冇跑成（預設 25）
 *      --cooldown=N      同一支兩次補跑嘅最小間隔分鐘（預設 180）
 *      --lead=N          距下一條排程要預留幾多分鐘（預設 25＝補跑 20＋緩衝 5）
 *      --catch-budget=N  補跑該輪嘅鎖預算分鐘（預設 20，必須細於 60）
 *      --per-day=N       同一支 24 小時內最多補幾次（預設 2）
 *      --skip-hour=H,H   邊幾個鐘頭唔補（預設 6＝每日收割 06:35 嗰個鐘）；空值即關閉
 *      --catch-dry       只印「本該補哪一支」，唔寫入排程亦唔寫狀態檔
*
 * 收割期間的互斥：--apply／--land／--rebuild 會先取得 agent 用的鎖檔，
 * 期間五支排程 agent 開工只會收到 BUSY 而跳過，避免在 `--apply` 與 `--land`
 * 尚未收口時插入新的一輪，把 append-only 檔案弄成衝突（11-30 實錄）。
 * 有人持鎖時預設立即放棄；--wait=20 表示最多等 20 分鐘。
 *
 *   node scripts/harvest-agents.mjs --selftest  新邏輯（cron／靜默／鎖）的自檢
 *
 * 三道安全閘：
 *   1. 合併用 `git merge-tree` 在物件庫裡算，完全不碰任何工作區；
 *   2. 推之前必在 harvest 工作區跑完整 `npm run gates`，閘門惡化即拒絕推；
 *   3. 單 commit 與合併樹的 diff 必須為 0 行、全樹不得有衝突標記，否則中止。
 *
 * 併入後一定要跑 `--land`：它把遠端 agent/* 重建到 main 並 `git worktree repair`。
 * 漏做會令下一輪 cron 從舊基線 rebase 上百條 commit（11-25 實錄）。
 * 重建只對「內容已全數在 main」的分支動手（用 merge-tree 比對樹 oid 證明），
 * 合併之後又跑了新一輪的分支會被跳過，並在報告裡給出補跑指令。
 */
import { execFileSync, spawnSync } from 'node:child_process'
import { appendFileSync, existsSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync, writeSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

/**
 * 寫 stdout／stderr 給非 TTY 讀者（automation、`| tail`）用的同步寫入。
 * 兩個坑：
 *   1. console.log 接到 pipe 時是異步寫，`process.exit()` 會截走未送出的行；
 *   2. 讀者一時唔讀，pipe 滿，`writeSync` 直接擲 EAGAIN
 *      （實錄：補跑報告印到一半整支程式死喺 node:fs）。
 * 所以要同步等：用 Atomics.wait 阻塞 50 毫秒再試（呢個腳本唔靠事件循環，
 * 阻塞無害），最多等十秒；寫不入就放棄嗰行，令報告崩潰係更差嘅結果。
 * 一律先轉 Buffer：部分寫入時先可以逐 byte 續位，唔會切爛中文。
 */
const PARK = new Int32Array(new SharedArrayBuffer(4))

function syncWrite(write, bytes, maxWaitMs = 10000) {
  let off = 0
  let waited = 0
  for (;;) {
    let n = 0
    try {
      n = write(bytes, off)
    } catch (e) {
      if (!e || e.code !== 'EAGAIN') return { ok: false, off, waited, err: (e && e.code) || 'ERR' }
      n = 0
    }
    if (typeof n !== 'number' || n < 0) n = 0
    off += n
    if (off >= bytes.length) return { ok: true, off, waited }
    if (waited >= maxWaitMs) return { ok: false, off, waited, err: n ? 'SHORT' : 'EAGAIN' }
    Atomics.wait(PARK, 0, 0, 50)
    waited += 50
  }
}

function writeOut(fd, text) {
  return syncWrite((buf, off) => writeSync(fd, buf, off), Buffer.from(text))
}

if (!process.stdout.isTTY) {
  const fmt = (v) => (typeof v === 'string' ? v : v instanceof Error ? v.stack : String(v))
  console.log = (...a) => writeOut(1, a.map(fmt).join(' ') + '\n')
  console.error = (...a) => writeOut(2, a.map(fmt).join(' ') + '\n')
}

const args = process.argv.slice(2)
const APPLY = args.includes('--apply')
const landArg = args.find((a) => a.startsWith('--land='))
const LAND = landArg ? landArg.split('=')[1] : null
const onlyArg = args.find((a) => a.startsWith('--only='))
const ONLY = onlyArg ? onlyArg.split('=').slice(1).join('=').split(',').map((s) => s.trim()).filter(Boolean) : null
const rebuildArg = args.find((x) => x.startsWith('--rebuild'))
const REBUILD = rebuildArg ? (rebuildArg.split('=')[1] || 'all') : null
const SELFTEST = args.includes('--selftest')
const CHECK_ONLY = args.includes('--check-output')
const NO_PROBE = args.includes('--no-probe')
/** `--apply --and-land`：同一把鎖之內等到 CI 綠燈就落地，中途不放手 */
const AND_LAND = args.includes('--and-land')
/** `--no-wait-ci`：供 `--land` 明確跳過 CI 輪詢（預設先輪詢 head check-runs 綠燈才併入） */
const NO_WAIT_CI = args.includes('--no-wait-ci')
const numOpt = (name, dflt) => {
  const a = args.find((x) => x.startsWith(`${name}=`))
  const n = a ? Number(a.split('=')[1]) : NaN
  return Number.isFinite(n) && n >= 0 ? n : dflt
}
const DEFAULT_CI_WAIT_MIN = 35
const ciWaitMin = numOpt('--ci-wait', DEFAULT_CI_WAIT_MIN)
/** 環境變數版：讀不到或非正數就用預設（與 agent-run.sh 的 shell 預設同步） */
const numEnv = (name, dflt) => {
  const n = Number(process.env[name])
  return Number.isFinite(n) && n > 0 ? n : dflt
}
const SILENT_ROUNDS = numOpt('--silent', 2)
const WAIT_MIN = numOpt('--wait', 0)
const alertsArg = args.find((a) => a.startsWith('--alerts='))
const ALERT_LOG = alertsArg ? alertsArg.split('=').slice(1).join('=') : join(homedir(), '.historyfirst-reaper', 'harvest-alerts.log')

/**
 * 補跑（catch-up）：11-30 實錄，Strata 模型端點朝早 08:02 先開，00:06–08:02 之間
 * 八個時段全部 `ECONNREFUSED`，排程照樣 `lastOutcome=fired`，成果卻係零。
 * 本模式喺「端點返咗嚟」之後，把最近一個確定冇跑成嘅時段補一次（一個時段只補一次）。
 * 只係多貼一條一次性排程，改動仍然要經過 agent 鎖，所以唔會造成兩支同時郁。
 */
const CATCH_UP = args.includes('--catch-up')
/** 每輪最多補幾多支（預設 1：一次食一啖，下一輪哨兵再補下一支） */
const CATCH_MAX = numOpt('--max', 1)
/** 時段過去幾多分鐘先算「肯定冇跑成」；要長過補跑輪預算（20 分鐘），先唔會補到仲喺度跑嘅輪次 */
const CATCH_MIN_AGE = numOpt('--min-age', 25)
/** 同一支補跑之後嘅冷卻（分鐘），防止佇列真係空咗時每十分鐘打一次 */
const CATCH_COOLDOWN = numOpt('--cooldown', 180)
/**
 * 補跑該輪嘅預算（分鐘）：寫入 `agent-run.sh start <key> <分鐘>`。
 * 一定要細於整點排程嘅間隔（60 分鐘），否則補跑會霸住鎖餓死下一支（12-01 實錄）。
 */
const CATCH_BUDGET = numOpt('--catch-budget', 20)
/** 距任何一條排程嘅下一檔要預留幾多分鐘先准補（預設 25＝補跑 20＋緩衝 5） */
const CATCH_LEAD = numOpt('--lead', 25)
/** 同一支 24 小時內最多補幾多次（防住長期無嘢可做變成每個鐘燒一輪） */
const CATCH_PER_DAY = numOpt('--per-day', 2)
/** 呢幾個鐘頭唔補跑（每日收割 08:00 會揸鎖十餘分鐘，撞埋一齊就無 Harvested）；空字串係關閉 */
const CATCH_SKIP_HOUR = (args.find((a) => a.startsWith('--skip-hour=')) || '--skip-hour=8').split('=')[1]

/** 而家（HKT）係咪喺要迴避嘅鐘頭 */
function skipHour(date, spec) {
  const hours = String(spec || '')
    .split(',')
    .map((x) => Number(String(x).trim()))
    .filter(Number.isFinite)
  if (!hours.length) return false
  const hh = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Hong_Kong', hour: '2-digit', hour12: false }).format(date))
  return hours.includes(hh)
}
const CATCH_DRY = args.includes('--catch-dry')
const catchLogArg = args.find((a) => a.startsWith('--catch-log='))
const CATCH_LOG = catchLogArg
  ? catchLogArg.split('=').slice(1).join('=')
  : join(homedir(), '.historyfirst-reaper', 'catch-up.log')
const CATCH_STATE = join(dirname(CATCH_LOG), 'catch-up.state.json')
/** 12-01 之前狀態檔叫 `<log>.state.json`（讀不到就當全新開始，代價只是同一時段多補一次） */
const CATCH_STATE_OLD = `${CATCH_LOG}.state.json`

/** 主工作區由 common dir 推算：在 agent 工作區裡執行也不會各算各的路徑 */
const COMMON = execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], { encoding: 'utf8' }).trim()
const MAIN = dirname(COMMON)
const HARVEST = join(dirname(MAIN), 'harvest-agents')
const REGISTRY = join(homedir(), '.historyfirst-reaper', 'agents.json')

function sh(a, cwd = MAIN) {
  const out = execFileSync('git', ['-C', cwd, ...a], {
    encoding: 'utf8',
    maxBuffer: 256 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim()
  beat() // 每一步順帶刷新心跳：收割跑得再久也不會被當成死鎖
  return out
}
/** git 找不到匹配會回非零（例如 grep 無命中），此處視作「空結果」 */
function shOrEmpty(a, cwd = MAIN) {
  try {
    return sh(a, cwd)
  } catch {
    return ''
  }
}
function die(msg) {
  console.error('✗ ' + msg)
  process.exit(1)
}
/**
 * 鎖檔是 agent 開工的坐標（第一行 key、第二行開工 epoch 秒、第三行心跳 epoch 秒、
 * 第四行該輪自己宣稱嘅預算分鐘，無則用 BUDGET），
 * 規則與 `scripts/agent-run.sh` 完全一致，兩邊必須同步修改：
 *   - 開工未滿「該輪預算」（鎖檔第四行；預設 BUDGET＝45）分鐘：視為仍在跑；
 *   - 滿預算未滿 HARD（90）：只有最近 HB（35）分鐘內有心跳才算仍在跑；
 *   - 滿 HARD：一律視為已死。
 *
 * 第四行之所以要讀：補跑輪自己講明只跑 20 分鐘，收割程式若仍按 45 分鐘判「仲喺度跑」，
 * 就會喺下一條整點排程開工前繼續把鎖當成活的（12-01 凌晨 march／ui 兩輪零成果嘅根因之一）。
 *
 * 落地時絕對不能重建「正在跑」那支的遠端分支：它這一輪結束時要 push，
 * 分支被移走就會 non-fast-forward，成果卡在本地。
 *
 * 反過來，寫入模式（--apply／--land／--rebuild）自己也要取得同一把鎖：
 * 收割要跑閘門與合併，前後可達十餘分鐘；期間若讓 :10 的排程開工，對方會
 * 以舊 main rebase，等收割把 PR 落地後必然在 append-only 檔案撞衝突。
 */
const lockPath = () => process.env.HF_AGENT_LOCK || join(homedir(), '.historyfirst-agent.lock')
const LOCK_KEY = 'harvest'
/** 三個上限即時讀環境變數：與 agent-run.sh 一樣可被覆寫，selftest 也能改檔測試 */
const budgetMin = () => numEnv('HF_AGENT_BUDGET_MIN', 45)
const hardMin = () => numEnv('HF_AGENT_HARD_MIN', 90)
const hbMin = () => numEnv('HF_AGENT_HB_MIN', 35)

function readLock() {
  try {
    const [key, at, hb, budget] = readFileSync(lockPath(), 'utf8').split('\n')
    if (!key) return null
    const atSec = Number(at) || 0
    const hbSec = Number(hb) || atSec
    const claimed = Number(budget) || 0
    const now = Date.now() / 1000
    return {
      key,
      at: atSec,
      age: (now - atSec) / 60,
      hbAge: (now - hbSec) / 60,
      budget: claimed > 0 ? Math.min(claimed, hardMin()) : 0,
    }
  } catch {
    return null
  }
}

/** 活性規則與 agent-run.sh 的 alive() 逐條對應；預算以鎖檔宣稱為準（無則用 BUDGET） */
function lockAlive(l) {
  if (!l) return false
  const budget = l.budget > 0 ? l.budget : budgetMin()
  if (l.age >= hardMin()) return false
  if (l.age < budget) return true
  return l.hbAge < hbMin()
}

/** 邊個揸鎖（字串，可以直接塞入 log）。實錄 12-01：回傳物件令 catch-up.log 印出
 *  「[object Object] 正在持鎖」，睇log 嘅人根本唔知係邊支、仲要等幾耐。 */
function lockHolder() {
  const l = readLock()
  if (!lockAlive(l)) return null
  const left = Math.max(0, Math.round((l.budget || budgetMin()) - l.age))
  return `${l.key}（已跑 ${Math.round(l.age)} 分／預算 ${l.budget || budgetMin()} 分，最遲 ${left} 分後放鎖）`
}

let lockAt = null
function writeLock(at, hb) {
  writeFileSync(lockPath(), `${LOCK_KEY}\n${Math.floor(at)}\n${Math.floor(hb)}\n${budgetMin()}\n`)
}
/** 長步（閘門、push、合併）前後刷新心跳，避免被 `left` 之外的機制誤判為死鎖 */
function beat() {
  if (lockAt === null) return
  try {
    writeLock(lockAt, Date.now() / 1000)
  } catch {
    /* 寫不進去就當作沒鎖，不影響正在跑的收割 */
  }
}
function releaseLock() {
  if (lockAt === null) return
  const cur = readLock()
  if (cur && cur.key === LOCK_KEY && Math.round(cur.at) === lockAt) rmSync(lockPath(), { force: true })
  lockAt = null
}
const HARVEST_PENDING_PATH = process.env.HF_HARVEST_PENDING || join(homedir(), '.historyfirst-harvest-pending.json')
let harvestPendingOwned = false
/** 寫入「等雲端 CI 期間暫停派工嘅本次收割軌道」旗標，等 unified-relay 可即刻改派其餘軌道食滿本機 GPU。 */
function writeHarvestPending(prNum, trackKeys, file = HARVEST_PENDING_PATH, nowMs = Date.now()) {
  const cleanKeys = [...new Set((trackKeys || []).map((k) => String(k || '').trim()).filter(Boolean))]
  if (!cleanKeys.length) return false
  writeFileSync(file, JSON.stringify({ pr: String(prNum || ''), keys: cleanKeys, atMs: nowMs, pid: process.pid }) + '\n')
  if (file === HARVEST_PENDING_PATH) {
    harvestPendingOwned = true
    process.on('exit', clearHarvestPending)
  }
  return true
}
function clearHarvestPending(file = HARVEST_PENDING_PATH) {
  if (file === HARVEST_PENDING_PATH && !harvestPendingOwned) return
  try {
    rmSync(file, { force: true })
  } catch {
    /* ignore */
  }
  if (file === HARVEST_PENDING_PATH) harvestPendingOwned = false
}
/** 取得鎖；他人持有時依 --wait 決定放棄或等待（等待超時 exit 6，與 agent-run.sh 的 WAIT 同碼） */
function acquireLock(mode) {
  const deadline = Date.now() + WAIT_MIN * 60000
  for (;;) {
    const cur = readLock()
    if (!cur || cur.key === LOCK_KEY || !lockAlive(cur)) break
    if (Date.now() >= deadline) {
      console.error(`✗ ${cur.key} 仍在執行（開工 ${Math.round(cur.age)} 分鐘、心跳 ${Math.round(cur.hbAge)} 分鐘前），${mode} 不做任何事。`)
      console.error(`  等它收工後再跑，或加 --wait=<分鐘>；鎖檔 ${lockPath()}`)
      process.exit(6)
    }
    console.log(`… ${cur.key} 仍在執行（開工 ${Math.round(cur.age)} 分鐘前），等待中（最多 ${WAIT_MIN} 分鐘）`)
    spawnSync('sleep', ['15'])
  }
  const now = Math.floor(Date.now() / 1000)
  lockAt = now
  writeLock(now, now)
  process.on('exit', releaseLock)
  console.log(`已握鎖（${LOCK_KEY}）：期間五支排程 agent 開工只會收到 BUSY 而跳過本輪。`)
}
function gh(argv) {
  return execFileSync('gh', argv, {
    cwd: MAIN,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'pipe'],
  })
}

/* ---------------- 0b. 產出哨兵（零產出偵測） ---------------- */

/**
 * 排程照觸發、分支卻沒有成果，是本專案最難看見的故障：11-29 夜至 11-30 晨，
 * 本機模型（Strata.app 於 127.0.0.1:47831）停擺，五支 automation 全部
 * `last_outcome=fired`、`failures=0`、`run_count` 照加，卻整晚零 commit。
 * 排程側永遠說「正常」，所以把判測寫進收割報告：以排程登記表的 cron 推算
 * 「距上一次成果期間應該觸發幾多輪」，超過門檻就告警，並探測模型端點，
 * 分辨「模型沒開」（必須立刻修）與「佇列已空」（可以慢慢來）。
 */
const DEFAULT_CRONS = {
  accuracy: '10 2,4,8,12,17,21 * * *',
  enrich: '10 0,3,6,9,11,13,16,19,22 * * *',
  enrich2: '10 0,3,6,9,11,13,16,19,22 * * *',
  map: '10 7,15,23 * * *',
  march: '10 1,5,10,14,18,20 * * *',
}
/** 排程登記表：root 那份是看門狗讀的權威，v2 那份是來源；兩個位置都試，讀不到才退回內建值。
 *  來源份 2026-12-06 起喺 `~/.agent-runtime/v2/`：舊位 `~/Documents/my-project/.agent-runtime/`
 *  受 macOS TCC 保護，而 T3 Code 無「Documents Folder」授權 → 代理嘅子行程一讀就 `EPERM`。 */
const REGISTRY_FILES = [
  process.env.HF_SCHEDULE_REGISTRY,
  '/Library/Application Support/historyfirst/schedule-registry.json',
  join(homedir(), '.agent-runtime', 'v2', 'schedule-registry.json'),
].filter(Boolean)

/** 五欄 cron 的單欄解析：`*`、`a`、`a-b`、`*\/N`、`a-b/N`、`a,b`；不合法回 null */
function cronField(spec, min, max) {
  const out = new Set()
  for (const raw of String(spec).split(',')) {
    const m = raw.trim().match(/^(\*|\d+(?:-\d+)?)(?:\/(\d+))?$/)
    if (!m) return null
    const step = m[2] ? Number(m[2]) : 1
    let lo = min
    let hi = max
    if (m[1] !== '*') {
      const parts = m[1].split('-').map(Number)
      lo = parts[0]
      hi = parts.length > 1 ? parts[1] : parts[0]
    }
    if (!Number.isInteger(step) || step < 1 || lo < min || hi > max || lo > hi) return null
    for (let v = lo; v <= hi; v += step) out.add(v)
  }
  return out
}

/** 回傳五欄的命中集合；格式不對回 null（呼叫端要顯示「無法判測」而不是假裝正常） */
function cronParse(cron) {
  const f = String(cron || '').trim().split(/\s+/)
  if (f.length !== 5) return null
  const min = cronField(f[0], 0, 59)
  const hour = cronField(f[1], 0, 23)
  const dom = cronField(f[2], 1, 31)
  const mon = cronField(f[3], 1, 12)
  const dowRaw = cronField(f[4], 0, 7)
  if (!min || !hour || !dom || !mon || !dowRaw) return null
  const dow = new Set([...dowRaw].map((v) => (v === 7 ? 0 : v)))
  return { min, hour, dom, mon, dow, dowStar: /^\*(\/\d+)?$/.test(f[4].trim()) }
}

/**
 * 本機時區假設：cron 與這台機器都是 Asia/Hong_Kong，故直接用本地時間比較。
 * dom 與 dow 同時受限時，標準 cron 取「或」；本專案五支只用 `*`，故採「且」。
 */
function cronAt(cs, ms) {
  if (!cs || !cs.min) return false // 登記表讀到嘅可能係字串或垃圾，寧可當唔觸發
  const d = new Date(ms)
  return (
    cs.min.has(d.getMinutes()) &&
    cs.hour.has(d.getHours()) &&
    cs.dom.has(d.getDate()) &&
    cs.mon.has(d.getMonth() + 1) &&
    (cs.dowStar || cs.dow.has(d.getDay()))
  )
}

/**
 * 數 (fromMs, toMs] 之間 cron 會觸發幾多輪；上限 14 天，避免整年掃描。
 * 起點那一刻不算：會在那一刻產出成果的正是上一輪自己，把它算進去等於永遠多算一輪。
 */
function roundsSince(cs, fromMs, toMs) {
  const start = Math.max(fromMs, toMs - 14 * 864e5)
  let n = 0
  for (let t = Math.floor(start / 60000) * 60000 + 60000; t <= toMs; t += 60000) {
    if (cronAt(cs, t)) n++
  }
  return n
}

/** 排程登記表有兩種形態（agents 是 list 或以 key 為索引的 dict），都要讀到 */
function parseRegistry(doc, keys) {
  const out = {}
  const raw = (doc || {}).agents || doc || {}
  const list = Array.isArray(raw) ? raw : Object.entries(raw).map(([k, v]) => ({ key: k, ...(v || {}) }))
  for (const a of list) {
    const k = a.key || String(a.name || '').split(/[-—]/)[0]
    if (a.cron && keys.includes(k)) out[k] = a.cron
  }
  return out
}

/** 分支名映射（12-07）：登記表話 enrich2 嘅分支係 agent/enrich-imperial，唔係 agent/enrich2。
 *  舊版收割喺四處硬編碼 agent/<key> → 盤點表報「本機與遠端皆無此分支」→
 *  enrich2 成晚 179 commits／2197 行被靜默跳過。此處統一經登記表；搵不到先退回 agent/<key>。
 *  純函式（parseBranches）＋模載時建表（BRANCH_MAP），--selftest 直接驗 branchOf 結果。 */
function parseBranches(doc) {
  const out = {}
  const raw = (doc || {}).agents || doc || {}
  const list = Array.isArray(raw) ? raw : Object.entries(raw).map(([k, v]) => ({ key: k, ...(v || {}) }))
  for (const a of list) {
    const k = a.key || String(a.name || '').split(/[-—]/)[0]
    if (a.branch && !out[k]) out[k] = a.branch
  }
  return out
}
const BRANCH_MAP = (() => {
  const map = {}
  for (const file of REGISTRY_FILES) {
    let got
    try {
      got = parseBranches(JSON.parse(readFileSync(file, 'utf8')))
    } catch {
      continue
    }
    for (const [k, v] of Object.entries(got)) if (!map[k]) map[k] = v
  }
  return map
})()
const branchOf = (k) => BRANCH_MAP[k] || `agent/${k}`

/** 由排程登記表取各軌道 cron；讀不到（例如權限問題）就退回內建值，不讓哨兵本身變成故障點 */
function loadCrons(keys) {
  const out = {}
  let source = '內建預設'
  for (const file of REGISTRY_FILES) {
    let doc
    try {
      doc = JSON.parse(readFileSync(file, 'utf8'))
    } catch {
      continue
    }
    const hit = parseRegistry(doc, keys)
    if (Object.keys(hit).length) {
      Object.assign(out, hit)
      source = file
      break
    }
  }
  for (const k of keys) if (!out[k]) out[k] = DEFAULT_CRONS[k]
  return { crons: out, source }
}

/**
 * 某支 cron 最近一次（含現在這一刻）應該觸發的分鐘，回 ms；找不到（解析失敗或
 * 三天內冇命中）回 0。向後逐分鐘掃，最多三天，避免整年掃描。
 */
function lastSlot(cs, nowMs) {
  if (!cs) return 0
  for (let t = Math.floor(nowMs / 60000) * 60000; t > nowMs - 3 * 864e5; t -= 60000) {
    if (cronAt(cs, t)) return t
  }
  return 0
}

/**
 * 全部軌道之中「下一檔」最快幾多分鐘後到（ms 差值；讀唔到任何 cron 回 Infinity）。
 * 補跑要留足距離：一次補跑最多 `CATCH_BUDGET` 分鐘，若下一條排程喺預算之內就開工，
 * 佢一定係嗰陣仲揸住鎖 → 該輪直接 BUSY，等於冇補（12-01 01:10 march／02:10 ui 實錄）。
 */
function nextSlotMs(crons, nowMs) {
  let best = Infinity
  for (const cs of Object.values(crons || {})) {
    if (!cs) continue
    for (let t = Math.floor(nowMs / 60000) * 60000 + 60000; t < nowMs + 3 * 864e5; t += 60000) {
      if (cronAt(cs, t)) {
        if (t < best) best = t
        break
      }
    }
  }
  return best
}

/**
 * 某支 cron「最早一個已經過去 minAge 分鐘」嘅時段（向前逐分鐘掃，最多三天）。
 * 用 lastSlot 會撞到另一個坑：哨兵喺 :15 檢查時，最後一個時段啱啱先開始 5 分鐘，
 * min-age 閘永遠擋死 → 永遠補唔到。要搵嘅係「上一個已經結朿嘅時段」。
 */
function lastAgedSlot(cs, nowMs, minAgeMin) {
  if (!cs) return 0
  const horizon = nowMs - minAgeMin * 60000
  for (let t = Math.floor(nowMs / 60000) * 60000; t > nowMs - 3 * 864e5; t -= 60000) {
    if (t <= horizon && cronAt(cs, t)) return t
  }
  return 0
}

/**
 * 「嗰個時段係咪俾人食咗」需要存在證明，唔可以睇 `runCount`／`lastRunAt`。
 * 12-01 實錄：`repost-automations.py --apply` 係 delete＋post，新 id 嘅 `runCount` 與
 * `lastRunAt` 一律歸零，舊 planCatch 就把 22:10／23:10 兩個已過時段判成「從未觸發」，
 * 貼咗兩條補跑，反過嚟餓死真正排定嘅 01:10 march 同 02:10 ui。而且 Strata 熄咗嗰陣
 * 呢啲欄位照樣報 `fired`，實證證明會講大話，一概唔再作為依據。
 * 而家只問兩件事：
 *   1. 存在證明（本函式，就地寫帳）：第一次見到嘅 id、或 runCount 比上次觀察到嘅仲細
 *      （即係被人重貼／重置過）→ 佢喺嗰個時段存唔存在根本無從得知 → `known:false`，
 *      等下一輪再講（到時已有觀察紀錄，判準回到第 2 點）；
 *   2. 成果證據（planCatch 嘅 `outputAfterSlot`）：該時段之後條分支有冇新 commit。
 *      冇成果先補，有成果一律唔補 —— 唔使再估「佢有冇跑過」。
 */
function automationHistory(ledger, id, runCount, nowMs) {
  if (!id) return { known: false, reason: '讀唔到自動化 id，無法證明佢嗰時存在' }
  const now = Math.floor(nowMs / 1000)
  const seen = ledger[id]
  const cur = Number(runCount)
  if (!seen) {
    ledger[id] = { firstSeen: now, runCount: Number.isFinite(cur) ? cur : 0 }
    return { known: false, reason: '排程先重貼（首次見到呢條自動化），歷史未知' }
  }
  const prev = Number(seen.runCount)
  if (Number.isFinite(prev) && Number.isFinite(cur) && cur < prev) {
    seen.runCount = cur
    seen.resetAt = now
    return { known: false, reason: `排程先重貼（runCount ${prev} → ${cur}），歷史未知` }
  }
  if (Number.isFinite(cur)) seen.runCount = cur
  seen.seenAt = now
  return { known: true, reason: '' }
}

/**
 * 補跑該輪嘅 prompt：喺原本嘅正式 prompt 上面改兩處 ——
 * 喺最前加一行「本輪係補跑、預算 N 分鐘」，並將 `agent-run.sh start <key>`
 * 換成 `agent-run.sh start <key> N`，令鎖檔第四行就寫住 20 分鐘。
 * 兩邊（agent-run.sh 同本腳本）都讀該行，先至唔會用 45 分鐘去判一輪 20 分鐘嘅補跑。
 */
function catchupPrompt(prompt, key, minutes) {
  const text = String(prompt || '')
  // 冪等：已經係補跑 prompt 就原樣返回（萬一 live 匹配到補跑條，唔會疊疊加加）
  if (text.startsWith('【補跑輪】')) return text
  const head = `【補跑輪】本輪預算 ${minutes} 分鐘：開工要用 sh scripts/agent-run.sh start ${key} ${minutes}，` +
    `做到 ${minutes} 分鐘（left 印 TIMEUP）或滿 12 項就收工，務必 end 放鎖，唔好阻住下一條整點排程。`
  const body = text.replace(
    new RegExp(`(agent-run\\.sh\\s+start\\s+${String(key).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})(?!\\s+\\d)`),
    `$1 ${minutes}`
  )
  return `${head}\n${body}`
}

/** 排程登記表 → 各軌道嘅 sessionID 與 worktree（補跑要用返原本嗰支嘅 session） */
function parseSessions(doc, keys) {
  const out = {}
  const raw = (doc || {}).agents || doc || {}
  const list = Array.isArray(raw) ? raw : Object.entries(raw).map(([k, v]) => ({ key: k, ...(v || {}) }))
  for (const a of list) {
    const k = a.key || String(a.name || '').split(/[-—]/)[0]
    if (a.sessionID && keys.includes(k)) out[k] = { sessionID: a.sessionID, directory: a.worktree || '' }
  }
  return out
}

/**
 * 模型鎖：排程只准打 strata 端點。端點只要指向 Ollama（11434 或任何含 ollama 嘅 host）就一律拒 —
 * 使用者明令不准用 Ollama（medgemma2:26b 食 20 GB GPU），而且 2026-12-04 試過一次全線切過去，
 * 成條排程靜食 ECONNREFUSED。純函式，--selftest 直接種失敗驗佢。
 */
function endpointAllowed(base) {
  const s = String(base || '')
  if (!s) return false
  return !/11434|ollama/i.test(s)
}

/** 模型鎖登記的型號短名（strata/qwen4-35b-a3b-gsq-rco-q4_k_s → qwen4-35b-a3b-gsq-rco-q4_k_s）；讀不到回 null */
function modelIdFromLock(lock) {
  const m = String((lock || {}).model || '')
  if (!m) return null
  const i = m.lastIndexOf('/')
  return i >= 0 ? m.slice(i + 1) : m
}

/** 依序讀模型鎖，第一份讀到且含型號的即權威（root 安裝版優先，payload 來源做 fallback） */
function readModelLock() {
  const paths = [
    '/Library/Application Support/historyfirst/model-lock.json',
    join(homedir(), '.agent-runtime/v2/model-lock.json'),
  ]
  for (const p of paths) {
    try {
      const j = JSON.parse(readFileSync(p, 'utf8'))
      if (modelIdFromLock(j)) return j
    } catch {
      /* 下一份 */
    }
  }
  return null
}

/** 端點模型清單有没有含住鎖定的型號。純函式，--selftest 直接種失敗驗佢。 */
function servesLockedModel(ids, want) {
  if (!want) return false
  return (Array.isArray(ids) ? ids : []).some((i) => String(i || '').includes(want))
}

/** 探測本機模型端點；回 ok=false 代表排程這段時間一定做不成事 */
async function probeModel() {
  const file = process.env.HF_OPENCODE_CONFIG || join(homedir(), '.config/opencode/opencode.json')
  let cfg
  try {
    cfg = JSON.parse(readFileSync(file, 'utf8'))
  } catch {
    return { ok: null, note: `讀不到 ${file}` }
  }
  const st = ((cfg.providers || {}).strata || {}).settings || {}
  const base = st.baseURL || 'http://127.0.0.1:8080/v1'
  if (!endpointAllowed(base)) return { ok: false, note: `模型鎖拒絕非 strata 端點（${base}）` }
  try {
    const res = await fetch(`${base.replace(/\/$/, '')}/models`, {
      headers: { Authorization: `Bearer ${st.apiKey || ''}` },
      signal: AbortSignal.timeout(8000),
    })
    if (!res.ok) return { ok: false, note: `${base} 回 HTTP ${res.status}` }
    const body = await res.json()
    const ids = (body.data || []).map((m) => m.id)
    const want = modelIdFromLock(readModelLock())
    if (!want) {
      return { ok: null, note: `讀不到模型鎖型號，無法核對（${base} → ${JSON.stringify(ids)}）` }
    }
    return { ok: servesLockedModel(ids, want), note: `${base} → ${JSON.stringify(ids)}（鎖定模型 ${want}）` }
  } catch (e) {
    return { ok: false, note: `${base}：${String(e.message || e).slice(0, 60)}` }
  }
}

/**
 * 同一种靜默狀態每 6 小時只記帳一次，免得 06:35 與人工重跑把同一件事重複寫入
 * 告警檔；但「上次報的靜默之後又出過成果、現在再度靜默」要能再報一次。
 * 判準抽成純函式，方便 --selftest 驗。
 */
function shouldAlert(prev, nowMs, lastMs, cooldownMs) {
  if (!prev) return true
  if (Number(prev.last) !== lastMs) return true
  return nowMs - Number(prev.at) >= cooldownMs
}
const ALERT_COOLDOWN_MS = 6 * 3600e3

/**
 * 報告與告警檔都是本機（Asia/Hong_Kong）讀的，cron 也按本機時區觸發，
 * 所以時間一律顯示本機時間；UTC 與本機差八小時，判讀「哪一輪該觸發」時容易錯位。
 */
function localStamp(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
}

/** 從收割 commit 的標題與內文抓出它包含哪幾支（兩者都要認：腳本開的寫標題與內文，人工開的可能只寫其中一樣） */
function harvestedKeys(subject, body) {
  const named = new Set()
  const t = String(subject || '').match(/合併 ([^（(]*)分支成果/)
  if (t) for (const k of t[1].split(/[、,，]/)) named.add(k.trim())
  const b = String(body || '').match(/收割分支：(.+)/)
  if (b) for (const k of b[1].split(/[、,，]/)) named.add(k.trim())
  return named
}

/**
 * 各軌道「最近一次有成果落地」的時刻。主來源是主線上的收割 commit：
 * 標題「合併 a、b、… 分支成果（日期）」與內文「收割分支：a,b」都寫明包含哪幾支。
 * 為什麼不直接用分支頭的時間：`--land` 會把每一支都指回 main，分支頭因此
 * 永遠是最新的，單支停擺會被其他支的落地掩蓋（實測過這種掩蓋）。
 * 主線查不到紀錄時才退回分支頭時間，並在報告裡註明來源。
 */
function lastOutputByTrack(mainSha, keys) {
  const raw = shOrEmpty(['log', mainSha, '--since=60.days', '--format=%ct%x1f%s%x1f%b%x1e'])
  const hits = {}
  for (const rec of raw.split('\x1e')) {
    const [ctStr, subject, body] = rec.split('\x1f')
    if (!ctStr) continue
    const ms = Number(ctStr) * 1000
    if (!Number.isFinite(ms)) continue
    for (const k of harvestedKeys(subject, body)) if (keys.includes(k) && !(hits[k] > ms)) hits[k] = ms
  }
  return hits
}

/** 逐軌道判靜默；回 { silent, probe } 供報告與 exit code 使用 */
async function checkOutput(rows, keys, mainSha) {
  const { crons, source } = loadCrons(keys)
  const harvest = lastOutputByTrack(mainSha, keys)
  const now = Date.now()
  const lines = []
  const silent = []
  let judged = 0
  for (const r of rows) {
    const k = r.key
    const cs = cronParse(crons[k] || '')
    if (!cs) {
      lines.push(`  ${k.padEnd(9)} cron「${crons[k]}」無法解析 — 無法判測`)
      continue
    }
    if (!r.tipCommit) {
      lines.push(`  ${k.padEnd(9)} 讀不到分支頭時間（分支缺失？）— 無法判測`)
      continue
    }
    const fromHarvest = harvest[k] !== undefined && harvest[k] >= r.tipCommit
    const last = fromHarvest ? harvest[k] : r.tipCommit
    const agoH = (now - last) / 36e5
    const due = roundsSince(cs, last, now)
    const bad = due >= SILENT_ROUNDS
    if (bad) silent.push({ key: k, due, agoH, last })
    judged++
    lines.push(
      `  ${k.padEnd(9)} 上次成果 ${localStamp(new Date(last))}（${agoH.toFixed(1)} 小時前，${fromHarvest ? '收割紀錄' : '分支頭'}）` +
        `｜應已觸發 ${due} 輪 ${bad ? `🔴 靜默（門檻 ${SILENT_ROUNDS}）` : '✓'}`
    )
  }
  const probe = silent.length && !NO_PROBE ? await probeModel() : null
  console.log(`\n產出哨兵（判準：距上一次成果期間應觸發 ≥ ${SILENT_ROUNDS} 輪卻無 commit；cron 來源 ${source}）`)
  console.log(lines.join('\n'))
  if (silent.length) {
    if (silent.length === judged) {
      console.log('🔴 全部軌道同時靜默 → 高度疑似排程側或模型側整體故障（11-29 夜至 11-30 晨即此模式）')
    }
    if (probe && probe.ok === false) {
      console.log(`🔴 本機模型端點不可用 → 這些輪次是「靜默失敗」，不是沒有工作：\n   ${probe.note}`)
    } else if (probe && probe.ok === true) {
      console.log(`🟠 模型端點正常（${probe.note}）→ 可能是佇列已空，或每輪都收到 BUSY；要查該軌道的 agent 報告`)
    }
    const stateFile = `${ALERT_LOG}.state.json`
    let state = {}
    try {
      state = JSON.parse(readFileSync(stateFile, 'utf8'))
    } catch {
      state = {}
    }
    const stamp = localStamp()
    const fresh = silent.filter((s) => shouldAlert(state[s.key], now, s.last, ALERT_COOLDOWN_MS))
    if (fresh.length) {
      const why = probe && probe.ok === false ? '本機模型端點不可用' : probe && probe.ok === true ? '模型正常，疑似無成果可交' : '未探測'
      try {
        appendFileSync(
          ALERT_LOG,
          fresh.map((s) => `${stamp}  🔴 ${s.key}：距上次成果 ${s.agoH.toFixed(1)} 小時、期間應觸發 ${s.due} 輪｜${why}`).join('\n') + '\n'
        )
        for (const s of fresh) state[s.key] = { at: now, last: s.last }
        writeFileSync(stateFile, JSON.stringify(state, null, 2))
        console.log(`已記帳 ${fresh.length} 條 → ${ALERT_LOG}`)
      } catch (e) {
        console.log(`⚠ 告警檔寫不入（${String(e.message || e).slice(0, 60)}）；以上結論仍有效`)
      }
    } else {
      console.log(`（同狀態已在前 ${ALERT_COOLDOWN_MS / 36e5} 小時內記帳過，不重複寫檔）`)
    }
  }
  return { silent, probe }
}

/* ---------------- 補跑（catch-up） ---------------- */

/** 本地牆鐘 `YYYY-MM-DDTHH:MM`（排程 API 收的呢個格式一律按本機時區＝Asia/Hong_Kong） */
function localIso(d) {
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`
}

/**
 * OpenCode 背景服務的 HTTP API（Basic 驗證，同看門狗同一條路）。
 * 監聽埠每次開 app 都會換，所以即時用 lsof 搵；讀不到就回 null，
 * 讓補跑自己講「做唔到」，不要把例外拋出去把整個哨兵弄死。
 */
function opencodeApi() {
  let out = ''
  try {
    out = execFileSync('lsof', ['-nP', '-iTCP', '-sTCP:LISTEN'], { encoding: 'utf8' })
  } catch {
    return null
  }
  let port = 0
  for (const line of out.split('\n')) {
    const head = (line.split(/\s+/)[0] || '')
    if (!head.startsWith('opencode')) continue
    const m = line.match(/127\.0\.0\.1:(\d+)/)
    if (m) {
      port = Number(m[1])
      break
    }
  }
  if (!port) return null
  let pw = ''
  try {
    pw = JSON.parse(readFileSync(join(homedir(), '.config', 'opencode', 'service.json'), 'utf8')).password || ''
  } catch {
    return null
  }
  if (!pw) return null
  const auth = Buffer.from(`opencode:${pw}`).toString('base64')
  const call = async (method, path, body) => {
    try {
      const res = await fetch(`http://127.0.0.1:${port}${path}`, {
        method,
        headers: { Authorization: `Basic ${auth}`, 'content-type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(20000),
      })
      const text = await res.text()
      if (!res.ok) return { error: `HTTP ${res.status} ${text.slice(0, 140)}` }
      return { data: text.trim() ? JSON.parse(text).data : null }
    } catch (e) {
      return { error: `${typeOf(e)}：${String(e && e.message ? e.message : e).slice(0, 120)}` }
    }
  }
  return { port, call }
}

function typeOf(e) {
  return (e && e.constructor && e.constructor.name) || 'Error'
}

/** 排程 API 嘅時間欄位可能是 epoch ms、epoch 秒或 ISO 字串；一律換成 ms，讀唔到當 0 */
function toMs(v) {
  if (typeof v === 'number' && Number.isFinite(v)) return v > 1e11 ? v : v * 1000
  if (typeof v === 'string') {
    const t = Date.parse(v)
    if (Number.isFinite(t)) return t
    const n = Number(v)
    if (Number.isFinite(n)) return n > 1e11 ? n : n * 1000
  }
  return 0
}

/** 該 session 的正式排程（排除本腳本貼的 catchup-* 與接力排程 relay-*）；id 前綴帶時間序，取最新一條 */
async function liveAutomation(api, sessionID) {
  const r = await api.call('GET', `/api/experimental/automation?sessionID=${encodeURIComponent(sessionID)}`)
  if (r.error) return { error: r.error }
  const list = (r.data || []).filter((a) => a && a.action && a.action.type === 'prompt' && !/^(?:catchup|relay)-/.test(a.name || ''))
  list.sort((a, b) => String(b.id || '').localeCompare(String(a.id || '')))
  return { auto: list[0] || null }
}

/**
 * 補跑決策（純函式，`--selftest` 直接驗，不需網路）。
 * 判準改做**睇成果，唔睇觸發紀錄**：該軌道最近一個已過去嘅時段之後，條分支冇任何新
 * commit 就先補（12-01 教訓：觸發欄位喺模型缺席時照樣報 fired，靠佢哋一定誤判）。
 * 四道閘：存在證明（排程啱啱重貼過 → 唔補）、下一條排程要有足夠預留時間、
 * 同一支冷卻、24 小時上限；再加「嗰個時段已有成果 → 唔補」。
 */
function planCatch(items, nowMs, opt) {
  const ready = []
  for (const it of items) {
    if (!it.slot) {
      it.skip = '讀唔到 cron，或三天內冇已過去的時段'
      continue
    }
    if (!it.sessionID) {
      it.skip = '登記表無 sessionID'
      continue
    }
    if (it.status === 'paused') {
      it.skip = '正式排程係 paused'
      continue
    }
    if (it.apiError) {
      it.skip = `讀唔到正式排程（${it.apiError}）`
      continue
    }
    if (it.historyKnown === false) {
      it.skip = it.historyReason || '排程先重貼，歷史未知'
      continue
    }
    if (it.alreadyDone) {
      it.skip = '本時段已補過'
      continue
    }
    // 閘一：唔准食咗下一輪 —— 補跑要喺下一條排程開工之前收口放鎖
    if (it.headroomMin !== undefined && it.headroomMin < opt.leadMin) {
      it.skip = `下一條排程 ${Math.round(it.headroomMin)} 分鐘後就開工（要預留 ${opt.leadMin} 分鐘）`
      continue
    }
    // 閘二：冷卻 —— 補咗一次都係零成果，即係嗰條隊真空，唔好再打
    if (it.lastCatch && nowMs - it.lastCatch < opt.cooldownMin * 60000) {
      it.skip = `上輪補跑未過冷卻（${opt.cooldownMin} 分鐘）`
      continue
    }
    // 閘三：24 小時上限 —— 防住長期無嘢可做變成每個鐘燒一輪
    if (it.catches24h >= opt.perDayMax) {
      it.skip = `24 小時內已補 ${it.catches24h} 次（上限 ${opt.perDayMax}）`
      continue
    }
    // 閘四：該時段之後分支有冇新 commit —— 有即係跑過，唔算被吃掉
    if (it.outputAfterSlot) {
      it.skip = '該時段之後已有成果，唔算被吃掉'
      continue
    }
    it.reason = '嗰個時段無成果（模型缺席或開工即死）'
    ready.push(it)
  }
  ready.sort((a, b) => a.slot - b.slot)
  return ready.slice(0, opt.max)
}

/** 清走過期未觸發嘅 catchup-*（例如貼落去嗰陣 app 熄緊）；只刪自己命名嘅嘢 */
async function pruneCatchUps(api) {
  const r = await api.call('GET', '/api/experimental/automation')
  if (r.error) return r.error
  const now = Date.now()
  let n = 0
  for (const a of r.data || []) {
    if (!/^catchup-/.test(a.name || '')) continue
    const created = (a.time && a.time.created) || 0
    if (a.status === 'done' || (!a.status && now - created > 6 * 36e5)) {
      const del = await api.call('DELETE', `/api/experimental/automation/${a.id}`)
      if (!del.error) n++
    }
  }
  return n
}

/** 補跑主流程；回 exit code：0 無事或已補、3 有候選但貼唔落、4 前提唔符 */
/** 補跑狀態檔：舊版用扁平鍵（`key@分鐘`／`_key`），讀到就搬進新結構，唔使人手清檔 */
function migrateCatchState(raw) {
  const st = { slots: {}, tracks: {}, automations: {}, ...raw }
  st.slots ||= {}
  st.tracks ||= {}
  st.automations ||= {}
  for (const k of Object.keys(st)) {
    if (k.includes('@')) {
      const [key, minute] = k.split('@')
      st.slots[`${key}@${minute}`] = st[k]
      delete st[k]
    } else if (k.startsWith('_')) {
      st.tracks[k.slice(1)] = st[k]
      delete st[k]
    }
  }
  return st
}

/** 該軌道 24 小時內已補過幾次（閘三嘅計數，純函式） */
function catchCount(state, key, nowMs) {
  const list = (state.tracks[key] || {}).history || []
  return list.filter((at) => nowMs - at < 864e5).length
}

/** 由 root／v2 登記表攞五支嘅 session 與 worktree（補跑要照佢哋嘅 session 貼排程）。 */
function registrySessions(keys) {
  let sess = {}
  for (const file of REGISTRY_FILES) {
    try {
      Object.assign(sess, parseSessions(JSON.parse(readFileSync(file, 'utf8')), keys))
      if (Object.keys(sess).length) break
    } catch {
      /* 呢份讀唔到就試下一份 */
    }
  }
  return sess
}

/**
 * 早期收工（有人揸鎖／模型唔通）都要記帳。實錄 12-01 06:15：哨兵連續幾輪喺鎖檢查就 return，
 * `catch-up.state.json` 一直建唔起來 → 「首次見到呢條自動化」永遠判「歷史未知」，
 * 到真需要補跑嗰陣反而補唔到（存在證明由首次見到先開始累積）。
 * @returns {number} 本次 touched 咗幾多條自動化
 */
async function recordSeenAutomations(keys, now) {
  const api = opencodeApi()
  if (!api) return 0
  let state
  try {
    state = migrateCatchState(JSON.parse(readFileSync(CATCH_STATE, 'utf8')))
  } catch {
    state = migrateCatchState({})
  }
  const sess = registrySessions(keys)
  let touched = 0
  for (const k of keys) {
    const sid = (sess[k] || {}).sessionID
    if (!sid) continue
    const got = await liveAutomation(api, sid)
    if (!got.auto) continue
    const before = state.automations[got.auto.id] === undefined
    automationHistory(state.automations, got.auto.id, got.auto.runCount, now)
    if (before) touched += 1
  }
  try {
    writeFileSync(CATCH_STATE, JSON.stringify(state, null, 2))
  } catch (e) {
    console.log(`⚠ 記帳寫唔入 ${CATCH_STATE}：${String(e.message || e).slice(0, 60)}`)
  }
  return touched
}

async function catchUp(rows, keys, mainSha) {
  const now = Date.now()
  const lines = []
  let headInfo = ''
  const flush = () => {
    const text = `# 補跑檢查 ${localStamp(new Date(now))}｜${headInfo}\n` + lines.map((l) => l + '\n').join('')
    try {
      writeFileSync(CATCH_LOG, text)
    } catch (e) {
      console.log(`⚠ 補跑紀錄寫唔入 ${CATCH_LOG}：${String(e.message || e).slice(0, 60)}`)
    }
  }
  const say = (msg) => {
    console.log(msg)
    lines.push(msg.replace(/^\s+/, ''))
  }

  console.log('\n補跑哨兵')
  // 前提一：唔好同排程 agent 搶同一個時段（喺度跑嘅嗰支收工會自己放鎖）
  const lk = readLock()
  if (lk && lockAlive(lk)) {
    const seen = await recordSeenAutomations(keys, now)
    headInfo = `${lockHolder()} 正在持鎖 → 唔補${seen ? `｜記帳 ${seen} 條自動化` : ''}`
    flush()
    console.log(`⏸ ${lockHolder()} 正在持鎖 → 呢一刻唔補跑（構造上唔會有兩支同時郁）`)
    return 0
  }
  // 前提二：模型端點要返嚟，否則補落去都係食 ECONNREFUSED
  const probe = await probeModel()
  if (probe.ok !== true) {
    const seen = await recordSeenAutomations(keys, now)
    headInfo = `模型端點不可達 → 唔補：${probe.note}${seen ? `｜記帳 ${seen} 條自動化` : ''}`
    flush()
    console.log(`⏸ 本機模型端點仲未可用 → 而家補跑都會食 ECONNREFUSED：${probe.note}`)
    return 0
  }
  const api = opencodeApi()
  if (!api) {
    headInfo = '搵唔到 OpenCode 背景服務 → 唔補'
    flush()
    console.log('⚠ 搵唔到 OpenCode 背景服務（lsof 無 opencode 監聽埠，或讀唔到 service.json）→ 無法補跑')
    return 4
  }
  // 每日收割（預設 06:35）嗰個鐘唔補：一輪補跑 20 分鐘會撞入收割揸鎖嘅時段，成日就冇 Harvested
  if (skipHour(new Date(now), CATCH_SKIP_HOUR)) {
    headInfo = `喺每日收割嘅時段（${CATCH_SKIP_HOUR} 點）→ 唔補`
    flush()
    console.log(`而家係每日收割嘅時段（${CATCH_SKIP_HOUR} 點）→ 本輪唔補，交返俾 06:35 條排程`)
    return 0
  }
  const { crons } = loadCrons(keys)
  const parsed = {}
  for (const k of keys) parsed[k] = cronParse(crons[k] || '')
  const harvest = lastOutputByTrack(mainSha, keys)
  const sess = registrySessions(keys)
  let state
  try {
    state = migrateCatchState(JSON.parse(readFileSync(CATCH_STATE, 'utf8')))
  } catch {
    state = migrateCatchState({})
  }
  const headroom = (nextSlotMs(parsed, now) - now) / 60000
  headInfo = `下一條排程 ${Number.isFinite(headroom) ? Math.round(headroom) + ' 分鐘後' : '未知'}｜模型可達｜預算 ${CATCH_BUDGET} 分鐘`

  const items = []
  for (const r of rows) {
    const k = r.key
    const cs = parsed[k]
    const slot = lastAgedSlot(cs, now, CATCH_MIN_AGE)
    const tip = r.tipCommit || 0
    const last = harvest[k] !== undefined && harvest[k] >= tip ? harvest[k] : tip
    const s = sess[k] || {}
    const item = {
      key: k,
      sessionID: s.sessionID || '',
      directory: s.directory || wtOf(k),
      slot,
      lastOut: last,
      slotKey: `${k}@${slot ? localStamp(new Date(slot)).slice(0, 16) : 'none'}`,
      headroomMin: headroom,
      alreadyDone: false,
      lastCatch: (state.tracks[k] || {}).at || 0,
      catches24h: catchCount(state, k, now),
      status: '',
    }
    item.alreadyDone = slot > 0 && !!state.slots[item.slotKey]
    if (item.sessionID) {
      const got = await liveAutomation(api, item.sessionID)
      if (got.error) item.apiError = got.error
      else if (!got.auto) item.apiError = '無正式排程'
      else {
        const h = automationHistory(state.automations, got.auto.id, got.auto.runCount, now)
        item.historyKnown = h.known
        item.historyReason = h.reason
        item.status = got.auto.status || ''
        item.autoName = got.auto.name
        item.prompt = got.auto.action.prompt
      }
    }
    items.push(item)
  }
  const picks = planCatch(items, now, {
    cooldownMin: CATCH_COOLDOWN,
    max: CATCH_MAX,
    leadMin: CATCH_LEAD,
    perDayMax: CATCH_PER_DAY,
  })
  for (const it of items) {
    const slotTxt = it.slot ? localStamp(new Date(it.slot)) : '—'
    const outTxt = it.lastOut ? localStamp(new Date(it.lastOut)) : '無紀錄'
    const flag = picks.includes(it) ? `🟢 補跑（${it.reason}）` : `·  ${it.skip || ''}`
    say(`  ${it.key.padEnd(9)} 最近已過去時段 ${slotTxt}｜上次成果 ${outTxt}｜${flag}`)
  }
  if (!picks.length) {
    flush()
    return 0
  }
  const pruned = await pruneCatchUps(api)
  if (typeof pruned === 'number' && pruned) say(`（清走 ${pruned} 條過期未觸發嘅 catchup-*）`)

  let fired = 0
  for (const it of picks) {
    const name = `catchup-${it.key}-${localStamp(new Date(it.slot)).replace(/[- :]/g, '')}`
    const body = {
      sessionID: it.sessionID,
      directory: it.directory,
      name,
      trigger: { type: 'at', at: localIso(new Date(now + 60000)), tz: 'Asia/Hong_Kong' },
      action: {
        type: 'prompt',
        prompt: catchupPrompt(it.prompt, it.key, CATCH_BUDGET),
        to: { session: it.sessionID },
      },
      expires: localIso(new Date(now + 3 * 36e5)),
    }
    if (CATCH_DRY) {
      say(`  （--catch-dry）本該貼 ${name}（預算 ${CATCH_BUDGET} 分鐘）`)
      fired++
      continue
    }
    let res = await api.call('POST', '/api/experimental/automation', body)
    if (res.error) res = await api.call('POST', '/api/experimental/automation', { ...body, expires: undefined })
    if (res.error) {
      say(`  🔴 ${it.key} 補跑貼唔落：${res.error}`)
      continue
    }
    fired++
    const at = Date.now()
    state.slots[it.slotKey] = { at, id: (res.data || {}).id || '' }
    const track = state.tracks[it.key] || {}
    track.at = at
    track.reason = it.reason
    track.history = [...catchHistory(track), at]
    state.tracks[it.key] = track
    say(`  🟢 ${it.key}：補跑「${it.autoName}」時段 ${localStamp(new Date(it.slot))}（${it.reason}）→ 預算 ${CATCH_BUDGET} 分 → ${(res.data || {}).id || ''}`)
  }
  // 帳本只留 7 日，唔使自己長
  for (const bucket of ['slots']) {
    for (const k of Object.keys(state[bucket])) {
      if (now - ((state[bucket][k] || {}).at || 0) > 7 * 864e5) delete state[bucket][k]
    }
  }
  for (const k of Object.keys(state.tracks)) {
    const t = state.tracks[k]
    t.history = catchHistory(t).filter((at) => now - at < 864e5)
  }
  for (const id of Object.keys(state.automations)) {
    if (now - ((state.automations[id] || {}).seenAt || 0) * 1000 > 7 * 864e5) delete state.automations[id]
  }
  try {
    writeFileSync(CATCH_STATE, JSON.stringify(state, null, 2))
  } catch (e) {
    console.log(`⚠ 狀態檔寫唔入 ${CATCH_STATE}：${String(e.message || e).slice(0, 60)}（同一時段可能會再補一次）`)
  }
  flush()
  return fired ? 0 : 3
}

/** 帳本裡該軌道嘅歷史時間戳（舊檔可能無呢個欄） */
function catchHistory(track) {
  return Array.isArray(track.history) ? track.history.filter((n) => Number.isFinite(n)) : []
}

/**
 * 工作單是否還有可領的 ☐。口徑與 agent-queue 的 isOpenPlanRow 相同：
 * 只認行首 ☐，驗收後掛 blocked: 的行不計。
 * 只看 enrichment、march、map、portraits；citations 多為封鎖承襲單，不觸發補發。
 * portraits 雖是承襲單，未完成 ☐ 仍算未見底，避免頭像票無人領取時被當成佇列清空。
 */
const PLAN_QUEUE_TRACKS = ['enrichment', 'march', 'map', 'portraits']
function isOpenPlanLine(text) {
  return /^\s*☐/.test(text) && !/\bblocked\s*:/i.test(text)
}
function countOpenPlanText(text) {
  return String(text || '').split('\n').filter(isOpenPlanLine).length
}
function latestPlanDate(names) {
  const dirs = names.filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)).sort()
  return dirs.length ? dirs[dirs.length - 1] : null
}
function hkPlanDate() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Hong_Kong',
  }).format(new Date())
}
function openPlanCountInDir(dir) {
  if (!dir || !existsSync(dir)) return 0
  let open = 0
  for (const track of PLAN_QUEUE_TRACKS) {
    const p = join(dir, `${track}.md`)
    if (!existsSync(p)) continue
    open += countOpenPlanText(readFileSync(p, 'utf8'))
  }
  return open
}
function latestPlanDir(root) {
  const base = join(root, 'docs', 'plans')
  if (!existsSync(base)) return null
  let names = []
  try {
    names = readdirSync(base)
  } catch {
    return null
  }
  const date = latestPlanDate(names)
  return date ? join(base, date) : null
}
function openPlanCountAtRev(rev) {
  const listed = shOrEmpty(['ls-tree', '--name-only', `${rev}:docs/plans`])
  const date = latestPlanDate(listed.split('\n'))
  if (!date) return 0
  let open = 0
  for (const track of PLAN_QUEUE_TRACKS) {
    const text = shOrEmpty(['show', `${rev}:docs/plans/${date}/${track}.md`])
    open += countOpenPlanText(text)
  }
  return open
}
function restorePlanDir(cwd) {
  shOrEmpty(['checkout', '-q', '--', 'docs/plans'], cwd)
  shOrEmpty(['clean', '-fd', '--', 'docs/plans'], cwd)
}
/**
 * 三軌見底才補發。產生了新的未封鎖 ☐ 就提交；否則還原，不留髒工作區。
 * @returns {{ wrote: boolean, open: number, iso: string }}
 */
function replenishWorkOrders(cwd) {
  const before = openPlanCountInDir(latestPlanDir(cwd))
  if (before > 0) {
    console.log(`工作單仍有 ${before} 條未封鎖 ☐，不補發。`)
    return { wrote: false, open: before, iso: '' }
  }
  console.log('enrichment、march、map 已無未封鎖 ☐，補發工作單…')
  beat()
  const r = spawnSync(
    process.execPath,
    ['scripts/gen_work_orders.mjs', '--write'],
    { cwd, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 },
  )
  beat()
  const log = `${r.stdout || ''}${r.stderr || ''}`
  if (r.status !== 0) {
    restorePlanDir(cwd)
    console.error(log.split('\n').filter(Boolean).slice(-30).join('\n'))
    die('gen_work_orders --write 失敗，中止收割')
  }
  const iso = (latestPlanDir(cwd) || '').split('/').pop() || hkPlanDate()
  const after = openPlanCountInDir(latestPlanDir(cwd))
  const dirty = shOrEmpty(['status', '--porcelain', '--', 'docs/plans'], cwd)
  const brief = log
    .split('\n')
    .filter((l) => l.startsWith('gen_work_orders') || l.startsWith('  '))
    .slice(0, 12)
  if (brief.length) console.log(brief.join('\n'))
  if (after <= 0 || !dirty) {
    restorePlanDir(cwd)
    console.log('補發後仍無新的未封鎖 ☐，不另開提交。')
    return { wrote: false, open: after, iso }
  }
  sh([...IDENT, 'add', '--', 'docs/plans'], cwd)
  sh(
    [...IDENT, 'commit', '-q', '-m', `chore(plans): 補發 ${iso} 工作單`],
    cwd,
  )
  console.log(`已提交 chore(plans): 補發 ${iso} 工作單（未封鎖 ☐ ${after} 條）`)
  return { wrote: true, open: after, iso }
}

/** 哨兵新邏輯的自檢：全部是純函式，不需網路與倉庫狀態 */
function selftest() {
  let bad = 0
  const ok = (name, cond, got) => {
    if (cond) console.log(`  ✓ ${name}`)
    else {
      bad++
      console.log(`  ✗ ${name}${got === undefined ? '' : ` → 實得 ${JSON.stringify(got)}`}`)
    }
  }
  const cs = cronParse('10 0,3,7,11,14,18,21 * * *')
  ok('cron 解析：列表時段', cs && cs.hour.size === 7 && cs.hour.has(0) && cs.hour.has(21) && !cs.hour.has(1), cs && [...cs.hour])
  ok(
    '工作單：只計未封鎖的行首 ☐',
    countOpenPlanText(
      '☐ 待辦\n☐ 封鎖｜ blocked: 理由\n☑ 已做\n正文提到 ☐ 不算\n',
    ) === 1,
    countOpenPlanText('☐ 待辦\n☐ 封鎖｜ blocked: 理由\n☑ 已做\n正文提到 ☐ 不算\n'),
  )
  ok('cron 解析：星期星號＝萬用', cs && cs.dowStar === true)
  ok('cron 解析：範圍與步長', !!cronParse('*/15 9-17/2 1,15 1 */2'))
  ok('cron 解析：越界要拒絕', cronParse('60 0 * * *') === null && cronParse('* 24 * * *') === null && cronParse('a 0 * * *') === null)
  ok('cron 解析：欄數不對要拒絕', cronParse('10 8 * *') === null)
  // 模型鎖：Ollama 端點（11434／host 含 ollama／空）一律拒，strata 先過 — 呢行就係種落嘅失敗驗證
  ok(
    '模型鎖：Ollama 端點一律拒',
    endpointAllowed('http://127.0.0.1:8080/v1') === true &&
      endpointAllowed('http://127.0.0.1:11434/v1') === false &&
      endpointAllowed('http://Ollama.local/v1') === false &&
      endpointAllowed('') === false,
    [endpointAllowed('http://127.0.0.1:8080/v1'), endpointAllowed('http://127.0.0.1:11434/v1')]
  )
  // 模型鎖型號核對：probeModel 由鎖讀型號（2026-12-06 前寫死 'unsloth'，換 qwen4 後補跑永久誤判）
  ok(
    '模型鎖型號：短名抽取',
    modelIdFromLock({ model: 'strata/qwen4-35b-a3b-gsq-rco-q4_k_s' }) === 'qwen4-35b-a3b-gsq-rco-q4_k_s' &&
      modelIdFromLock({ model: 'qwen4-35b-a3b-gsq-rco-q4_k_s' }) === 'qwen4-35b-a3b-gsq-rco-q4_k_s' &&
      modelIdFromLock({}) === null &&
      modelIdFromLock(null) === null,
    [modelIdFromLock({ model: 'strata/qwen4-35b-a3b-gsq-rco-q4_k_s' }), modelIdFromLock(null)]
  )
  ok(
    '模型鎖型號：端點清單核對（含退役模型反向牙）',
    servesLockedModel(['qwen4-35b-a3b-gsq-rco-q4_k_s'], 'qwen4-35b-a3b-gsq-rco-q4_k_s') === true &&
      servesLockedModel(['qwen4-35b-a3b-ud-q4_k_xl'], 'qwen4-35b-a3b-gsq-rco-q4_k_s') === false &&
      servesLockedModel(['unsloth-ud-iq4_xs-v31'], 'qwen4-35b-a3b-gsq-rco-q4_k_s') === false &&
      servesLockedModel([], 'qwen4-35b-a3b-gsq-rco-q4_k_s') === false &&
      servesLockedModel(['x'], null) === false,
    [
      servesLockedModel(['qwen4-35b-a3b-gsq-rco-q4_k_s'], 'qwen4-35b-a3b-gsq-rco-q4_k_s'),
      servesLockedModel(['qwen4-35b-a3b-ud-q4_k_xl'], 'qwen4-35b-a3b-gsq-rco-q4_k_s'),
    ]
  )
  const at = (iso) => new Date(iso).getTime()
  ok('cron 命中：正點觸發', cronAt(cs, at('2026-11-30T11:10:00+08:00')))
  ok('cron 命中：錯過的分鐘不觸發', !cronAt(cs, at('2026-11-30T11:11:00+08:00')))
  const six = cronParse('10 * * * *')
  // 視窗是左開右閉的「上一輪成果之後、現在為止」：00:10 那輪已交貨，所以不算；到 06:09 只數到 05:10
  ok(
    '輪數計算：六小時窗口 → 5 輪（起點那輪不計）',
    roundsSince(six, at('2026-11-30T00:10:00+08:00'), at('2026-11-30T06:09:59+08:00')) === 5,
    roundsSince(six, at('2026-11-30T00:10:00+08:00'), at('2026-11-30T06:09:59+08:00'))
  )
  ok(
    '輪數計算：窗口剛好含 06:10 → 6 輪',
    roundsSince(six, at('2026-11-30T00:10:00+08:00'), at('2026-11-30T06:10:00+08:00')) === 6
  )
  ok('輪數計算：起點同刻不計', roundsSince(six, at('2026-11-30T03:10:00+08:00'), at('2026-11-30T03:10:00+08:00')) === 0)
  ok('輪數計算：終點同刻要計', roundsSince(six, at('2026-11-30T03:10:00+08:00'), at('2026-11-30T04:10:00+08:00')) === 1)
  ok('輪數計算：14 天上限（不爆數字）', roundsSince(cs, at('2020-01-01T00:00:00+08:00'), at('2026-11-30T09:00:00+08:00')) <= 14 * 7 * 7)
  const cooldown = 6 * 3600e3
  const t0 = at('2026-11-30T09:00:00+08:00')
  ok('告警去重：首次要記帳', shouldAlert(undefined, t0, 1, cooldown) === true)
  ok('告警去重：同一次靜默不重複', shouldAlert({ at: t0 - 3600e3, last: 1 }, t0, 1, cooldown) === false)
  ok('告警去重：滿 6 小時要再記', shouldAlert({ at: t0 - 7 * 3600e3, last: 1 }, t0, 1, cooldown) === true)
  ok('告警去重：出過新成果後再靜默要再記', shouldAlert({ at: t0 - 60e3, last: 777 }, t0, 888, cooldown) === true)
  ok('時間戳用本機時間且補零（月份不是 0 基）', localStamp(new Date(2026, 10, 30, 20, 5)) === '2026-11-30 20:05', localStamp(new Date(2026, 10, 30, 20, 5)))
  const ks = ['accuracy', 'ui']
  ok(
    '登記表 list 形態：只取指定軌道',
    JSON.stringify(parseRegistry({ agents: [{ key: 'ui', cron: '10 2 * * *' }, { key: 'x', cron: '0 1 * * *' }] }, ks)) ===
      JSON.stringify({ ui: '10 2 * * *' })
  )
  ok(
    '登記表 dict 形態：以 key 為索引',
    parseRegistry({ agents: { accuracy: { cron: '10 8 * * *' } } }, ks).accuracy === '10 8 * * *'
  )
  ok('登記表缺 cron：不寫入（讓 loadCrons 補內建值）', Object.keys(parseRegistry({ agents: [{ key: 'ui' }] }, ks)).length === 0)
  ok('內建 cron 全部可解析', Object.values(DEFAULT_CRONS).every((c) => cronParse(c) !== null), DEFAULT_CRONS)
  ok(
    '收割 commit 標題解析：認得出包含哪幾支',
    [...harvestedKeys('合併 accuracy、ui 分支成果（2026-11-30）', '')].sort().join(',') === 'accuracy,ui'
  )
  ok(
    '收割 commit 內文解析：只有「收割分支：」也要認',
    [...harvestedKeys('chore: harvest', '其他說明\n收割分支：map,march')].sort().join(',') === 'map,march'
  )
  ok('非收割 commit 不應誤認', harvestedKeys('feat(kid): 卡片骨架', '').size === 0)
  // CI 判讀：只看 conclusion，並把 Vercel 額度型失敗與程式碼紅燈分開（實錄 11-29）
  const roll = [
    { name: 'build-and-audit', status: 'COMPLETED', conclusion: 'SUCCESS' },
    { name: 'Vercel', status: 'COMPLETED', conclusion: 'SUCCESS' },
  ]
  ok('CI 全綠：可落地', ciVerdict(roll).pending.length === 0 && ciVerdict(roll).failed.length === 0, roll)
  ok(
    'CI 未結：要繼續等（不看 conclusion 空值就落地）',
    ciVerdict([{ name: 'build-and-audit', status: 'IN_PROGRESS' }]).pending.length === 1
  )
  ok(
    'CI 紅燈：判失敗（不能因 state 是 COMPLETED 就放過）',
    ciVerdict([{ name: 'build-and-audit', status: 'COMPLETED', conclusion: 'FAILURE' }]).failed.length === 1
  )
  ok(
    'Vercel 額度受限：屬計費非程式碼，列可忽略不算紅',
    ciVerdict([
      { name: 'Vercel', status: 'COMPLETED', conclusion: 'FAILURE', description: 'Deployment rate limited' },
    ]).ignorable.length === 1,
    '實錄：state 照樣 FAILURE'
  )
  ok(
    'SKIPPED／NEUTRAL 不判紅',
    ciVerdict([
      { name: 'a', status: 'COMPLETED', conclusion: 'SKIPPED' },
      { name: 'b', status: 'COMPLETED', conclusion: 'NEUTRAL' },
    ]).failed.length === 0
  )
  // Vercel 係 commit status：得返 state，無 status／conclusion。12-01 實錄：舊判讀把
  // 空 conclusion 當「未結」，--and-land 喺 CI 已綠之後空等 20 分鐘不落地。
  const vroll = [
    { name: 'build-and-audit', status: 'COMPLETED', conclusion: 'SUCCESS' },
    { __typename: 'StatusContext', context: 'Vercel', state: 'SUCCESS' },
    { name: 'Vercel Preview Comments', status: 'COMPLETED', conclusion: 'SUCCESS' },
  ]
  ok(
    'commit status（Vercel）只有 state 也讀到，唔會變無限等',
    ciVerdict(vroll).pending.length === 0 && ciVerdict(vroll).failed.length === 0 && ciVerdict(vroll).total === 3,
    vroll
  )
  ok('commit status 仲喺度排：照樣算未結', ciVerdict([{ context: 'Vercel', state: 'PENDING' }]).pending.length === 1)
  ok('commit status EXPECTED：照樣算未結', ciVerdict([{ context: 'Vercel', state: 'EXPECTED' }]).pending.length === 1)
  ok('commit status 失敗：判紅', ciVerdict([{ context: 'Vercel', state: 'FAILURE' }]).failed.length === 1)
  ok('gh 吐全空物件：當無此檢查（唔好當未結）', ciVerdict([{ __typename: 'StatusContext' }]).total === 0)
  ok('--land 預設對 OPEN PR 先輪詢 CI', shouldPollCiBeforeLand('OPEN', false) === true)
  ok('--land 對已 MERGED PR 跳過 CI 輪詢', shouldPollCiBeforeLand('MERGED', false) === false)
  ok('--land 加 --no-wait-ci 時跳過 CI 輪詢', shouldPollCiBeforeLand('OPEN', true) === false)
  ok('預設 --ci-wait 足夠覆蓋完整 build-and-audit（≥35 分鐘）', DEFAULT_CI_WAIT_MIN >= 35)
  // ---- 逐行包含證明（squash 落地後 append-only 檔必撞，樹 oid 相等永遠過唔到）----
  const lines = new Set(['新增甲：事件卡', '新增乙：出處', '}'])
  const has = (t) => lines.has(t)
  const d1 = ['--- a/f.ts', '+++ b/f.ts', '+  新增甲：事件卡', '+  新增乙：出處'].join('\n')
  const r1 = containmentFromDiff(d1, has)
  ok('逐行核對：新增行全喺 main → 證明成立', r1.contained && r1.added === 2, r1)
  const r2 = containmentFromDiff('+++ b/f.ts\n+  新增丙：main 冇', has)
  ok('逐行核對：有一行 main 搵唔到 → 唔準重建', !r2.contained && r2.missing.length === 1, r2)
  const r3 = containmentFromDiff('+++ b/f.ts\n-\n-}\n-  },', has)
  ok('逐行核對：純符號行唔做刪除證明（否則永遠證唔到）', r3.contained && r3.removed === 0, r3)
  const r4 = containmentFromDiff('+++ b/f.ts\n-  新增甲：事件卡', has)
  ok('逐行核對：講好刪走但 main 仲有 → 唔準重建（保守）', !r4.contained && /應已刪走/.test(r4.missing[0]), r4)
  const mk = (ageMin, hbAgeMin) => ({ key: 'enrich', at: Date.now() / 1000 - ageMin * 60, age: ageMin, hbAge: hbAgeMin })
  ok('鎖活性：未滿預算 → 仍在跑', lockAlive(mk(30, 30)))
  ok('鎖活性：超預算但心跳新 → 仍在跑', lockAlive(mk(70, 10)))
  ok('鎖活性：超預算且心跳舊 → 已死', !lockAlive(mk(70, 40)))
  ok('鎖活性：滿硬上限 → 一律已死', !lockAlive(mk(95, 0)))
  ok('鎖活性：無鎖 → false', lockAlive(null) === false)
  // 跨工具相容：本腳本寫的鎖檔必須能被 agent-run.sh 讀懂（它讀不懂就會當作無鎖，互斥失效）
  const tmp = join(tmpdir(), `hf-lock-selftest-${process.pid}.lock`)
  const savedLockEnv = process.env.HF_AGENT_LOCK
  const savedHbEnv = process.env.HF_AGENT_HB_MIN
  process.env.HF_AGENT_LOCK = tmp
  try {
    const at = Math.floor(Date.now() / 1000 - 70 * 60)
    writeLock(at, at + 65 * 60)
    const mine = readLock()
    ok('鎖格式：寫出三行且可讀回（key／年齡／心跳）', !!mine && mine.key === LOCK_KEY && Math.abs(mine.age - 70) < 1 && Math.abs(mine.hbAge - 5) < 1, mine)
    ok('鎖格式：心跳新於門檻 → 判為仍在跑（agent 會收到 BUSY）', lockAlive(mine))
    process.env.HF_AGENT_HB_MIN = '2'
    ok('鎖格式：心跳過舊 → 判為已死（agent 可接手）', lockAlive(readLock()) === false)
    const shPath = join(dirname(fileURLToPath(import.meta.url)), 'agent-run.sh')
    if (existsSync(shPath)) {
      const r = spawnSync('sh', [shPath, 'left', 'ui'], { encoding: 'utf8', env: { ...process.env, HF_AGENT_LOCK: tmp } })
      const out = `${r.stdout || ''}${r.stderr || ''}`
      ok('跨工具：agent-run.sh 讀到我方鎖並回 NOT_OWNER（不會誤當自己人）', /NOT_OWNER/.test(out) && r.status === 5, { status: r.status, out: out.trim().slice(0, 80) })
      // catch-up.log 直接字串插值：lockHolder() 回物件就會印「[object Object] 正在持鎖」
      const freshNow = Math.floor(Date.now() / 1000)
      writeLock(freshNow - 4 * 60, freshNow) // 上面嗰把鎖已被判死，用一把新嘅先測到「正在持鎖」
      const holder = String(lockHolder())
      ok('鎖持有者：印成人讀得明嘅字串（邊支＋幾耐＋幾時放鎖）', /harvest（已跑 4 分／預算 45 分，最遲 41 分後放鎖）/.test(holder), holder)
    } else {
      console.log('  – 跳過跨工具項：找不到 scripts/agent-run.sh')
    }
  } finally {
    process.env.HF_AGENT_LOCK = savedLockEnv
    if (savedHbEnv === undefined) delete process.env.HF_AGENT_HB_MIN
    else process.env.HF_AGENT_HB_MIN = savedHbEnv
    rmSync(tmp, { force: true })
  }
  // ---- 補跑（11-30 夜八輪 ECONNREFUSED 嘅教訓：模型返嚟之後要補得返）----
  const HOUR = 36e5
  const base = at('2026-11-30T09:00:00+08:00')
  const every10 = cronParse('10 * * * *')
  ok('補跑：最近時段取上一個觸發分鐘', lastSlot(every10, base) === base - 50 * 60000, lastSlot(every10, base) - base)
  ok('補跑：cron 讀唔到就回 0（唔好猜時段）', lastSlot(null, base) === 0)
  ok('補跑：本機牆鐘字串可還原（時區無關）', new Date(localIso(new Date(base))).getTime() === base, localIso(new Date(base)))
  ok(
    '補跑：epoch ms／epoch 秒／ISO 三種時間都讀到',
    toMs(1796053260000) === 1796053260000 && toMs(1796053260) === 1796053260000 && toMs('2026-11-30T09:00:00+08:00') === base
  )
  ok('補跑：讀唔到嘅時間當 0（唔會變成 1970 觸發）', toMs(undefined) === 0 && toMs('') === 0 && toMs('無此欄位') === 0)
  // ---- 補跑：判準係「嗰個時段有冇成果」，唔好再信觸發欄位 ----
  const mkIt = (o = {}) =>
    Object.assign(
      {
        key: 'x',
        sessionID: 'ses_x',
        slot: base - 3 * HOUR,
        lastOut: base - 9 * HOUR,
        slotKey: 'x@2026-11-30 12:00',
        headroomMin: 55,
        alreadyDone: false,
        lastCatch: 0,
        catches24h: 0,
        historyKnown: true,
        status: 'active',
      },
      o
    )
  const OPT = { cooldownMin: 180, max: 1, leadMin: 25, perDayMax: 2 }
  const dry = mkIt()
  ok('補跑：嗰個時段無成果 → 列為候補', planCatch([dry], base, OPT).length === 1 && /無成果/.test(dry.reason), dry.skip)
  const lied = mkIt({ firedAt: base - 3 * HOUR, outcome: 'fired' })
  ok(
    '補跑：觸發欄位報 fired 都照補（模型缺席時佢會講大話）',
    planCatch([lied], base, OPT).length === 1,
    lied.skip
  )
  const hasWork = mkIt({ outputAfterSlot: true })
  ok('補跑：時段之後已有成果 → 唔補', planCatch([hasWork], base, OPT).length === 0 && /已有成果/.test(hasWork.skip), hasWork.skip)
  const soon = mkIt({ headroomMin: 15 })
  ok('補跑：下一條排程 15 分鐘後開工 → 唔補（唔好食咗佢）', planCatch([soon], base, OPT).length === 0 && /分鐘後就開工/.test(soon.skip), soon.skip)
  const reposted = mkIt({ historyKnown: false, historyReason: '排程先重貼（首次見到呢條自動化），歷史未知' })
  ok('補跑：排程啱啱重貼 → 唔補（無從證明佢嗰時存在）', planCatch([reposted], base, OPT).length === 0 && /歷史未知/.test(reposted.skip), reposted.skip)
  const twice = mkIt({ alreadyDone: true })
  ok('補跑：同一時段補過一次就夠', planCatch([twice], base, OPT).length === 0 && /已補過/.test(twice.skip), twice.skip)
  const cooling = mkIt({ lastCatch: base - 60 * 60000 })
  ok('補跑：冷卻未過 → 唔補（佇列空時唔會每輪空轉）', planCatch([cooling], base, OPT).length === 0 && /冷卻/.test(cooling.skip), cooling.skip)
  const greedy = mkIt({ catches24h: 2 })
  ok('補跑：24 小時補兩次封頂（唔准長期霸位）', planCatch([greedy], base, OPT).length === 0 && /24 小時內/.test(greedy.skip), greedy.skip)
  const paused = mkIt({ status: 'paused' })
  ok('補跑：正式排程被人 pause → 唔補（交看門狗處理）', planCatch([paused], base, OPT).length === 0 && /paused/.test(paused.skip), paused.skip)
  const noid = mkIt({ sessionID: '' })
  ok('補跑：登記表無 sessionID → 唔補', planCatch([noid], base, OPT).length === 0 && /sessionID/.test(noid.skip), noid.skip)
  const older = mkIt({ key: 'enrich', slot: base - 9 * HOUR })
  const newer = mkIt({ key: 'ui', slot: base - 3 * HOUR })
  const picked = planCatch([newer, older], base, OPT)
  ok('補跑：一次一支，由最舊嘅時段補起', picked.length === 1 && picked[0].key === 'enrich', picked.map((i) => i.key))
  // ---- 存在證明：重貼排程唔准再被當成「被食咗」 ----
  const ledger = {}
  const h1 = automationHistory(ledger, 'aut_new', 0, base)
  ok('存在證明：首次見到嘅 id → 歷史未知', h1.known === false && /歷史未知/.test(h1.reason), h1)
  const h2 = automationHistory(ledger, 'aut_new', 0, base + HOUR)
  ok('存在證明：下一輪已觀察過 → 可信', h2.known === true, h2)
  const h3 = automationHistory(ledger, 'aut_new', 5, base + 2 * HOUR)
  ok('存在證明：runCount 有升 → 照樣可信', automationHistory(ledger, 'aut_new', 6, base + 3 * HOUR).known === true && h3.known === true)
  const h4 = automationHistory(ledger, 'aut_new', 1, base + 4 * HOUR)
  ok('存在證明：runCount 倒退（被人重貼）→ 又變歷史未知', h4.known === false && /重貼/.test(h4.reason), h4)
  ok('存在證明：無 id → 一樣未知', automationHistory({}, '', 0, base).known === false)
  // ---- 時段與網格 ----
  const hourly = cronParse('10 * * * *')
  const at15 = at('2026-11-30T15:15:00+08:00')
  ok(
    '時段：喺 :15 搵嘅係上一個已過去 25 分鐘嘅檔（唔係啱啱開工嗰個）',
    lastAgedSlot(hourly, at15, 25) === at('2026-11-30T14:10:00+08:00'),
    new Date(lastAgedSlot(hourly, at15, 25)).toISOString()
  )
  ok(
    '時段：太近嘅一律唔算（可能仲喺度跑）',
    lastAgedSlot(hourly, at('2026-11-30T14:20:00+08:00'), 25) === at('2026-11-30T13:10:00+08:00')
  )
  ok('時段：cron 讀唔到就回 0（唔好猜）', lastAgedSlot(null, at15, 25) === 0)
  ok(
    '網格：喺 :15 距下一條整點排程 55 分鐘（夠補跑 20 分鐘）',
    Math.round((nextSlotMs({ a: hourly, b: cronParse('10 1,5,9 * * *') }, at15) - at15) / 60000) === 55
  )
  ok('網格：讀唔到任何 cron 時回 Infinity（寧可不補）', nextSlotMs({}, at15) === Infinity)
  ok('網格：登記表俾嘅係字串／垃圾都唔會爆（當冇排程）', nextSlotMs({ a: '10 * * * *', b: null }, at15) === Infinity)
  ok('網格：喺 :55 得返 15 分鐘 → 補跑一定要避開呢個位置', Math.round((nextSlotMs({ a: hourly }, at('2026-11-30T14:55:00+08:00')) - at('2026-11-30T14:55:00+08:00')) / 60000) === 15)
  // ---- 每日收割時段迴避 ----
  ok('迴避：06:20 HKT 屬收割時段', skipHour(new Date(at('2026-11-30T06:20:00+08:00')), '6') === true)
  ok('迴避：07:20 唔係', skipHour(new Date(at('2026-11-30T07:20:00+08:00')), '6') === false)
  ok('迴避：清空 spec 即關閉', skipHour(new Date(at('2026-11-30T06:20:00+08:00')), '') === false)
  // ---- 補跑輪嘅預算要寫入鎖檔第四行 ----
  const real = '第一步：sh scripts/agent-run.sh start ui\n做完一樣嘢就跑 sh scripts/agent-run.sh left ui'
  const patched = catchupPrompt(real, 'ui', 20)
  ok('補跑 prompt：start ui 變 start ui 20', /agent-run\.sh start ui 20/.test(patched), patched.split('\n')[1])
  ok('補跑 prompt：冪等（再過一次原樣返回，唔會疊疊加加）', catchupPrompt(patched, 'ui', 20) === patched)
  ok(
    '補跑 prompt：原 prompt 得一個 start，改完都係一個',
    (patched.split('\n').slice(1).join('\n').match(/start ui(?!\s*\d)/g) || []).length === 0,
    patched.split('\n').slice(1).join('\n')
  )
  ok('補跑 prompt：唔郁 left／其他支嘅 start', /left ui$/.test(patched.split('\n')[1]) === false && /left ui/.test(patched))
  ok('補跑 prompt：頭一行寫明預算與放鎖', /補跑輪/.test(patched) && /20 分鐘/.test(patched) && /end/.test(patched))
  // ---- 狀態檔遷移（舊版扁平鍵） ----
  const migrated = migrateCatchState({ 'ui@202611302210': { at: 1 }, _ui: { at: 2, reason: 'x' }, other: { at: 3 } })
  ok(
    '狀態檔：舊鍵搬入新結構（唔使人手清檔）',
    !!migrated.slots['ui@202611302210'] && migrated.tracks.ui.at === 2 && migrated.other.at === 3,
    JSON.stringify(migrated)
  )
  ok('狀態檔：24 小時計數只算最近一日', catchCount({ tracks: { ui: { history: [base - 3600e3, base - 30 * 864e5] } } }, 'ui', base) === 1)
  // ---- 同步寫入：pipe 滿（EAGAIN）唔准令報告崩潰 ----
  const nine = Buffer.from('一二三四五六七八九十')
  const offs = []
  const fake = (steps) => (buf, off) => {
    const step = steps.length ? steps.shift() : 'again'
    offs.push(off)
    if (step === 'again') {
      const e = new Error('resource temporarily unavailable')
      e.code = 'EAGAIN'
      throw e
    }
    if (step === 'boom') {
      const e = new Error('broken pipe')
      e.code = 'EPIPE'
      throw e
    }
    return step
  }
  let r = syncWrite(fake(['again', 'again', nine.length]), nine, 1000)
  ok('同步寫：EAGAIN 重試到寫完（唔會擲出去弄死報告）', r.ok && r.off === nine.length && r.waited >= 100 && offs.join(',') === '0,0,0', {
    r,
    offs,
  })
  offs.length = 0
  r = syncWrite(fake([3, 5, nine.length - 8]), nine, 1000)
  ok('同步寫：部分寫入逐 byte 續位（唔會重寫或切爛中文）', r.ok && offs.join(',') === '0,3,8', offs)
  offs.length = 0
  r = syncWrite(fake(['boom', 99]), nine, 1000)
  ok('同步寫：EPIPE 即刻認輸（唔好空等十秒）', !r.ok && r.err === 'EPIPE' && r.waited === 0, r)
  offs.length = 0
  r = syncWrite(fake([]), nine, 100)
  ok('同步寫：讀者一直唔讀 → 逾時放棄嗰行，唔好無限迴圈', !r.ok && r.err === 'EAGAIN' && r.waited >= 100, r)
  // 12-07 enrich2 分支名：登記表 branch 欄必須生效；agent/<key> 樣板淨係准喺 branchOf fallback 出現一次。
  ok('branchOf：enrich2 行登記表 branch 欄（agent/enrich-imperial）', branchOf('enrich2') === 'agent/enrich-imperial', branchOf('enrich2'))
  ok('branchOf：冇 branch 欄嘅軌退回 agent/<key>', branchOf('accuracy') === 'agent/accuracy', branchOf('accuracy'))
  const srcSelf = readFileSync(fileURLToPath(import.meta.url), 'utf8')
  const tplCount = (srcSelf.match(/agent\/\$\{/g) || []).length
  ok('源碼掃描：agent/<key> 樣板出現恰好一次（branchOf fallback）', tplCount === 1, { tplCount })
  ok('DEFAULT_CRONS 有 enrich2 且可解析', Boolean(DEFAULT_CRONS.enrich2) && cronParse(DEFAULT_CRONS.enrich2) !== null, DEFAULT_CRONS.enrich2)
  // 12-16 計畫檔勾選自動解衝突自檢
  {
    const headPlan = '# 計畫\n☐ item-a｜驗收=ok\n☐ item-b｜驗收=ok\n☐ item-wave7｜驗收=ok\n'
    const pureDiff = '@@ -2,1 +2,1 @@\n-☐ item-a｜驗收=ok\n+☑ item-a｜驗收=ok\n'
    const r1 = mergePlanCheckboxes(headPlan, pureDiff)
    ok('計畫勾選合併：純 ☐→☑ 套回新版主線保留新增 Wave', r1.ok && r1.applied === 1 && r1.text.includes('☑ item-a｜驗收=ok') && r1.text.includes('☐ item-wave7｜驗收=ok'), r1)
    const r2 = mergePlanCheckboxes(r1.text, pureDiff)
    ok('計畫勾選合併：主線已勾 ☑ 視為冪等成功', r2.ok && r2.applied === 1, r2)
    const missingDiff = '@@ -2,1 +2,1 @@\n-☐ item-gone｜驗收=ok\n+☑ item-gone｜驗收=ok\n'
    const r3 = mergePlanCheckboxes(headPlan, missingDiff)
    ok('計畫勾選合併：主線找不到對應待辦時保守拒絕', !r3.ok, r3)
    const proseDiff = '@@ -1,2 +1,2 @@\n-# 計畫\n+# 計畫改標題\n-☐ item-a｜驗收=ok\n+☑ item-a｜驗收=ok\n'
    const r4 = mergePlanCheckboxes(headPlan, proseDiff)
    ok('計畫勾選合併：含非勾選文字改動時保守拒絕', !r4.ok, r4)
  }
  // 12-16 CI 等候期間放鎖＋暫標本次收割軌道自檢
  {
    const tmpPending = join(tmpdir(), `harvest-pending-selftest-${process.pid}.json`)
    const wrote = writeHarvestPending('999', ['march', 'march'], tmpPending, 1_700_000_000_000)
    const parsed = wrote ? JSON.parse(readFileSync(tmpPending, 'utf8')) : null
    ok('harvest-pending：寫入去重軌道與時間戳', wrote && parsed?.pr === '999' && parsed?.keys?.length === 1 && parsed.keys[0] === 'march', parsed)
    clearHarvestPending(tmpPending)
    ok('harvest-pending：清理後檔案移除', !existsSync(tmpPending))
  }
  console.log(bad ? `✗ selftest 失敗 ${bad} 項` : 'selftest 全過')
  return bad === 0
}

const PLAN_FILE_RE = /^docs\/plans\/\d{4}-\d{2}-\d{2}\/[^/]+\.md$/

/**
 * 純計畫檔勾選合併：當主線同日重產 `docs/plans/YYYY-MM-DD/*.md`（如合入新 Wave）
 * 而 agent 分支僅把既有待辦行由 `☐` 改勾成 `☑` 時，git 3-way merge 會撞衝突。
 * 本函式保守檢驗分支 diff 是否「100% 僅為純 `☐ → ☑` 勾選」；若是，且每條勾選行
 * 皆能在主線新版找到對應 `☐`（或已為 `☑`），即無損套回主線新版；只要有任何
 * 非純勾選改動或找不到對應行，即回 `{ ok: false }` 退回原衝突處理，絕不靜默丟失改動。
 */
function mergePlanCheckboxes(headText, branchDiffText) {
  const removedBodies = []
  const addedBodies = []
  for (const line of String(branchDiffText || '').split('\n')) {
    if (!line || line.startsWith('diff ') || line.startsWith('index ') || line.startsWith('--- ') || line.startsWith('+++ ') || line.startsWith('@@') || line.startsWith('\\')) {
      continue
    }
    if (line.startsWith('-')) {
      const rest = line.slice(1)
      if (!rest.startsWith('☐ ')) return { ok: false, reason: `非純勾選刪行：${rest.slice(0, 60)}` }
      removedBodies.push(rest.slice(2))
    } else if (line.startsWith('+')) {
      const rest = line.slice(1)
      if (!rest.startsWith('☑ ')) return { ok: false, reason: `非純勾選增行：${rest.slice(0, 60)}` }
      addedBodies.push(rest.slice(2))
    }
  }
  if (!addedBodies.length) return { ok: false, reason: '分支計畫檔無新增 ☑ 行' }
  const remSorted = [...removedBodies].sort()
  const addSorted = [...addedBodies].sort()
  if (remSorted.length !== addSorted.length || remSorted.some((v, i) => v !== addSorted[i])) {
    return { ok: false, reason: '刪增待辦內容非一對一 ☐→☑ 配對' }
  }
  let merged = String(headText || '')
  let applied = 0
  for (const body of addedBodies) {
    const todoLine = `☐ ${body}`
    const doneLine = `☑ ${body}`
    if (merged.includes(todoLine)) {
      merged = merged.replace(todoLine, doneLine)
      applied++
    } else if (merged.includes(doneLine)) {
      applied++
    } else {
      return { ok: false, reason: `主線計畫檔找不到對應待辦：${body.slice(0, 60)}` }
    }
  }
  return { ok: true, text: merged, applied }
}

/** 純物件庫解開「僅限 docs/plans/YYYY-MM-DD/*.md」的勾選衝突，完全不碰工作區。 */
function resolvePlanOnlyConflicts(headRef, branchRef, baseTree, conflicts) {
  if (!conflicts.length || !conflicts.every((f) => PLAN_FILE_RE.test(f))) {
    return { ok: false, reason: '含非計畫檔衝突' }
  }
  const mb = sh(['merge-base', headRef, branchRef])
  const resolvedBlobs = []
  let totalApplied = 0
  for (const rel of conflicts) {
    let headText
    try {
      headText = sh(['show', `${headRef}:${rel}`])
    } catch {
      return { ok: false, reason: `主線無此計畫檔：${rel}` }
    }
    const diffText = sh(['diff', '-U0', `${mb}..${branchRef}`, '--', rel])
    const m = mergePlanCheckboxes(headText, diffText)
    if (!m.ok) return { ok: false, reason: `${rel}：${m.reason}` }
    const blob = execFileSync('git', ['hash-object', '-w', '--stdin'], {
      cwd: MAIN,
      input: m.text.endsWith('\n') ? m.text : `${m.text}\n`,
      encoding: 'utf8',
    }).trim()
    resolvedBlobs.push({ rel, blob })
    totalApplied += m.applied
  }
  const tmpIndex = join(tmpdir(), `harvest-plan-idx-${process.pid}-${Date.now()}`)
  const env = { ...process.env, GIT_INDEX_FILE: tmpIndex }
  try {
    execFileSync('git', ['read-tree', baseTree], { cwd: MAIN, env, stdio: 'pipe' })
    for (const { rel, blob } of resolvedBlobs) {
      execFileSync('git', ['update-index', '--cacheinfo', `100644,${blob},${rel}`], { cwd: MAIN, env, stdio: 'pipe' })
    }
    const cleanTree = execFileSync('git', ['write-tree'], { cwd: MAIN, env, encoding: 'utf8' }).trim()
    return { ok: true, tree: cleanTree, applied: totalApplied }
  } catch (e) {
    return { ok: false, reason: `物件庫寫樹失敗：${String(e.message || e).slice(0, 120)}` }
  } finally {
    rmSync(tmpIndex, { force: true })
  }
}

if (SELFTEST) process.exit(selftest() ? 0 : 1)

const IDENT = [
  '-c',
  `user.name=${sh(['log', '-1', '--format=%an'])}`,
  '-c',
  `user.email=${sh(['log', '-1', '--format=%ae'])}`,
]

let registry = {}
try {
  registry = JSON.parse(readFileSync(REGISTRY, 'utf8')).agents || {}
} catch {
  console.log(`⚠ 讀不到 ${REGISTRY}，改用內建名單`)
}
const keys = (ONLY && ONLY.length ? ONLY : Object.keys(registry).length ? Object.keys(registry) : ['accuracy', 'enrich', 'map', 'march']).sort()
const wtOf = (k) => (registry[k] || {}).worktree || join(dirname(MAIN), `historyfirst-wt-${k}`)

function mergeTree(a, b) {
  const r = spawnSync('git', ['-C', MAIN, 'merge-tree', '--write-tree', '--name-only', a, b], {
    encoding: 'utf8',
    maxBuffer: 256 * 1024 * 1024,
  })
  if (r.status >= 2) return { fatal: (r.stderr || r.stdout || '').trim() }
  // 實際格式（以 `git merge-tree --write-tree --name-only` 對照實測為準，衝突組與無衝突組各測一次）：
  //   <樹 oid>                       ← 永遠是第一行
  //   <衝突檔案>…                    ← 僅在有衝突時出現第二節
  //   （空行）
  //   Auto-merging …／CONFLICT …     ← 資訊行，不算檔案
  // 無衝突時僅輸出一行 oid，第二節與資訊節皆不出現。空行位於衝突檔案之後，
  // 故不可依賴「搜尋空行」去切割樹 oid。
  const lines = (r.stdout || '').split('\n')
  const tree = (lines[0] || '').trim()
  if (!/^[0-9a-f]{40}$/.test(tree)) {
    return { fatal: `merge-tree 輸出格式無法辨識（首行不是 40 位 sha）：${JSON.stringify(lines.slice(0, 4))}` }
  }
  const blank = lines.findIndex((l, i) => i > 0 && l.trim() === '')
  const body = blank === -1 ? lines.slice(1) : lines.slice(1, blank)
  return {
    tree,
    conflicts: body
      .map((l) => l.trim())
      .filter((l) => l && !/^(Auto-merging|CONFLICT|Recursive)/.test(l)),
  }
}

/* ---------------- 1. 盤點 ---------------- */

sh(['fetch', 'origin', '--prune'])
const mainSha = sh(['rev-parse', 'origin/main'])
console.log(`主線 origin/main = ${mainSha.slice(0, 8)}｜倉庫 ${MAIN}`)
console.log(`收割工作區 ${HARVEST}\n`)

const rows = []
for (const k of keys) {
  const branch = branchOf(k)
  const b = { key: k, branch }
  const localRef = `refs/heads/${branch}`
  const remoteRef = `refs/remotes/origin/${branch}`
  try {
    b.sha = sh(['rev-parse', '--verify', localRef])
    b.ref = localRef
  } catch {
    try {
      b.sha = sh(['rev-parse', '--verify', remoteRef])
      b.ref = remoteRef
    } catch {
      b.note = '本機與遠端皆無此分支'
      rows.push(b)
      continue
    }
  }
  b.ahead = Number(sh(['rev-list', '--count', `origin/main..${b.ref}`]))
  b.files = sh(['diff', '--name-only', `origin/main...${b.sha}`]).split('\n').filter(Boolean).length
  b.tipCommit = Number(shOrEmpty(['log', '-1', '--format=%ct', b.ref])) * 1000 || 0
  if (existsSync(wtOf(k))) {
    const dirty = sh(['status', '--porcelain'], wtOf(k)).split('\n').filter(Boolean).length
    const wtHead = sh(['rev-parse', 'HEAD'], wtOf(k))
    const diverged = wtHead !== b.sha ? Number(sh(['rev-list', '--count', `${b.ref}..HEAD`], wtOf(k))) : 0
    b.local = `本地 ${wtHead.slice(0, 8)}｜未提交 ${dirty} 檔${diverged ? `｜分叉 ${diverged} 條` : ''}`
    if (dirty || diverged) b.note = '⚠ 工作區有未提交或分叉改動（收割程式不會碰它）'
  } else {
    b.local = '工作區不存在'
    b.note = '⚠ 工作區不存在（要 git worktree repair）'
  }
  rows.push(b)
}
console.log('軌道       領先  改檔  分支 sha   工作區')
for (const r of rows) {
  console.log(`${r.key.padEnd(9)} ${String(r.ahead ?? '—').padStart(4)}  ${String(r.files ?? '—').padStart(4)}  ${(r.sha || '—').slice(0, 8).padEnd(9)}  ${r.local || ''} ${r.note || ''}`)
}

if (CATCH_UP) process.exit(await catchUp(rows, keys, mainSha))

const sent = await checkOutput(rows, keys, mainSha)
if (CHECK_ONLY) process.exit(sent.silent.length ? 3 : 0)

/* ---------------- 2. 重建 agent/* 到 main ---------------- */

/**
 * 把遠端 agent/<k> 指回 main，讓下一輪 cron 的 rebase 成為空操作。
 *
 * 判準只有一條：merge-tree(main, agent/<k>) 得到的樹與 main 的樹完全相同
 * → 這支分支的內容已全部在 main 裡，移動分支不會流失任何成果。
 * 反過來說，只要它又推了新內容（合併後再跑了一輪），兩個 tree oid 必然不同，立刻跳過。
 *
 * 為什麼不能用祖先關係判斷：PR 是 rebase 式合併，GitHub 會重寫 sha，
 * 原本分支上的 commit 永遠不是 main 的祖先，`merge-base --is-ancestor` 恆為 false
 * （11-29 第一次真收割就在這裡被 non-fast-forward 擋下）。因此這裡用 force-with-lease，
 * 並且只在能證明「內容已進 main」時才 force。
 */
/**
 * 由一段 diff 算出「新增行是否全部喺 main 搵到、被刪走嘅有意義行是否已唔喺 main」。
 * 拆成純函式係為咗 selftest 可以唔靠真倉驗證。
 * @param {string} diffText  git diff 輸出
 * @param {(line: string) => boolean} mainHas  main 嗰個檔有冇呢一行（trim 後）
 */
function containmentFromDiff(diffText, mainHas) {
  let added = 0
  let removed = 0
  const missing = []
  for (const line of String(diffText || '').split('\n')) {
    if (line.startsWith('+++')) continue
    if (line.startsWith('---')) continue
    if (line.startsWith('+')) {
      const t = line.slice(1).trim()
      if (!t) continue
      added += 1
      if (!mainHas(t)) missing.push(t.slice(0, 70))
      continue
    }
    if (line.startsWith('-')) {
      const t = line.slice(1).trim()
      // 純符號行（`}`、`},`）喺任何檔都一定搵到第二個，用佢哋證明「已刪走」會永遠失敗，
      // 所以得對有意義嘅行做刪除核對（寧可保守：證唔到就交人工）。
      // ⚠ 唔好用「長度 < 12」嚟判有意義：中文句子動輒只有六七個字，會一齊俾人當符號行跳過。
      if (t.length < 3 || /^[\p{P}\p{S}\s]+$/u.test(t)) continue
      removed += 1
      if (mainHas(t)) missing.push(`（應已刪走但 main 仍有）${t.slice(0, 60)}`)
    }
  }
  return { contained: missing.length === 0, added, removed, missing }
}

/**
 * 第二條證路（12-01 實錄）：squash 式落地之後，`agent/*` 對 main 做 merge-tree 一定喺
 * append-only 檔（source-audit／quote-audit-ledger／citations／timeline.json）撞衝突或樹不等，
 * 「樹 oid 相等」呢道門就永遠過唔到，哪怕內容早就全部喺 main（當日 enrich 就咗住喺舊基線，
 * 下一輪 cron 要喺舊基線 rebase 先發現唔對）。故改用逐行包含來證明。
 */
function contentInMain(ref, { base = 'origin/main', cwd = MAIN } = {}) {
  const mb = sh(['merge-base', base, ref], cwd)
  const files = sh(['diff', '--name-only', mb, ref], cwd).split('\n').filter(Boolean)
  let added = 0
  let removed = 0
  const missing = []
  for (const f of files) {
    let mainHas
    try {
      const lines = new Set(sh(['show', `${base}:${f}`], cwd).split('\n').map((l) => l.trim()))
      mainHas = (t) => lines.has(t)
    } catch {
      mainHas = () => false // main 無呢個檔＝該支新增嘅嘢未入 main
    }
    const r = containmentFromDiff(sh(['diff', mb, ref, '--', f], cwd), mainHas)
    added += r.added
    removed += r.removed
    for (const m of r.missing.slice(0, 3)) missing.push(`${f}: ${m}`)
  }
  return { contained: missing.length === 0, files: files.length, added, removed, missing }
}

function rebuildOne(k, mainTree) {
  const branch = branchOf(k)
  const wt = wtOf(k)
  let ref = `refs/heads/${branch}`
  let tip
  let localProof = ''
  try {
    tip = sh(['rev-parse', '--verify', ref])
  } catch {
    ref = `refs/remotes/origin/${branch}`
    try {
      tip = sh(['rev-parse', '--verify', ref])
    } catch {
      return { k, ok: false, why: '本機與遠端皆無此分支（要 git worktree repair 或由 main 重建）' }
    }
  }
  if (existsSync(wt)) {
    const dirty = sh(['status', '--porcelain'], wt).split('\n').filter(Boolean).length
    if (dirty) return { k, ok: false, why: `工作區有未提交 ${dirty} 檔，不碰` }
    const wtHead = sh(['rev-parse', 'HEAD'], wt)
    if (wtHead !== tip) {
      const c = contentInMain('HEAD', { cwd: wt })
      if (!c.contained) {
        return {
          k,
          ok: false,
          why: `工作區 HEAD 與 ${branch} 不一致，逐行核對仲有 ${c.missing.length} 處未入 main（例：${c.missing[0]}），不碰`,
        }
      }
      localProof = '工作區改動已逐行核對全數喺 main'
    }
  }
  const t = mergeTree('origin/main', ref)
  if (t.fatal) return { k, ok: false, why: `merge-tree 失敗：${t.fatal.slice(0, 120)}` }
  let proof = ''
  if (t.tree === mainTree && !t.conflicts.length) {
    proof = '樹 oid 相同'
  } else {
    // 樹唔等／有衝突：squash 式落地之後 append-only 檔必撞，改用逐行包含證明「已全部入 main」
    const c = contentInMain(ref)
    if (!c.contained) {
      const why = t.conflicts.length ? `與 main 仍有衝突（${t.conflicts[0]}）` : `合併後又產生新內容（${tip.slice(0, 8)}）`
      return {
        k,
        ok: false,
        why: `${why}，逐行核對仲有 ${c.missing.length} 處未入 main（例：${c.missing[0]}），留待下一輪`,
      }
    }
    proof = `逐行核對 ${c.files} 個檔（新增 ${c.added}／刪改 ${c.removed}）全數已在 main`
  }
  // 只更新本機分支與工作區（不再 push 到遠端 agent/*，免得每輪／每次重置都觸發 Vercel 預覽建置）。
  let local = ''
  if (existsSync(wt)) {
    const was = sh(['rev-parse', '--short', 'HEAD'], wt)
    sh(['reset', '-q', '--hard', 'origin/main'], wt)
    local = `本機已同步（原 ${was}）`
  } else {
    sh(['update-ref', `refs/heads/${branch}`, 'origin/main'])
    local = '本機分支已指回 main'
  }
  return {
    k,
    ok: true,
    why: `${branchOf(k)} → ${sh(['rev-parse', '--short', 'origin/main'])}｜${proof}${localProof ? '｜' + localProof : ''}${local ? '｜' + local : ''}`,
  }
}

function rebuildAll(list) {
  sh(['fetch', 'origin', '--prune'])
  const mainTree = sh(['rev-parse', 'origin/main^{tree}'])
  // 只認「鎖主就是這支軌道」；我方自己以 harvest 為 key 持鎖時必然不相等，
  // 表示此刻確實沒有人正在跑（其他軌道已被 BUSY 擋在門外），可以重建。
  const holder = lockHolder()
  const done = []
  const skipped = []
  for (const k of list) {
    if (holder && holder.key === k) {
      skipped.push({ k, why: `持有鎖（開工 ${holder.age} 分鐘），本輪不動，等它收工` })
      continue
    }
    const r = rebuildOne(k, mainTree)
    ;(r.ok ? done : skipped).push(r)
  }
  // 絕不觸碰正在持鎖跑本機模型的工作區（連 git worktree repair 都略過）
  const wts = list.filter((k) => !holder || holder.key !== k).map(wtOf).filter(existsSync)
  if (wts.length) console.log(sh(['worktree', 'repair', ...wts]) || '工作區指針正常')
  for (const r of done) console.log(`  ✓ ${r.why}`)
  for (const r of skipped) console.log(`  ⚠ ${branchOf(r.k)}：${r.why}`)
  if (skipped.length) {
    console.log('提示：跳過的分支仍停在舊基線，下一輪 cron 會由舊基線 rebase；確認其成果已入 main 後補跑：')
    console.log(`  node scripts/harvest-agents.mjs --rebuild=${skipped.map((r) => r.k).join(',')}`)
  }
  return { done, skipped }
}

/** 從 PR 內文抓「收割分支：」清單 */
function keysOfBody(body) {
  const line = (body.match(/收割分支：(.+)/) || [])[1]
  if (!line) return []
  return line
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
}

/* ---------------- 2b. --land / --rebuild ---------------- */

/**
 * 判 PR 的 CI 能否落地。**要看 `conclusion` 而不是 `state`**：Vercel 的
 * 「Deployment rate limited」是額度問題（11-29 記過），state 照樣是 FAILURE，
 * 當程式碼紅燈處理會讓收割無故卡死，故只有這種情況放寬為「可忽略」並印提示。
 * @returns {{ pending: string[], failed: string[], ignorable: string[], total: number }}
 */
/**
 * 判讀 statusCheckRollup。三種欄位拼法都要認（12-01 實錄：只認 conclusion 會令
 * --and-land 空等 20 分鐘不落地）：
 *   check run（GitHub Actions）＝ status: COMPLETED ＋ conclusion
 *   commit status（Vercel）     ＝ 只有 state，無 status／conclusion
 *   gh 偶時吐一個全空物件      ＝ 當無此檢查（唔好當「未結」）
 */
function ciVerdict(rollup) {
  const pending = []
  const failed = []
  const ignorable = []
  const OK = ['SUCCESS', 'SKIPPED', 'NEUTRAL']
  let total = 0
  for (const c of rollup || []) {
    const status = (c.status || '').toUpperCase()
    const concl = (c.conclusion || '').toUpperCase()
    const state = (c.state || '').toUpperCase()
    const name = c.name || c.context || '未命名檢查'
    if (!status && !concl && !state) continue
    total += 1
    if ((status && status !== 'COMPLETED') || state === 'PENDING' || state === 'EXPECTED') {
      pending.push(name)
      continue
    }
    if (OK.includes(concl) || OK.includes(state)) continue
    if (/vercel/i.test(name) && /rate.?limit/i.test(c.description || '')) {
      ignorable.push(name)
      continue
    }
    failed.push(name)
  }
  return { pending, failed, ignorable, total }
}

/** 同步等 N 秒（本腳本全程同步，不能用 setTimeout）。 */
function sleepSec(sec) {
  spawnSync('sleep', [String(sec)])
}

/**
 * 等 CI 轉綠，期間每 20 秒刷新鎖心跳。紅燈或逾時不 die()：PR 已經在那裡，
 * 人工看完仍可自行 `--land`，這裡只負責不在紅燈時落地。
 * ⚠ 開好 PR 後前 5–15 秒 GitHub 尚未建出 check-run（`total === 0`），
 *    必須先等最多 90 秒讓檢查出現，唔可以一開門見 `0/0` 就當綠燈落地（12-02 實錄）。
 * @returns {boolean} 綠燈（或只剩可忽略項）→ true
 */
function waitForCi(num) {
  const deadline = Date.now() + ciWaitMin * 60_000
  const regDeadline = Date.now() + 90_000
  console.log(`\n等 CI（最多 ${ciWaitMin} 分鐘）。鎖仍在手上，其間四支排程開工只會收到 BUSY。`)
  let last = ''
  while (Date.now() < deadline) {
    beat()
    let rollup = []
    try {
      rollup = JSON.parse(gh(['pr', 'view', num, '--json', 'statusCheckRollup'])).statusCheckRollup || []
    } catch (e) {
      console.log(`⚠ 讀 CI 失敗，稍後重試：${String(e.stderr || e).trim().slice(0, 120)}`)
    }
    const v = ciVerdict(rollup)
    if (!v.total && Date.now() < regDeadline) {
      sleepSec(15)
      continue
    }
    const line =
      `  ${new Date().toTimeString().slice(0, 8)} CI ${v.total - v.pending.length}/${v.total} 完成` +
      (v.pending.length ? `（未結：${v.pending.join('、')}）` : '')
    if (line !== last) {
      console.log(line)
      last = line
    }
    if (!v.pending.length) {
      if (v.failed.length) {
        console.log(`✗ CI 紅燈：${v.failed.join('、')}，不落地。PR #${num} 留著，處理後跑 --land=${num}`)
        return false
      }
      for (const n of v.ignorable) console.log(`⚠ ${n} 因額度（rate limited）失敗，屬計費非程式碼，忽略`)
      return true
    }
    sleepSec(20)
  }
  console.log(`✗ CI 在 ${ciWaitMin} 分鐘內未結，不落地；稍後手跑 --land=${num}`)
  return false
}

/** 判斷 `--land` 併入前是否需輪詢 head check-runs（OPEN 且未帶 `--no-wait-ci` 才等）。 */
function shouldPollCiBeforeLand(state, noWaitCi = false) {
  return state === 'OPEN' && !noWaitCi
}

/** 併入收割 PR 並重建 agent/*。呼叫者必須已持鎖（--land 或 --apply --and-land）。 */
function landPullRequest(num, { alreadyCheckedCi = false } = {}) {
  let info
  try {
    info = JSON.parse(gh(['pr', 'view', num, '--json', 'headRefName,headRefOid,state,body']))
  } catch (e) {
    die(`讀不到 PR #${num}：${String(e.stderr || e).trim()}`)
  }
  if (info.state === 'MERGED') {
    console.log(`PR #${num} 已是 MERGED，直接重建 agent/*`)
  } else if (info.state !== 'OPEN') {
    die(`PR #${num} 為 ${info.state}，不處理`)
  } else {
    if (!keysOfBody(info.body).length) die(`PR #${num} 內文沒有「收割分支：」一行，不敢重建 agent/*`)
    if (!alreadyCheckedCi && shouldPollCiBeforeLand(info.state, NO_WAIT_CI)) {
      const headShort = (info.headRefOid || '').slice(0, 8)
      const pendingKeys = keysOfBody(info.body)
      writeHarvestPending(num, pendingKeys)
      releaseLock()
      console.log(`\n併入 PR #${num}（head ${headShort || '未知'}）前先輪詢 head check-runs（已釋放 GPU 鎖，僅暫標 ${pendingKeys.join('、')} 等待 CI）`)
      if (!waitForCi(num)) {
        clearHarvestPending()
        process.exit(4)
      }
    }
    console.log(`\n併入 PR #${num}（rebase）`)
    let mergeOut = ''
    try {
      mergeOut = gh(['pr', 'merge', num, '--rebase'])
    } catch (e) {
      mergeOut = String(e.stdout || '') + String(e.stderr || e)
    }
    process.stdout.write(mergeOut)
    const state = JSON.parse(gh(['pr', 'view', num, '--json', 'state'])).state
    if (state !== 'MERGED') {
      die(`PR #${num} 合併後狀態為 ${state}，故不重建 agent/*。gh 輸出：\n${mergeOut.slice(0, 600)}`)
    }
  }
  console.log('\n重建 agent/* 到 main（只動內容已全數在 main 的分支）')
  // 全部軌道都核對，不止這支 PR 清單列到的：某支的尾段提交若經直推 PR 落地，
  // 不會出現在收割清單，這個 hook 便永遠漏掉它（2026-12-13 實錄：march 的
  // 尾段經直推 PR #319 落地，hook 只認 #318 的清單，分支留在舊基線，
  // 其後每輪 rebase 都在 append-only 檔撞衝突）。rebuildAll 對每支都有
  // 逐行包含證明，未就緒的軌道只跳過列原因，多核對安全。
  const listed = keysOfBody(info.body)
  const { done } = rebuildAll([...new Set([...listed, ...keys])])
  clearHarvestPending()
  // PR 已併入，收割分支就可以刪：被跳過的分支要留的是它自己的 agent/*，不是 harvest 分支
  if (done.length) {
    try {
      sh(['push', '-q', 'origin', '--delete', info.headRefName])
    } catch {
      console.log(`⚠ 未能刪遠端 ${info.headRefName}（可能已刪，手工清理即可）`)
    }
  }
}

if (LAND) {
  // --land 等 CI 期間不需霸佔 GPU 鎖；rebuildAll 內部會逐軌檢查 lockHolder()，絕不碰正在跑的工作區。
  landPullRequest(LAND)
  process.exit(0)
}

if (REBUILD) {
  acquireLock('--rebuild')
  const list = !REBUILD || REBUILD === 'all' ? keys : REBUILD.split(',').map((s) => s.trim()).filter(Boolean)
  console.log(`\n重建 agent/* 到 main：${list.join('、')}`)
  const { done, skipped } = rebuildAll(list)
  process.exit(done.length ? 0 : 1)
}

/* ---------------- 3. 合併樹（純物件庫） ---------------- */

if (APPLY) acquireLock('--apply')
const todo = rows.filter((r) => r.sha && r.ahead > 0).sort((a, b) => a.files - b.files)
if (!todo.length && !APPLY) {
  console.log('\n五支分支皆不比主線領先，無需收割。')
  process.exit(0)
}
const replenishOnly = todo.length === 0
if (replenishOnly && openPlanCountAtRev('origin/main') > 0) {
  console.log('\n五支分支皆不比主線領先，無需收割。')
  process.exit(0)
}
if (replenishOnly) {
  console.log('\n五支分支皆不比主線領先，工作單已見底，改為補發。')
} else {
  console.log(`\n合併順序（改檔少者先，衝突面最小）：${todo.map((r) => r.key).join(' → ')}`)
}

const merged = []
const conflicted = []
let head = mainSha
let tree = null
if (!replenishOnly) for (const r of todo) {
  const res = mergeTree(head, r.sha)
  if (res.fatal) die(`${r.branch} 合併失敗：${res.fatal}`)
  let nextTree = res.tree
  if (res.conflicts.length) {
    const auto = resolvePlanOnlyConflicts(head, r.sha, res.tree, res.conflicts)
    if (!auto.ok) {
      conflicted.push({ ...r, files: res.conflicts })
      continue
    }
    nextTree = auto.tree
    console.log(`  ↻ ${r.branch}：自動解開 ${res.conflicts.length} 個計畫檔勾選衝突（套用 ${auto.applied} 筆 ☑）`)
  }
  head = sh([...IDENT, 'commit-tree', nextTree, '-p', head, '-m', `合併 ${r.branch}`])
  merged.push(r)
}
if (!replenishOnly) {
  if (conflicted.length) {
    console.log('\n有衝突，本輪跳過（留待人工或下一輪）：')
    for (const c of conflicted) console.log(`  ${c.branch}：${c.files.length} 檔，例如 ${c.files.slice(0, 4).join('、')}`)
  }
  if (!merged.length) die('沒有可乾淨合併的分支')
  tree = sh(['rev-parse', `${head}^{tree}`])
  console.log(`\n合併樹 ${tree.slice(0, 12)}（含 ${merged.map((r) => r.key).join('、')}）`)
  if (!APPLY) {
    console.log('唯讀模式：未推分支、未開 PR。確認以上報告後加 --apply。')
    process.exit(0)
  }
}

/* ---------------- 4. 落地：單 commit → 閘門 → PR ---------------- */

const now = new Date()
const date = [now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0'), String(now.getDate()).padStart(2, '0')].join('')
const prBranch = `harvest/${date}`
if (!existsSync(HARVEST)) sh(['worktree', 'add', '--detach', HARVEST, mainSha])
if (sh(['status', '--porcelain'], HARVEST)) die(`${HARVEST} 有未提交改動，先去清`)
sh(['fetch', 'origin'], HARVEST)
sh(['checkout', '-q', '-B', prBranch, 'origin/main'], HARVEST)
if (!replenishOnly) {
  sh(['read-tree', '-u', '--reset', tree], HARVEST)
  sh([...IDENT, 'commit', '-q', '-m', `合併 ${merged.map((r) => r.key).join('、')} 分支成果（${date}）`, '-m', `由 scripts/harvest-agents.mjs 依合併樹 ${tree.slice(0, 12)} 產生。`], HARVEST)
  if (sh(['diff', tree, 'HEAD', '--'], HARVEST)) die('單 commit 與合併樹不一致（diff 非 0 行），中止')
  const markers = shOrEmpty(['grep', '-I', '-n', '-E', '^<{7}|^>{7}', 'HEAD', '--'], HARVEST)
  if (markers) die('合併樹殘留衝突標記：\n' + markers.slice(0, 2000))
}
const replenished = replenishWorkOrders(HARVEST)
if (replenishOnly && !replenished.wrote) {
  console.log('\n五支分支皆不比主線領先，無需收割。')
  process.exit(0)
}

if (!existsSync(join(HARVEST, 'node_modules'))) symlinkSync(join(MAIN, 'node_modules'), join(HARVEST, 'node_modules'), 'dir')
console.log('跑型別檢查 npx tsc -b…')
beat()
const tc = spawnSync('npx', ['tsc', '-b'], { cwd: HARVEST, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 })
beat()
if (tc.status !== 0) {
  const tcOut = (tc.stdout || '') + (tc.stderr || '')
  console.error('✗ 合併樹型別檢查（tsc -b）未過，拒絕推分支。摘要：')
  console.error(tcOut.split('\n').filter(Boolean).slice(-25).join('\n'))
  process.exit(2)
}
console.log('跑完整閘門 npm run gates（數分鐘）…')
beat() // 閘門是唯一會超過心跳間距的步驟：進出各刷新一次
const g = spawnSync('npm', ['run', 'gates'], { cwd: HARVEST, encoding: 'utf8', maxBuffer: 128 * 1024 * 1024 })
beat()
const out = (g.stdout || '') + (g.stderr || '')
if (g.status !== 0) {
  console.error('✗ 合併樹閘門未過，拒絕推分支。摘要：')
  console.error(out.split('\n').filter((l) => /惡化|→|✗/.test(l)).slice(-25).join('\n'))
  console.error(`（完整輸出可於 ${HARVEST} 手跑 npm run gates 檢視）`)
  process.exit(2)
}
console.log('閘門結果：' + (out.match(/gates — .*/) || ['（無摘要行）'])[0])

const gateTail = out.split('\n').filter((l) => /=/.test(l)).slice(-22).join('\n') || '（閘門輸出無摘要行）'
const landKeys = (merged.length ? merged.map((r) => r.key) : keys).join(',') || 'enrich'
const planNote = replenished.wrote
  ? [`另補發 ${replenished.iso} 工作單（未封鎖 ☐ ${replenished.open} 條）。`, '']
  : []
const body = (merged.length
  ? [
      '## 每日收割（由腳本產生）',
      '',
      `合併樹 \`${tree.slice(0, 12)}\`，已驗證三件事：合併樹與本 commit 的 diff 為 0 行、全樹無衝突標記、在合併樹工作區跑完整 \`npm run gates\` 通過。`,
      '',
      ...planNote,
      '收割分支：' + landKeys,
      '',
      '| 軌道 | 領先 commit | 改檔數 |',
      '|---|---|---|',
      ...merged.map((r) => `| \`${r.branch}\` | ${r.ahead} | ${r.files} |`),
      ...(conflicted.length ? ['', `本輪因衝突跳過：${conflicted.map((c) => `\`${c.branch}\``).join(' ')}`] : []),
      '',
      '```',
      gateTail,
      '```',
      '',
      '## 併入之後必跑',
      '',
      '```',
      'node scripts/harvest-agents.mjs --land={{PR}}',
      '```',
      '',
      '它會把遠端 `agent/*` 重建到 main 並 `git worktree repair`；漏跑令下一輪 cron 由舊基線 rebase。',
      '',
      '下次想一次做完（鎖從頭握到尾、不給 `:10` 的排程插隊）：`node scripts/harvest-agents.mjs --apply --and-land`。',
    ]
  : [
      '## 每日收割（由腳本產生）',
      '',
      `工作單見底，已補發 \`${replenished.iso}\`（未封鎖 ☐ ${replenished.open} 條）。`,
      '已在收割工作區跑完整 `npm run gates`。',
      '',
      '收割分支：' + landKeys,
      '',
      '```',
      gateTail,
      '```',
      '',
      '## 併入之後必跑',
      '',
      '```',
      'node scripts/harvest-agents.mjs --land={{PR}}',
      '```',
      '',
    ]
).join('\n')

// 同日重建重跑時遠端 harvest/<date> 已有舊分支：用 --force-with-lease 安全覆寫，免被 non-fast-forward 擋下。
sh(['push', '-q', '--force-with-lease', '-u', 'origin', prBranch], HARVEST)
const file = join(tmpdir(), `harvest-${date}.md`)
writeFileSync(file, body.replace('{{PR}}', '（開好 PR 後以 --land 編號取代）'))
const title = merged.length
  ? `合併 ${merged.map((r) => r.key).join('、')} 分支成果（${date}）`
  : `chore(plans): 補發 ${replenished.iso} 工作單`
// 若同日 PR 尚開，直接更新標題與內文而非重開失敗；否則新建 PR。
let existing = []
try {
  existing = JSON.parse(gh(['pr', 'list', '--head', prBranch, '--state', 'open', '--json', 'number,url']) || '[]')
} catch {
  existing = []
}
let num
let url
if (existing.length > 0) {
  num = String(existing[0].number)
  url = String(existing[0].url)
  writeFileSync(file, body.replace('{{PR}}', num))
  gh(['pr', 'edit', num, '--title', title, '--body-file', file])
  console.log(`\n已更新既有 PR #${num}：${url}`)
} else {
  // `gh pr create` 沒有 --json（實測 gh 2.106），成功時 stdout 只有新建 PR 的 URL
  url = gh(['pr', 'create', '--base', 'main', '--head', prBranch, '--title', title, '--body-file', file]).trim()
  num = url.split('/').pop()
  // 內文要寫上自己的 PR 編號，故開好 PR 後改寫一次（先寫檔再 edit，避免引號滲入 shell）
  writeFileSync(file, body.replace('{{PR}}', num))
  gh(['pr', 'edit', num, '--body-file', file])
  console.log(`\n已開 PR #${num}：${url}`)
}
if (!AND_LAND) {
  console.log(`本地閘門已綠；確認 CI 後跑：node scripts/harvest-agents.mjs --land=${num}`)
  console.log('⚠ 本進程一退出就放手，到 --land 之間排程可能插隊開工；一次做完請加 --and-land')
} else {
  const pendingKeys = merged.length ? merged.map((r) => r.key) : keys
  writeHarvestPending(num, pendingKeys)
  releaseLock()
  console.log(`\n已釋放 GPU 鎖（改由雲端跑 CI；僅暫停本次收割軌道 ${pendingKeys.join('、')} 避免分叉，其餘軌道可立即跑本機 Qwen4）。`)
  if (waitForCi(num)) {
    landPullRequest(num, { alreadyCheckedCi: true })
  } else {
    clearHarvestPending()
    process.exit(4)
  }
}
