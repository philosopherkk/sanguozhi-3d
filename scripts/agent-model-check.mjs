#!/usr/bin/env node
/**
 * agent-model-check.mjs — 開工前的兩道閘：模型鎖 ＋ 互斥鎖。
 *
 * 模型鎖：驗證本 worktree 的模型鎖定檔內容與權威 registry 一致。
 *   舊手冊只跑 `test -f .opencode/opencode.json`，檔案存在就過；就算鎖被換成雲端模型
 *   也照樣印 MODEL_LOCK_OK。這支改為比對內容，模型切換時不用改手冊。
 *
 * 互斥鎖（12-05 加）：本機模型只有一個 slot（實測 /props total_slots:1），兩支同時跑會互相拖垮。
 *   正式排程（`accuracy-排程·…` 那四支）是把 prompt 直接丟進 session，本身不看鎖；實錄
 *   12-05 09:10 enrich 排程開火時，worldwarpedia 那一輪才跑到一半，兩支同場十幾分鐘。
 *   四支排程嘅 prompt 都寫明「開工前 self-check：node scripts/agent-model-check.mjs；必須印
 *   MODEL_LOCK_OK，否則停止」，所以呢度就係唯一管得著佢哋嘅閘：鎖俾人持緊（未死）就得印
 *   MUTEX_BUSY 並 exit 1，而且**唔印 MODEL_LOCK_OK** —— 個詞就係佢哋嘅停止條件，邊度印咗
 *   邊度就唔算停。
 *
 * 用法（在 agent worktree 內）：node scripts/agent-model-check.mjs [自己的key]
 *   不帶 key 時從 cwd 推（historyfirst-wt-<key>）；推唔到就把任何活鎖當外人。
 * 結束碼：0＝兩道閘都過；1＝不一致、讀不到，或鎖被他人持有。
 * 自測：node scripts/agent-model-check.mjs --selftest（用 temp 鎖檔，唔碰真鎖）
 */
import { existsSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { join } from 'node:path'

const REG = '/Library/Application Support/historyfirst/schedule-registry.json'
const FALLBACK = join(
  homedir(), 'Documents', 'my-project', '.agent-runtime', 'v2', 'schedule-registry.json',
)

// 同 scripts/agent-run.sh 讀同一份鎖、同一套活性規則；改一邊就要改另一邊。
const LOCK = process.env.HF_AGENT_LOCK || join(homedir(), '.historyfirst-agent.lock')
const BUDGET = Number(process.env.HF_AGENT_BUDGET_MIN || 45)
const HARD = Number(process.env.HF_AGENT_HARD_MIN || 90)
const HB = Number(process.env.HF_AGENT_HB_MIN || 35)

/** 鎖檔四行：key、開工 epoch 秒、最後心跳 epoch 秒、鎖主自報預算分鐘。 */
function readLock(file = LOCK, nowMs = Date.now()) {
  let text = ''
  try {
    text = readFileSync(file, 'utf8')
  } catch {
    return null
  }
  const [key, at, hb, budget] = text.split('\n')
  if (!key || !key.trim()) return null
  const atSec = Number(at) || 0
  const hbSec = Number(hb) || atSec
  const claimed = Number(budget) || 0
  const nowSec = nowMs / 1000
  return {
    key: key.trim(),
    age: (nowSec - atSec) / 60,
    hbAge: (nowSec - hbSec) / 60,
    budget: claimed > 0 ? Math.min(claimed, HARD) : 0,
  }
}

/** 活性規則與 agent-run.sh 的 alive() 逐條對應：未滿自報預算一定算活；滿預算但要心跳；滿 HARD 一律算死。 */
function lockAlive(l) {
  if (!l) return false
  const budget = l.budget > 0 ? l.budget : BUDGET
  if (l.age >= HARD) return false
  if (l.age < budget) return true
  return l.hbAge < HB
}

/** 自己的 key：指令參數 > cwd（historyfirst-wt-<key>）> 推唔到（回 ''＝任何活鎖都算外人）。 */
function myKey(argvKey) {
  if (argvKey && !argvKey.startsWith('--')) return argvKey
  const m = /historyfirst-wt-([a-z]+)$/.exec(process.cwd())
  return m ? m[1] : ''
}

/** 互斥鎖閘。回 null＝可以開工；回字串＝停止原因（呼叫端必須 exit 1 且唔准印 MODEL_LOCK_OK）。 */
function mutexRefusal(file = LOCK, argvKey = '') {
  const l = readLock(file)
  if (!l) return null
  if (!lockAlive(l)) {
    return null // 死鎖留返俾 agent-run.sh start 接手（佢會講「接手已死的鎖」）
  }
  if (l.key === myKey(argvKey) && l.key) return null // 自己已持鎖（本輪第二次 self-check）
  return (
    `MUTEX_BUSY：${l.key} 正持有互斥鎖（已跑 ${l.age.toFixed(0)} 分／自報預算 ${l.budget || BUDGET} 分，` +
    `心跳 ${l.hbAge.toFixed(0)} 分前）。本機模型得一個 slot，本輪唔開工：唔好改任何檔案、唔好 commit，` +
    `回報呢句原文後結束（等佢放鎖，下一段排程自然會補返）。`
  )
}

function selftest() {
  let bad = 0
  const ok = (name, cond, extra = '') => {
    if (cond) return
    bad += 1
    console.log(`FAIL ${name}${extra ? ' — ' + extra : ''}`)
  }
  const t = join(tmpdir(), `agent-model-check-selftest-${process.pid}.lock`)
  const nowMs = Date.UTC(2026, 11, 5, 2, 0, 0)
  const nowSec = Math.floor(nowMs / 1000)
  const write = (body) => writeFileSync(t, body, 'utf8')
  const rm = () => {
    try {
      unlinkSync(t)
    } catch {
      /* already gone */
    }
  }

  rm()
  ok('無鎖檔 → 放行', mutexRefusal(t, 'enrich') === null)

  write(`worldwarpedia\n${nowSec}\n${nowSec}\n40\n`)
  const foreign = mutexRefusal(t, 'enrich')
  ok('外人持鎖 → 停止', typeof foreign === 'string' && /MUTEX_BUSY/.test(foreign), String(foreign))
  ok(
    '停止原因要寫明邊個持鎖＋跑咗幾耐',
    /worldwarpedia/.test(String(foreign)) && /已跑 \d+ 分/.test(String(foreign)),
    String(foreign),
  )
  ok('自己持鎖 → 放行（本輪第二次 self-check）', mutexRefusal(t, 'worldwarpedia') === null)
  // 推唔到自己 key 嘅場合（例如喺主 checkout 行）必須當外人，唔好默認放行。
  ok('推唔到 key ＋ 外人持鎖 → 停止', typeof mutexRefusal(t, '') === 'string')

  // 超出自報預算但要心跳未斷 → 照樣算活（排程唔好喺人未收工時插隊）
  write(`worldwarpedia\n${nowSec - 50 * 60}\n${nowSec - 3 * 60}\n40\n`)
  ok('過預算但心跳新 → 仍然算活', typeof mutexRefusal(t, 'enrich') === 'string')
  // 過預算＋心跳都斷 → 算死，交返俾 start 接手（呢個規則錯就會永久 freeze 成個排程）
  write(`worldwarpedia\n${nowSec - 50 * 60}\n${nowSec - 40 * 60}\n40\n`)
  ok('過預算＋心跳斷 → 算死，放行', mutexRefusal(t, 'enrich') === null)
  // 爛鎖檔（非數字）必須算死，唔可以變成永久 freeze
  write('worldwarpedia\nabc\nabc\n')
  ok('鎖檔內容讀唔明 → 算死，放行', mutexRefusal(t, 'enrich') === null)
  rm()
  if (bad) {
    console.log(`selftest FAIL ${bad}`)
    process.exit(1)
  }
  console.log('selftest 全過（互斥鎖閘：外人持鎖就停，死鎖與爛鎖照放行）')
}

if (process.argv.includes('--selftest')) selftest()
else main()

function main() {
  let expected = ''
  for (const p of [REG, FALLBACK]) {
    try {
      expected = JSON.parse(readFileSync(p, 'utf8')).model
      if (expected) break
    } catch {
      /* 讀不到就試下一個來源 */
    }
  }
  if (!expected) {
    console.log('MODEL_LOCK_MISSING：讀不到權威 registry，無法核對模型')
    process.exit(1)
  }
  const lock = join(process.cwd(), '.opencode', 'opencode.json')
  if (!existsSync(lock)) {
    console.log(`MODEL_LOCK_MISSING：沒有 ${lock}`)
    process.exit(1)
  }
  let text = ''
  try {
    text = readFileSync(lock, 'utf8')
  } catch {
    console.log('MODEL_LOCK_MISSING：鎖定檔讀不到（權限？）')
    process.exit(1)
  }
  if (!text.includes(expected)) {
    console.log(`MODEL_LOCK_MISSING：鎖定檔不含 ${expected}（本輪停止，不准換模型）`)
    process.exit(1)
  }
  const why = mutexRefusal(LOCK, process.argv[2] || '')
  if (why) {
    // 呢度絕對唔准印 MODEL_LOCK_OK：四支排程嘅停止條件就係睇呢個詞有冇出現。
    console.log(why)
    process.exit(1)
  }
  console.log(`MODEL_LOCK_OK：${expected}`)
}
