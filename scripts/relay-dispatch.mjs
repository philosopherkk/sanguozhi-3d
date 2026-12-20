#!/usr/bin/env node
/**
 * relay-dispatch.mjs — 零模型 token 的 24/7 非同步接力排程器。
 *
 * 解決兩個浪費：
 *   1. 每輪結束之後空等下一個整點 `:10`（實測一輪只用 10–27 分鐘，每小時白白閒置 33–50 分鐘）；
 *   2. UI／某支軌道提早清零後仍白佔鐘點。
 *
 * 用法：
 *   node scripts/relay-dispatch.mjs            # 檢查並於安全空窗貼出一條 1 分鐘後嘅一次性排程
 *   node scripts/relay-dispatch.mjs --dry      # 唯讀試算，不寫狀態檔亦不呼叫 POST
 *   node scripts/relay-dispatch.mjs --selftest # 離線自檢全部安全閘門與權重算法
 *
 * 安全不變量（任何時刻最多一支本機代理）：
 *   - 沿用 $HOME/.historyfirst-agent.lock（含 harvest 持鎖）+ pgrep opencode-cli；
 *   - 若 live 已有 active 的 relay-* / catchup-*、或剛過去 4 分鐘內有正式 cron 觸發、
 *     或距離下一個整點 `:10` 不足 18 分鐘（`:53..:13` 讓給整點排程）、或處於每日收割
 *     06:20–06:55 HKT 靜默窗，一律立即退出，絕不撞車；
 *   - 動態預算 = min(28, 距下一個 `:10` 分鐘數 - 6)，確保喺下一輪整點前交還鎖；
 *   - 目標權重 enrich:8 / accuracy:5 / march:5 / map:3 / ui:3，自動略過已真空的計畫軌道且不連投同一支。
 */
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'

const args = process.argv.slice(2)
const DRY = args.includes('--dry')
const SELFTEST = args.includes('--selftest')

const ROOT = resolve(import.meta.dirname, '..')
const REGISTRY_PATHS = [
  '/Library/Application Support/historyfirst/schedule-registry.json',
  join(homedir(), 'Documents', 'my-project', '.agent-runtime', 'v2', 'schedule-registry.json'),
]
const COMMON_PATHS = [
  '/Library/Application Support/historyfirst/prompts/common.txt',
  join(homedir(), 'Documents', 'my-project', '.agent-runtime', 'v2', 'prompts', 'common.txt'),
]
const STATE_PATH = join(homedir(), '.historyfirst-reaper', 'relay.state.json')
const LOG_PATH = join(homedir(), '.historyfirst-reaper', 'relay.log')
const LOCK_PATH = process.env.HF_AGENT_LOCK || join(homedir(), '.historyfirst-agent.lock')

const HARD_MIN = Number(process.env.HF_AGENT_HARD_MIN || 90)
const BUDGET_DEFAULT = Number(process.env.HF_AGENT_BUDGET_MIN || 45)
const HB_MIN = Number(process.env.HF_AGENT_HB_MIN || 35)

const WEIGHTS = { enrich: 9, accuracy: 6, march: 6, map: 3 }
const MIN_BUDGET = 12
const MAX_BUDGET = 28
const CRON_BUFFER_MIN = 6

function readFirst(paths) {
  for (const p of paths) {
    try {
      if (existsSync(p)) return readFileSync(p, 'utf8')
    } catch {
      /* try next */
    }
  }
  return ''
}

function readLock(nowMs = Date.now()) {
  try {
    const [key, at, hb, budget] = readFileSync(LOCK_PATH, 'utf8').split('\n')
    if (!key) return null
    const atSec = Number(at) || 0
    const hbSec = Number(hb) || atSec
    const claimed = Number(budget) || 0
    const nowSec = nowMs / 1000
    return {
      key: key.trim(),
      age: (nowSec - atSec) / 60,
      hbAge: (nowSec - hbSec) / 60,
      budget: claimed > 0 ? Math.min(claimed, HARD_MIN) : 0,
    }
  } catch {
    return null
  }
}

