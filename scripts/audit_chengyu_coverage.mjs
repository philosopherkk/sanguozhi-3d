#!/usr/bin/env node
/**
 * audit_chengyu_coverage.mjs — 成語「覆蓋率」閘門。
 *
 * 為什麼要新增（使用者回饋 2026-11-09）：「成語 enrichment is still poor」。
 * 既有 audit:chengyu 檢查逐條格式與出處有無（現況 fail 0），
 * 但 47 條要覆蓋夏→當代加日本全時代，覆蓋率根本不夠，卻一直顯示「fail 0」。
 * 格式合格不等於夠用，這裡只量覆蓋面。
 *
 * 指標：
 *   missingCentury  完全沒有成語的世紀（按能定年的條目計）
 *   thinCentury     有但少於 TARGET_PER_CENTURY 條的世紀
 *   noEventLink     eraLink 未接到 event 的條目數（年/人連結無法在地圖年表顯示成語卡）
 *
 * 用法：node scripts/audit_chengyu_coverage.mjs [--json] [--selftest]
 *
 * 逐條斷言（工作單的 `驗收=` 入口，2026-12-01 加）：
 *   --require=<id>   該條成語存在、四欄齊（lemma／reading／meaningZhHant／source.cite），
 *                    而且 eraLink 已接到 event。只貼 id、未接 event 一律判紅：
 *                    `無 event 連結` 是本閘門的棘輪指標，新增一條未接 event 的條目
 *                    就把 51 推到 52，等於把整條閘門弄紅。
 *   --pending[=N]    列出尚未接到 event 的條目 id（派工時用）。
 * 退出碼：0 通過／1 未做或不合格／2 參數有誤。
 */

import { readFileSync, writeSync } from 'node:fs'
import { join } from 'node:path'

const ROOT = join(import.meta.dirname, '..')
const TARGET_PER_CENTURY = 3

/** 世紀分桶：公元後用 200 表示 200s；公元前 -770 → -700（即前 700s 桶）。 */
function centuryOf(y) {
  const a = Math.floor(Math.abs(y) / 100) * 100
  return y < 0 ? -a : a
}

const raw = JSON.parse(readFileSync(join(ROOT, 'src/chengyu/data/idioms.json'), 'utf8'))
const items = Array.isArray(raw) ? raw : (raw.idioms ?? Object.values(raw))

/** 非 TTY 時 console.log 係異步，緊接 process.exit() 會食咗尾行 → 直接寫 fd 1。 */
const say = (s) => (process.stdout.isTTY ? console.log(s) : writeSync(1, `${s}\n`))

const argOf = (name) => {
  const hit = process.argv.slice(2).find((a) => a.startsWith(`--${name}=`))
  return hit ? hit.slice(name.length + 3) : null
}

/**
 * 一條成語嘅最低交付標準，逐項對應本閘門嘅指標：
 * 四欄齊（否則 audit:chengyu 判 fail）＋ eraLink 接到 event
 * （否則本閘門「無 event 連結」+1，棘輪即紅）。
 */
function entryProblems(it) {
  const out = []
  for (const f of ['lemma', 'reading', 'meaningZhHant']) {
    if (typeof it[f] !== 'string' || !it[f].trim()) out.push(`缺 ${f}`)
  }
  const cite = String((it.source || {}).cite ?? '')
  if (!cite.trim()) out.push('缺 source.cite')
  else if (!/[《『]/.test(cite) && !/[A-Za-z]{3}/.test(cite)) out.push('source.cite 未帶書名或報刊名')
  const link = it.eraLink || {}
  if (link.kind !== 'event') {
    out.push(`eraLink.kind 為 ${link.kind ?? '未填'}，要接既有 event（未接 event 無法在年表顯示成語卡）`)
  } else if (!link.id) {
    out.push('eraLink.id 未填')
  } else if (typeof link.year !== 'number') {
    out.push('eraLink.year 要是數字')
  }
  return out
}

const requireId = argOf('require')
const pendingArg = process.argv.slice(2).find((a) => a === '--pending' || a.startsWith('--pending='))

if (requireId !== null) {
  if (!requireId) {
    say('用法：--require=<成語 id>')
    process.exit(2)
  }
  const hits = items.filter((it) => it.id === requireId)
  if (!hits.length) {
    say(`✗ ${requireId}：idioms.json 未收此條`)
    process.exit(1)
  }
  if (hits.length > 1) {
    say(`✗ ${requireId}：同 id 重複 ${hits.length} 筆`)
    process.exit(2)
  }
  const probs = entryProblems(hits[0])
  for (const p of probs) say(`✗ ${requireId}：${p}`)
  if (!probs.length) {
    const l = hits[0].eraLink
    say(`✓ ${requireId}｜${hits[0].lemma}｜eraLink → ${l.id}（${l.year}）`)
  }
  process.exit(probs.length ? 1 : 0)
}

if (pendingArg !== undefined) {
  const limit = Number(pendingArg.split('=')[1] ?? 20)
  const pend = items.filter((it) => (it.eraLink || {}).kind !== 'event')
  for (const it of pend.slice(0, limit)) {
    say(`${it.id}｜${it.lemma}｜eraLink=${(it.eraLink || {}).kind ?? '未填'}`)
  }
  say(`\n無 event 連結嘅條目 ${pend.length} 條${pend.length > limit ? `（列出首 ${limit} 條）` : ''}`)
  process.exit(0)
}