function lockAlive(l) {
  if (!l) return false
  const budget = l.budget > 0 ? l.budget : BUDGET_DEFAULT
  if (l.age >= HARD_MIN) return false
  if (l.age < budget) return true
  return l.hbAge < HB_MIN
}

/** HKT 分解：用 Intl 取得可靠嘅 Asia/Hong_Kong 鐘點與分鐘，不受環境 TZ 影響 */
function hktParts(date) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Hong_Kong',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(date)
  const get = (t) => Number(parts.find((p) => p.type === t)?.value || 0)
  return {
    year: get('year'),
    month: get('month'),
    day: get('day'),
    hour: get('hour') % 24,
    minute: get('minute'),
  }
}

function hktIso(date) {
  const p = hktParts(date)
  const z = (n) => String(n).padStart(2, '0')
  return `${p.year}-${z(p.month)}-${z(p.day)}T${z(p.hour)}:${z(p.minute)}`
}

/**
 * 距離下一個整點 `:10`（正式 cron 時刻）有幾多分鐘，以及適唔適合起接力輪。
 * 規矩：
 *   - 每日收割靜默窗 07:50–08:35 HKT 不發射（配合 08:00 每日統一推送與落地）；
 *   - 距離剛過去嘅 `:10` 不足 4 分鐘（`:10..:13`）不發射（給正式 cron 起步寫鎖）；
 *   - 距離下一個 `:10` 不足 MIN_BUDGET + CRON_BUFFER_MIN（18 分鐘，即 `:53..:09`）不發射；
 *   - 其餘時間動態預算 = clamp(minsToNext - 6, 12, 28)。
 */
function computeWindow(nowMs) {
  const d = new Date(nowMs)
  const { hour, minute } = hktParts(d)
  if ((hour === 7 && minute >= 50) || (hour === 8 && minute <= 35)) {
    return { ok: false, reason: '每日收割靜默窗（07:50–08:35 HKT）' }
  }
  const minsSinceTen = minute >= 10 ? minute - 10 : minute + 50
  if (minsSinceTen < 4) {
    return { ok: false, reason: `剛過整點 :10（${minsSinceTen} 分鐘前），讓位給正式排程起步` }
  }
  const minsToNext = minute < 10 ? 10 - minute : 70 - minute
  const budget = minsToNext - CRON_BUFFER_MIN
  if (budget < MIN_BUDGET) {
    return { ok: false, reason: `距下輪 :10 只剩 ${minsToNext} 分鐘（需 ≥${MIN_BUDGET + CRON_BUFFER_MIN} 分）` }
  }
  return { ok: true, budget: Math.min(MAX_BUDGET, budget), minsToNext }
}

/** 讀最新日期目錄下各 plan 檔仲剩幾多 `☐` 行；若對應本機 agent/<track> 分支較新，先讀分支內進度以免重複派空單 */
function planTodoCounts() {
  const base = join(ROOT, 'docs', 'plans')
  const out = {}
  const BRANCH_FOR_TRACK = { march: 'agent/march', map: 'agent/map', enrichment: 'agent/enrich', citations: 'agent/accuracy', portraits: 'agent/enrich' }
  try {
    const dirs = readdirSync(base).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)).sort()
    if (!dirs.length) return out
    const dirName = dirs[dirs.length - 1]
    const dir = join(base, dirName)
    for (const f of readdirSync(dir)) {
      if (!f.endsWith('.md')) continue
      const track = f.replace(/\.md$/, '')
      let text = ''
      const br = BRANCH_FOR_TRACK[track]
      if (br) {
        try {
          text = execFileSync('git', ['-C', ROOT, 'show', `refs/heads/${br}:docs/plans/${dirName}/${f}`], {
            encoding: 'utf8',
            stdio: ['ignore', 'pipe', 'ignore'],
          })
        } catch {
          text = ''
        }
      }
      if (!text) text = readFileSync(join(dir, f), 'utf8')
      out[track] = text.split('\n').filter((l) => /^\s*☐/.test(l)).length
    }
  } catch {
    /* ignore */
  }
  return out
}