const century = {}
let noEvent = 0
let undateable = 0
for (const it of items) {
  const link = it.eraLink || {}
  if (link.kind !== 'event') noEvent += 1
  let y = null
  if (link.kind === 'year' && typeof link.year === 'number') y = link.year
  else if (typeof link.year === 'number') y = link.year
  if (y == null) {
    undateable += 1
    continue
  }
  const c = centuryOf(y)
  century[c] = (century[c] || 0) + 1
}
const centuryCount = century
const SCOPE = []
for (let c = -700; c <= 2000; c += 100) SCOPE.push(c)

const missing = SCOPE.filter((c) => !centuryCount[c])
const thin = SCOPE.filter((c) => centuryCount[c] && centuryCount[c] < TARGET_PER_CENTURY)
// 缺口總數：每個世紀距離目標還欠幾多條。單一數字、嚴格單調——
// 唔會似 missing/thin 咁因為「空白→薄弱」嘅正常流入而誤報惡化
// （2026-11-09 實證：補咗 8 條之後空白 10→6、薄弱 12→15，coverage 明明改善）。
const shortage = SCOPE.reduce((sum, c) => sum + Math.max(0, TARGET_PER_CENTURY - (centuryCount[c] || 0)), 0)

if (process.argv.includes('--selftest')) {
  const probe = (name, data, want) => {
    const r = evaluate(data)
    const ok = r.missing > 0
    console.log(`  ${ok === want ? '✓' : '✗'} ${name} → missingCentury=${r.missing}（期望${want ? '有缺口' : '無缺口'}）`)
    return ok === want
  }
  let bad = 0
  if (!probe('只有 1 個世紀有資料', [{ eraLink: { kind: 'year', year: 200 } }], true)) bad++
  if (!probe('每世紀都填滿則無缺口', (() => { const a = []; for (let c = -700; c <= 2000; c += 100) for (let i = 0; i < 3; i++) a.push({ eraLink: { kind: 'year', year: c + (c < 0 ? -50 : 50) } }); return a })(), false)) bad++
  // 逐條斷言嘅成對探針：合格嘅唔准咬（否則代理永远做唔綠），缺嘢嘅一定要咬。
  const GOOD = {
    lemma: '破釜沉舟',
    reading: 'pò fǔ chén zhōu',
    meaningZhHant: '比喻下決心背水一戰。',
    source: { cite: '《史記·項羽本紀》' },
    eraLink: { kind: 'event', id: 'juliu', year: -207 },
  }
  const eprobe = (name, entry, wantProblems) => {
    const n = entryProblems(entry).length
    const ok = (n > 0) === wantProblems
    console.log(`  ${ok ? '✓' : '✗'} ${name} → 問題 ${n} 項（期望${wantProblems ? '要咬' : '唔准咬'}）`)
    return ok
  }
  if (!eprobe('完整條目', GOOD, false)) bad++
  if (!eprobe('冇 eraLink', { ...GOOD, eraLink: undefined }, true)) bad++
  if (!eprobe('eraLink 只接 year（年表顯示唔到）', { ...GOOD, eraLink: { kind: 'year', year: -207 } }, true)) bad++
  if (!eprobe('eraLink 冇 year', { ...GOOD, eraLink: { kind: 'event', id: 'juliu' } }, true)) bad++
  if (!eprobe('冇出處', { ...GOOD, source: {} }, true)) bad++
  if (!eprobe('出處冇書名', { ...GOOD, source: { cite: '史籍所載' } }, true)) bad++
  if (!eprobe('冇釋義', { ...GOOD, meaningZhHant: '  ' }, true)) bad++
  console.log(bad ? `✗ selftest ${bad} 項失敗` : '✓ 覆蓋偵測有牙')
  process.exit(bad ? 1 : 0)
}

function evaluate(list) {
  const cent = {}
  for (const it of list) {
    const y = (it.eraLink || {}).year
    if (typeof y !== 'number') continue
    const c = centuryOf(y)
    cent[c] = (cent[c] || 0) + 1
  }
  return {
    missing: SCOPE.filter((c) => !cent[c]).length,
    thin: SCOPE.filter((c) => cent[c] && cent[c] < TARGET_PER_CENTURY).length,
  }
}

const out = {
  total: items.length,
  missingCentury: missing.length,
  thinCentury: thin.length,
  shortage,
  noEventLink: noEvent,
  undateable,
  missingList: missing,
}

if (process.argv.includes('--json')) {
  console.log(JSON.stringify(out, null, 2))
} else {
  console.log('=== 成語覆蓋率（audit:chengyu 的 fail 0 掩住的部分）===')
  console.log(`  條目 ${items.length}｜目標：每個世紀至少 ${TARGET_PER_CENTURY} 條`)
  console.log(`  完全空白世紀 ${missing.length}｜不足 ${TARGET_PER_CENTURY} 條嘅世紀 ${thin.length}`)
  console.log(`  未能定年嘅條目 ${undateable}｜eraLink 未接 event 者 ${noEvent}（呢啲無法喺年表顯示成語卡）`)
  console.log(`  空白世紀：${missing.map((c) => (c < 0 ? `前${-c}` : c) + 's').join(' ')}`)
  console.log(`\naudit:chengyu-coverage — 空白世紀 ${missing.length}｜薄弱世紀 ${thin.length}｜缺口總數 ${shortage}｜無 event 連結 ${noEvent}`)
}