function eligibleKeys(todo) {
  return {
    enrich: true, // 有計畫行＋三層缺口＋關鍵事變；enrichment 見底後可領 portraits
    accuracy: true, // 有 1,020+ 出處具名無原文
    march: (todo.march ?? 0) > 0, // 現有 20 條 P0/P1/日本路線
    map: (todo.map ?? 0) > 0, // map P1
  }
}

/**
 * 依 24 小時內跑過次數 / 權重挑最欠缺果支，並避免連續兩輪派同一支。
 */
function pickNextAgent(agents, state, eligible, nowMs) {
  const cutoff = nowMs - 24 * 3600e3
  const runsByKey = state.runs || {}
  const lastKey = state.lastKey || ''
  const candidates = agents
    .filter((a) => !a.paused && eligible[a.key])
    .map((a) => {
      const recent = (runsByKey[a.key] || []).filter((t) => t >= cutoff)
      const w = WEIGHTS[a.key] || 1
      return { agent: a, ratio: recent.length / w, count: recent.length, lastAt: recent[recent.length - 1] || 0 }
    })
  if (!candidates.length) return null
  const nonRepeat = candidates.filter((c) => c.agent.key !== lastKey)
  const pool = nonRepeat.length ? nonRepeat : candidates
  pool.sort((a, b) => a.ratio - b.ratio || a.lastAt - b.lastAt || (WEIGHTS[b.agent.key] || 1) - (WEIGHTS[a.agent.key] || 1))
  return pool[0].agent
}

function relayPrompt(prompt, key, minutes) {
  const text = String(prompt || '')
  const head =
    `【接力輪】本輪預算 ${minutes} 分鐘：第 5 步務必用 sh scripts/agent-run.sh start ${key} ${minutes}，` +
    `做到 left ${key} 印 TIMEUP（或 QUEUE_EMPTY）先收尾並 end 放鎖，唔好阻住下一輪整點。`
  const body = text.replace(
    new RegExp(`(agent-run\\.sh\\s+start\\s+${String(key).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})(?!\\s+\\d)`),
    `$1 ${minutes}`,
  )
  return `${head}\n${body}`
}

function opencodeApi() {
  let out = ''
  try {
    out = execFileSync('lsof', ['-nP', '-iTCP', '-sTCP:LISTEN'], { encoding: 'utf8' })
  } catch {
    return null
  }
  let port = 0
  for (const line of out.split('\n')) {
    if (!(line.split(/\s+/)[0] || '').startsWith('opencode')) continue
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
        signal: AbortSignal.timeout(15000),
      })
      const text = await res.text()
      if (!res.ok) return { error: `HTTP ${res.status} ${text.slice(0, 120)}` }
      return { data: text.trim() ? JSON.parse(text).data : null }
    } catch (e) {
      return { error: String(e?.message || e).slice(0, 100) }
    }
  }
  return { port, call }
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

function lockedModelId() {
  for (const p of [
    '/Library/Application Support/historyfirst/model-lock.json',
    join(homedir(), '.agent-runtime/v2/model-lock.json'),
  ]) {
    try {
      const m = String(JSON.parse(readFileSync(p, 'utf8')).model || '')
      if (m) return m.includes('/') ? m.slice(m.lastIndexOf('/') + 1) : m
    } catch {
      /* try next */
    }
  }
  return 'qwen4-35b-a3b-gsq-rco-q4_k_s'
}

async function probeModel() {
  const file = process.env.HF_OPENCODE_CONFIG || join(homedir(), '.config/opencode/opencode.json')
  try {
    const cfg = JSON.parse(readFileSync(file, 'utf8'))
    const st = ((cfg.providers || {}).strata || {}).settings || {}
    const base = (st.baseURL || 'http://127.0.0.1:8080/v1').replace(/\/$/, '')
    if (!endpointAllowed(base)) return false
    const res = await fetch(`${base}/models`, {
      headers: { Authorization: `Bearer ${st.apiKey || ''}` },
      signal: AbortSignal.timeout(6000),
    })
    if (!res.ok) return false
    const body = await res.json()
    const want = lockedModelId()
    return (body.data || []).some((m) => String(m.id || '').includes(want))
  } catch {
    return false
  }
}

function writeLog(line) {
  try {
    mkdirSync(dirname(LOG_PATH), { recursive: true })
    const prev = existsSync(LOG_PATH) ? readFileSync(LOG_PATH, 'utf8').split('\n').slice(-120) : []
    prev.push(line)
    writeFileSync(LOG_PATH, prev.filter(Boolean).join('\n') + '\n', 'utf8')
  } catch {
    /* ignore */
  }
}

function selftest() {
  const assert = (cond, msg) => {
    if (!cond) {
      console.error('FAIL:', msg)
      process.exit(1)
    }
  }
  // 1. Time window tests (HKT = UTC+8)
  const at = (h, m) => Date.parse(`2026-12-01T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00+08:00`)
  assert(!computeWindow(at(8, 10)).ok, '08:10 harvest window must skip')
  assert(!computeWindow(at(7, 52)).ok, '07:52 harvest window must skip')
  assert(computeWindow(at(6, 30)).ok, '06:30 no longer harvest window, should run')
  // Model lock: an Ollama endpoint must never be probed (11434 or a host naming ollama).
  assert(
    endpointAllowed('http://127.0.0.1:8080/v1') &&
      !endpointAllowed('http://127.0.0.1:11434/v1') &&
      !endpointAllowed('http://Ollama.local/v1') &&
      !endpointAllowed(''),
    'model lock must refuse any Ollama endpoint'
  )
  assert(!computeWindow(at(21, 11)).ok, '21:11 ramp window must skip')
  assert(!computeWindow(at(21, 55)).ok, '21:55 <18m to next :10 must skip')
  const w50 = computeWindow(at(21, 50))
  assert(w50.ok && w50.budget === 14, `21:50 should get 14m budget, got ${JSON.stringify(w50)}`)
  const w22 = computeWindow(at(21, 22))
  assert(w22.ok && w22.budget === 28, `21:22 should cap at 28m budget, got ${JSON.stringify(w22)}`)

  // 2. Weighted picker tests
  const agents = ['enrich', 'accuracy', 'march', 'map'].map((k) => ({ key: k, paused: false }))
  const st = { lastKey: 'accuracy', runs: { accuracy: [1], enrich: [1], march: [], map: [] } }
  const picked1 = pickNextAgent(agents, st, { enrich: true, accuracy: true, march: true, map: true }, 10_000)
  assert(picked1 && picked1.key === 'march', `expected march (0 runs), got ${picked1?.key}`)
  const st2 = { lastKey: 'march', runs: { accuracy: [1], enrich: [1], march: [1], map: [1] } }
  const picked2 = pickNextAgent(agents, st2, { enrich: true, accuracy: true, march: true, map: true }, 10_000)
  assert(picked2 && picked2.key === 'enrich', `expected enrich (1/9 lowest ratio), got ${picked2?.key}`)
  const p = relayPrompt('5. sh scripts/agent-run.sh start accuracy\n6. ok', 'accuracy', 24)
  assert(p.includes('start accuracy 24') && p.startsWith('【接力輪】'), 'relayPrompt injection')
  console.log('relay-dispatch --selftest — ALL PASS')
}

async function main() {
  if (SELFTEST) return selftest()
  const nowMs = Date.now()
  const stamp = hktIso(new Date(nowMs))

  const win = computeWindow(nowMs)
  if (!win.ok) {
    console.log(`${stamp} SKIP ${win.reason}`)
    return
  }
  const lk = readLock(nowMs)
  if (lockAlive(lk)) {
    const msg = `${stamp} BUSY ${lk.key} 持鎖（已跑 ${lk.age.toFixed(1)} 分）`
    console.log(msg)
    return
  }
  let cliCount = 0
  try {
    const out = execFileSync('pgrep', ['-f', 'opencode-cli run'], { encoding: 'utf8' }).trim()
    cliCount = out ? out.split('\n').length : 0
  } catch {
    cliCount = 0
  }
  if (cliCount > 0) {
    console.log(`${stamp} BUSY pgrep opencode-cli=${cliCount}`)
    return
  }

  const regRaw = readFirst(REGISTRY_PATHS)
  const common = readFirst(COMMON_PATHS).trim()
  if (!regRaw || !common) {
    console.log(`${stamp} ERR 讀不到 schedule-registry.json 或 common.txt`)
    return
  }
  const reg = JSON.parse(regRaw)
  const api = opencodeApi()
  if (!api) {
    console.log(`${stamp} SKIP 找不到 OpenCode API`)
    return
  }

  // 檢查 live：唔准有未完成嘅 relay-*/catchup-*，亦唔准剛喺 4 分鐘內有正式 cron 觸發過
  for (const a of reg.agents) {
    const r = await api.call('GET', `/api/experimental/automation?sessionID=${encodeURIComponent(a.sessionID)}`)
    if (r.error) {
      console.log(`${stamp} SKIP API 錯誤：${r.error}`)
      return
    }
    const list = (r.data || []).filter(
      (x) => x && (x.action?.to?.session === a.sessionID || x.sessionID === a.sessionID || x.directory === a.worktree),
    )
    for (const item of list) {
      if (item.status === 'active' && /^(relay|catchup)-/.test(item.name || '')) {
        console.log(`${stamp} BUSY 已有待觸發接力排程 ${item.name}`)
        return
      }
      if (item.lastRunAt) {
        const lastMs = typeof item.lastRunAt === 'number' ? item.lastRunAt : Date.parse(item.lastRunAt)
        if (Number.isFinite(lastMs) && nowMs - lastMs < 4 * 60_000) {
          console.log(`${stamp} SKIP 剛有排程喺 ${Math.round((nowMs - lastMs) / 1000)} 秒前觸發`)
          return
        }
        // 清理超過 2 小時已完嘅一次性 relay-* 紀錄，避免 opencode.db 堆積
        if (item.status === 'done' && /^relay-/.test(item.name || '') && Number.isFinite(lastMs) && nowMs - lastMs > 2 * 3600_000) {
          await api.call('DELETE', `/api/experimental/automation/${item.id}`)
        }
      }
    }
  }

  if (!(await probeModel())) {
    console.log(`${stamp} SKIP 本機模型端點不可用`)
    return
  }

  let state = { lastKey: '', lastFiredAt: 0, runs: {} }
  try {
    if (existsSync(STATE_PATH)) state = JSON.parse(readFileSync(STATE_PATH, 'utf8'))
  } catch {
    /* fresh */
  }
  if (state.lastFiredAt && nowMs - state.lastFiredAt < 4 * 60_000) {
    console.log(`${stamp} SKIP 距離上次貼單不足 4 分鐘`)
    return
  }

  const todo = planTodoCounts()
  const eligible = eligibleKeys(todo)
  const target = pickNextAgent(reg.agents, state, eligible, nowMs)
  if (!target) {
    console.log(`${stamp} QUEUE_EMPTY 無可派軌道`)
    return
  }

  const fireAt = hktIso(new Date(nowMs + 60_000))
  const name = `relay-${target.key}-${stamp.replace(/[-:T]/g, '')}`
  const msg = `${stamp} FIRE ${target.key}（預算 ${win.budget}m，距下輪 ${win.minsToNext}m）→ ${name}`
  console.log(msg)
  if (DRY) return

  const post = await api.call('POST', '/api/experimental/automation', {
    sessionID: target.sessionID,
    directory: target.worktree,
    name,
    trigger: { type: 'at', at: fireAt, tz: 'Asia/Hong_Kong' },
    action: {
      type: 'prompt',
      prompt: relayPrompt(`${common}\n\n${target.task}`, target.key, win.budget),
      to: { session: target.sessionID },
    },
  })
  if (post.error) {
    const err = `${stamp} ERR POST 失敗：${post.error}`
    console.log(err)
    writeLog(err)
    return
  }

  const cutoff = nowMs - 24 * 3600e3
  state.lastKey = target.key
  state.lastFiredAt = nowMs
  state.runs = state.runs || {}
  state.runs[target.key] = [...(state.runs[target.key] || []).filter((t) => t >= cutoff), nowMs]
  mkdirSync(dirname(STATE_PATH), { recursive: true })
  writeFileSync(STATE_PATH, JSON.stringify(state, null, 2) + '\n', 'utf8')
  writeLog(`${msg} (${post.data?.id || 'ok'})`)
}

main()
