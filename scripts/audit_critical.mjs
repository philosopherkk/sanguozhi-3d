#!/usr/bin/env node
/**
 * audit_critical.mjs — 「關鍵事變」盤點閘門：邊啲年改變時代／地圖政權，邊啲年冇卡。
 *
 * KK 定義（見 src/types/data.ts）：導致時代改變、令地圖上一個政權出現／消失、
 * 或令整體權力格局改變（政治轉折）嘅事件。準則唔寫死年份，全部讀自資料本身：
 *   1. pack 嘅 ticks／keyYears／territoryByYear（換圖年）
 *   2. snapshots 或 territoryByYear 相鄰幀嘅政權集合差分（首次出現／最後消失）
 *      · 中國槽 extensions 係 identifier → 去 realmRanges／warlordRanges 拆政權名
 *      · 日本槽／平安／幕末嘅 paint 幀用 F.x 或字面政權名
 *   3. factions[].activeFrom／activeTo（政權興亡登記）
 *   4. 時代起點 yearMin／終點 yearMax（pack 欄；獨立槽讀 state 嘅 YEAR_MIN／MAX）
 * 判定：
 *   界線標記 = 時代終點年；以及落在最後一個換圖年（含）之後嘅「政權退出」——
 *              例如古墳 537、飛鳥 709、奈良 793、明治 2026，屬時代界線，唔算缺口。
 *   缺口 = 連事件卡都冇，而且唔淨係界線原因。
 *   未標 = 有卡，但沒有一張是 critical: true，而且尚未裁定
 *          （周、秦漢的舊型別沒有此欄，略過）。
 *   已裁 = 該年任一卡寫了 critical: false，或 note 含明確裁定
 *          （不標 critical、不另標 critical、不標關鍵、非關鍵事變、
 *          不設 critical、已裁…不標）。note 若以加號串接多段字串，
 *          各段一併計入。已裁不進 --todo，也不計入摘要的未標數。
 *          --era --year 仍只認 critical: true，已裁而未標 true 的年照舊未達標。
 * 手法同其他 scripts/audit_*.mjs：淨掃字串（跳過字串與註解），唔 import TS。
 *
 * 用法：node scripts/audit_critical.mjs [--md 輸出.md] [--era 關鍵字] [--strict]
 *       --md 只重寫第一節；檔案已有「## 第二節：政治轉折年」時原樣保留該節。
 *       --era 關鍵字 只盤點名稱含關鍵字的槽（找不到即 exit 2，避免打錯時代名假綠）；
 *                搭配 --year 4 則驗收「該年有卡且已標 critical: true」，未達標 exit 1，
 *                給計畫單逐條驗收用（`--era` 與 `--md` 互斥，怕部分輸出打爛整份報告）。
 *       --cards 傾所有事件卡（槽<TAB>年<TAB>標題<TAB>critical），俾第二節對帳。
  *       --todo N 列出前 N 項待辦（缺口先、未標其次，附原因與檔案路徑）；
  *                --start K 分頁。給 agent-queue.mjs 同關鍵事變代理用。
 *       HF_ROOT=… 指住任何 checkout／worktree 跑（默認用腳本自身所在嘅倉）
 * 輸出（gate-ci 錨定 summary 行，唔好改格式）：
 *   <槽名>｜關鍵年 n｜有卡 n｜缺口 n｜未標 n｜界線 年…
 *   audit:critical — n 槽｜關鍵年 n｜有卡 n｜缺口 n｜未標 n｜界線 n
 */
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const ROOT = process.env.HF_ROOT || join(import.meta.dirname, '..')
const SRC = join(ROOT, 'src')
const CJK = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u
const unresolved = new Set()

/* ---------- 掃字串：跳過 '...' "..." `...`、// 與 /* 註解 ---------- */
function nextCode(s, i) {
  const c = s[i]
  if (c === '"' || c === "'" || c === '`') return skipString(s, i)
  if (c === '/' && s[i + 1] === '/') {
    i += 2
    while (i < s.length && s[i] !== '\n') i++
    return i
  }
  if (c === '/' && s[i + 1] === '*') {
    i += 2
    while (i < s.length && !(s[i] === '*' && s[i + 1] === '/')) i++
    return i + 2
  }
  return i + 1
}
function skipString(s, i) {
  const q = s[i]
  i++
  while (i < s.length) {
    if (s[i] === '\\') {
      i += 2
      continue
    }
    if (s[i] === q) return i + 1
    i++
  }
  return i
}
/** 由 `open`（指向 { 或 [）掃到平衡結束，返 { body, end } */
function balance(s, open) {
  let i = open
  let d = 0
  while (i < s.length) {
    const c = s[i]
    if (c === '"' || c === "'" || c === '`' ||
      (c === '/' && (s[i + 1] === '/' || s[i + 1] === '*'))) {
      i = nextCode(s, i)
      continue
    }
    if (c === '{' || c === '[') d++
    if (c === '}' || c === ']') {
      d--
      if (d === 0) return { body: s.slice(open + 1, i), end: i + 1 }
    }
    i++
  }
  return { body: s.slice(open + 1), end: s.length }
}
/** 深度 0 嘅 `{...}` 物件逐個掃出 */
function scanObjects(s) {
  const out = []
  let i = 0
  let d = 0
  while (i < s.length) {
    const c = s[i]
    if (c === '"' || c === "'" || c === '`' ||
      (c === '/' && (s[i + 1] === '/' || s[i + 1] === '*'))) {
      i = nextCode(s, i)
      continue
    }
    if (c === '{') {
      if (d === 0) {
        const { body, end } = balance(s, i)
        out.push(body)
        i = end
        continue
      }
      d++
    } else if (c === '}') d--
    i++
  }
  return out
}
/** 搵 `key:` 右邊嘅起點；冇就 -1 */
function rhsStart(body, key) {
  let i = 0
  while (i < body.length) {
    const c = body[i]
    if (c === '"' || c === "'" || c === '`' ||
      (c === '/' && (body[i + 1] === '/' || body[i + 1] === '*'))) {
      i = nextCode(body, i)
      continue
    }
    const m = new RegExp('^' + key + '\\s*:').exec(body.slice(i))
    if (m) return i + m[0].length
    i++
  }
  return -1
}
/** 一個 key 嘅字面值（字串／數字／true／false／identifier） */
function literal(body, key) {
  const j = rhsStart(body, key)
  if (j < 0) return undefined
  let k = j
  while (k < body.length && /\s/.test(body[k])) k++
  const c = body[k]
  if (c === '"' || c === "'" || c === '`') {
    const end = skipString(body, k)
    return body.slice(k + 1, end - 1)
  }
  const m = /^(-?\d+(?:\.\d+)?|true|false|null|[A-Za-z_$][\w$]*)/.exec(body.slice(k))
  return m ? m[1] : undefined
}
/** 跳過型別注釋，搵到 `=` 嘅位置（避開 `==`、`=>`） */
function assignEq(text, from) {
  let i = from
  while (i < text.length) {
    const c = text[i]
    if (c === '"' || c === "'" || c === '`' ||
      (c === '/' && (text[i + 1] === '/' || text[i + 1] === '*'))) {
      i = nextCode(text, i)
      continue
    }
    if (c === '=' && text[i + 1] !== '=' && text[i + 1] !== '>') return i
    i++
  }
  return -1
}
/** 由 `const NAME` 嘅名字末端跳到值嘅起點 */
function valueStart(text, from) {
  const eq = assignEq(text, from)
  if (eq < 0) return -1
  let i = eq + 1
  while (i < text.length && /\s/.test(text[i])) i++
  return i
}

/* ---------- 跨檔 const 索引（SENGOKU_KEY_YEARS 呢啲係 import 過嚟嘅） ---------- */
const texts = new Map()
function readAbs(p) {
  if (!texts.has(p)) texts.set(p, readFileSync(p, 'utf8'))
  return texts.get(p)
}
function tsFiles(dir) {
  const out = []
  for (const ent of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, ent.name)
    if (ent.isDirectory()) out.push(...tsFiles(p))
    else if (/\.tsx?$/.test(ent.name)) out.push(p)
  }
  return out
}
let constIdx = null
function constHits(name) {
  if (!constIdx) {
    constIdx = new Map()
    for (const p of tsFiles(SRC)) {
      const t = readAbs(p)
      for (const m of t.matchAll(/(?:const|let)\s+([A-Za-z_$][\w$]*)/g)) {
        const at = m.index + m[0].length
        if (!constIdx.has(m[1])) constIdx.set(m[1], [])
        constIdx.get(m[1]).push({ p, at })
      }
    }
  }
  return constIdx.get(name) || []
}
/**
 * 值體解析：開頭係 open 就取平衡體；「fn(…)」呢啲 helper（hold／cover）攞參數體；
 * identifier 就跨檔跟落去（AZUCHI_YEARS → SENGOKU_KEY_YEARS、QING_1860 → QING_1750）。
 */
function valueBodyAt(text, vs, open, depth = 0) {
  if (vs < 0 || vs >= text.length) return null
  if (text[vs] === open) return balance(text, vs).body
  const call = /^([A-Za-z_$][\w$]*)\s*\(/.exec(text.slice(vs))
  if (call) return balance(text, vs + call[0].lastIndexOf('(')).body
  if (depth > 3) return null
  const ident = /^([A-Za-z_$][\w$]*)/.exec(text.slice(vs))
  if (!ident) return null
  for (const hit of constHits(ident[1])) {
    const t = readAbs(hit.p)
    const vs2 = valueStart(t, hit.at)
    if (t[vs2] === '(') continue // 函數（cover／paint 呢啲 helper），唔係資料
    const r = valueBodyAt(t, vs2, open, depth + 1)
    if (r !== null) return r
  }
  unresolved.add(ident[1])
  return null
}
/** 一個 const 嘅值體（值本身可以係另一個 const 嘅別名） */
function constBody(name, open) {
  for (const hit of constHits(name)) {
    const t = readAbs(hit.p)
    const r = valueBodyAt(t, valueStart(t, hit.at), open, 1)
    if (r !== null) return r
  }
  return null
}
/** 同檔嘅 `const NAME = {`／`= [`（events 之類用 shorthand 嘅槽）。
 * 一定要用 valueStart 跳過型別注釋：`NAME: Record<…> = {` 嗰個冒號唔係 key。 */
function localConst(text, name, open) {
  for (const m of text.matchAll(new RegExp('(?:const|let)\\s+' + name + '\\b', 'g'))) {
    const vs = valueStart(text, m.index + m[0].length)
    if (vs > 0 && text[vs] === open) return balance(text, vs).body
  }
  return null
}
/** 頂層 const：先讀同檔（跳過型別注釋），值係 identifier 先跨檔跟 */
function constTop(text, name, open) {
  return localConst(text, name, open) ?? constBody(name, open)
}
/** `key: [..]`／`key: {..}`／`key: IDENT`／`key: fn(…)` → 值體或 null */
function valueFor(body, key, open) {
  const j = rhsStart(body, key)
  if (j < 0) return null
  let k = j
  while (k < body.length && /\s/.test(body[k])) k++
  return valueBodyAt(body, k, open)
}
/** 深度 0 嘅整數列表（keyYears），`...IDENT` 會展開 */
function numberList(body) {
  const out = []
  let i = 0
  let d = 0
  while (i < body.length) {
    const c = body[i]
    if (c === '"' || c === "'" || c === '`' ||
      (c === '/' && (body[i + 1] === '/' || body[i + 1] === '*'))) {
      i = nextCode(body, i)
      continue
    }
    if (c === '{' || c === '[') {
      d++
      i++
      continue
    }
    if (c === '}' || c === ']') {
      d--
      i++
      continue
    }
    if (d === 0) {
      const sp = /^\.\.\.\s*([A-Za-z_$][\w$]*)/.exec(body.slice(i))
      if (sp) {
        const r = constBody(sp[1], '[')
        if (r === null) unresolved.add(sp[1])
        else out.push(...numberList(r))
        i += sp[0].length
        continue
      }
      const m = /^(-?\d+)(?![\w.])/.exec(body.slice(i))
      if (m) {
        out.push(Number(m[1]))
        i += m[0].length
        continue
      }
    }
    i++
  }
  return out
}
/** 深度 0 嘅 `250: …`／`-221: …` 條目 → [{ year, text }] */
function keyedEntries(body) {
  const marks = []
  let i = 0
  let d = 0
  let lastSig = ''
  while (i < body.length) {
    const c = body[i]
    if (c === '"' || c === "'" || c === '`' ||
      (c === '/' && (body[i + 1] === '/' || body[i + 1] === '*'))) {
      i = nextCode(body, i)
      continue
    }
    if (c === '{' || c === '[') {
      d++
      lastSig = c
      i++
      continue
    }
    if (c === '}' || c === ']') {
      d--
      lastSig = c
      i++
      continue
    }
    if (d === 0 && /[{,]/.test(lastSig)) {
      const m = /^(-?\d+)\s*:/.exec(body.slice(i))
      if (m) {
        marks.push({ year: Number(m[1]), at: i, end: i + m[0].length })
        lastSig = ':'
        i += m[0].length
        continue
      }
    }
    if (!/\s/.test(c)) lastSig = c
    i++
  }
  const out = []
  for (let k = 0; k < marks.length; k++) {
    const stop = k + 1 < marks.length ? marks[k + 1].at : body.length
    out.push({ year: marks[k].year, text: body.slice(marks[k].end, stop) })
  }
  return out
}
/** 幀體入面嘅政權名：CJK 字面值 ＋ F.xxx（檔頭 `const F = { k: '名' }`） */
function frameFactions(text, fmap) {
  const set = new Set()
  for (const m of text.matchAll(/'([^'\\\n]+)'|"([^"\\\n]+)"/g)) {
    const s = m[1] ?? m[2]
    if (CJK.test(s)) set.add(s)
  }
  for (const m of text.matchAll(/\bF\.([A-Za-z_$][\w$]*)/g)) {
    const n = fmap.get(m[1])
    if (n) set.add(n)
  }
  return set
}
function fConst(fileText) {
  const m = new Map()
  const body = localConst(fileText, 'F', '{')
  if (!body) return m
  for (const mm of body.matchAll(/([A-Za-z_$][\w$]*)\s*:\s*'([^']+)'/g)) m.set(mm[1], mm[2])
  return m
}
/** 一段 ranges／control 文字入面嘅政權名（含 identifier 展開，深 2 層封頂） */
function rangeFactions(refs, depth = 0) {
  const set = new Set()
  for (const c of refs.matchAll(/cover\(\s*'([^']+)'/g)) set.add(c[1])
  for (const c of refs.matchAll(/'([^'\\\n]+)'|"([^"\\\n]+)"/g)) {
    const s = c[1] ?? c[2]
    if (CJK.test(s)) set.add(s)
  }
  if (depth >= 2) return set
  for (const m of refs.matchAll(/[A-Za-z_$][\w$]*/g)) {
    const body = constBody(m[0], '[')
    if (body === null) continue
    for (const c of rangeFactions(body, depth + 1)) set.add(c)
  }
  return set
}

/* ---------- 事件卡 ---------- */
/**
 * note 裡的裁定句。只認明確決定，避免正文裡的「未標」二字誤傷。
 * 已對 74 條舊待辦抽樣：各卡不是 critical: false，就是 note 含下列句式。
 */
const CRITICAL_NOTE_RE =
  /不(?:另|必)?標\s*critical|不標關鍵|非關鍵事變|不設\s*critical|已裁[^\n]*不標/
function noteAdjudicates(note) {
  return typeof note === 'string' && CRITICAL_NOTE_RE.test(note)
}
/** 跳過空白與註解，停在下一個實字 */
function skipGap(body, k) {
  for (;;) {
    while (k < body.length && /\s/.test(body[k])) k++
    if (body[k] === '/' && (body[k + 1] === '/' || body[k + 1] === '*')) {
      k = nextCode(body, k)
      continue
    }
    return k
  }
}
/**
 * 取出 note 的全文。許多卡把裁定句放在 `'…' + '不標 critical'` 的後段，
 * 只讀第一段會把已裁的年誤報為未標。
 */
function noteText(body) {
  const j = rhsStart(body, 'note')
  if (j < 0) return ''
  let k = skipGap(body, j)
  const parts = []
  for (;;) {
    const c = body[k]
    if (c !== '"' && c !== "'" && c !== '`') break
    const end = skipString(body, k)
    parts.push(body.slice(k + 1, end - 1))
    k = skipGap(body, end)
    if (body[k] !== '+') break
    k = skipGap(body, k + 1)
  }
  return parts.join('')
}
/**
 * 掃一個陣列體入面嘅事件卡：要有 year: 同 title:（快照／幾何／路線體冇 title）。
 * 去重靠 year＋title。flagged=false 俾冇 critical 欄嘅舊 interface（周／秦漢）用。
 */
function scanEvents(body, flagged = true) {
  const out = []
  const seen = new Set()
  if (!body) return out
  for (const b of scanObjects(body)) {
    const year = Number(literal(b, 'year'))
    if (!Number.isFinite(year)) continue
    const title = literal(b, 'title')
    if (!title) continue
    const key = `${year}|${title}`
    if (seen.has(key)) continue
    seen.add(key)
    // 一併取出 id：packSlot 以 events 的 id 與 depthEvents() 去重，此前未寫
    // 本欄，該集合恆為 {undefined}，去重等於無效，重複條目會被重計。
    const critLit = literal(b, 'critical')
    const note = noteText(b)
    const critState =
      critLit === 'true' ? 'true' : critLit === 'false' ? 'false' : 'absent'
    out.push({
      year,
      id: literal(b, 'id'),
      title,
      critical: critState === 'true',
      note,
      adjudicated: critState === 'false' || noteAdjudicates(note),
      flagged,
    })
  }
  return out
}
/** JSON 檔（三國／戰國 timeline.json）嘅卡 */
function jsonEvents(arr) {
  const out = []
  const seen = new Set()
  for (const it of arr || []) {
    if (!it || typeof it !== 'object') continue
    if (!Number.isFinite(it.year) || typeof it.title !== 'string') continue
    const key = `${it.year}|${it.title}`
    if (seen.has(key)) continue
    seen.add(key)
    const critState =
      it.critical === true ? 'true' : it.critical === false ? 'false' : 'absent'
    const note = typeof it.note === 'string' ? it.note : ''
    out.push({
      year: it.year,
      id: it.id,
      title: it.title,
      critical: critState === 'true',
      note,
      adjudicated: critState === 'false' || noteAdjudicates(note),
    })
  }
  return out
}

/* ---------- 讀檔 ---------- */
function read(rel) {
  const p = join(SRC, rel)
  return existsSync(p) ? readFileSync(p, 'utf8') : ''
}
function readJson(rel) {
  const p = join(SRC, rel)
  return existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')) : null
}

/* ---------- 槽 ---------- */
const slots = []
function mark(map, year, reason) {
  if (!Number.isFinite(year)) return
  if (!map.has(year)) map.set(year, new Set())
  map.get(year).add(reason)
}
/** 相鄰幀嘅政權集合差分：首次出現／最後消失（換色唔算） */
function frameDiffYears(rows) {
  const out = new Map()
  rows.sort((a, b) => a.year - b.year)
  let prev = null
  for (const row of rows) {
    if (prev && row.year !== prev.year) {
      for (const n of row.set) if (!prev.set.has(n)) mark(out, row.year, `政權出現:${n}`)
      for (const n of prev.set) if (!row.set.has(n)) mark(out, row.year, `政權退出:${n}`)
    }
    prev = row
  }
  return out
}
/** factions 陣體 → [{ id, name, af, at }] */
function factionRows(body, fmap = new Map()) {
  const rows = []
  for (const b of scanObjects(body || '')) {
    let name = literal(b, 'name')
    if (name === 'F') {
      const j = rhsStart(b, 'name')
      const fm = j >= 0 ? /^\s*F\.([A-Za-z_$][\w$]*)/.exec(b.slice(j)) : null
      if (fm && fmap.has(fm[1])) name = fmap.get(fm[1])
    }
    let id = literal(b, 'id')
    if (id === 'F') {
      const j = rhsStart(b, 'id')
      const fm = j >= 0 ? /^\s*F\.([A-Za-z_$][\w$]*)/.exec(b.slice(j)) : null
      if (fm && fmap.has(fm[1])) id = fmap.get(fm[1])
    }
    const af = literal(b, 'activeFrom')
    const at = literal(b, 'activeTo')
    if (!name || (af === undefined && at === undefined)) continue
    rows.push({ id, name, af: Number(af), at: Number(at) })
  }
  return rows
}

/** 一個 pack 槽（中國 EraPack／日本 JapanDeepDivePack 通用） */
/* `depth.ts` 嘅補深條目喺 UI 同 pack 事件一齊渲染（ImperialTimeline 把它
 * 哋串埋一齊），所以佢哋都算「有卡」；同 id 時保留 pack 嗰條 —— UI 都係
 * 以 id 去重、先出現者勝。唔計呢啲條目會將「已有短卡」嘅年誤報為缺口。 */
let depthByPack = null
function depthEvents(packId) {
  if (depthByPack === null) {
    depthByPack = new Map()
    const text = read('imperial/data/depth.ts')
    const body = text ? localConst(text, 'DEPTH_EVENTS', '{') : null
    if (body) {
      for (const m of body.matchAll(/^  ([A-Za-z]+): \[/gm)) {
        const arr = balance(body, m.index + m[0].length - 1).body
        const list = []
        for (const e of arr.matchAll(/\bev\(\s*'([^']+)'\s*,\s*(-?\d+)/g)) {
          // 補深條目沒有 critical 欄，不可把寫死的 false 當成已裁定。
          list.push({
            id: e[1],
            year: Number(e[2]),
            critical: false,
            adjudicated: false,
          })
        }
        depthByPack.set(m[1], list)
      }
    }
  }
  return depthByPack.get(packId) || []
}

function packSlot(label, dir, file) {
  const text = read(join(dir, file))
  if (!text) return
  const m = /export const \w+: \w+Pack = \{/.exec(text)
  if (!m) return
  const packBody = balance(text, text.indexOf('{', m.index)).body
  const yMin = Number(literal(packBody, 'yearMin'))
  const yMax = Number(literal(packBody, 'yearMax'))
  const crit = new Map()
  const mapYears = []

  const ticks = valueFor(packBody, 'ticks', '[')
  if (ticks !== null) {
    for (const mm of ticks.matchAll(/\byear:\s*(-?\d+)/g)) mark(crit, Number(mm[1]), 'tick')
  }
  const keyYears = valueFor(packBody, 'keyYears', '[')
  if (keyYears !== null) for (const y of numberList(keyYears)) mark(crit, y, 'keyYear')

  const fmap = fConst(text)
  const facBody = valueFor(packBody, 'factions', '[')
  const idName = new Map()
  for (const f of factionRows(facBody, fmap)) {
    if (f.id) idName.set(f.id, f.name)
    mark(crit, f.af, `政權出現:${f.name}`)
    mark(crit, f.at, `政權退出:${f.name}`)
  }

  // snapshots（中國槽）：extensions 指向 realmRanges 嗰啲 FactionRange[]，冇就先讀 control
  const reg = extRegistry()
  const snaps = valueFor(packBody, 'snapshots', '[')
  if (snaps !== null) {
    const rows = []
    for (const b of scanObjects(snaps)) {
      const y = Number(literal(b, 'year'))
      if (!Number.isFinite(y)) continue
      const set = new Set()
      const er = literal(b, 'extensions')
      if (er && reg.has(er)) {
        for (const n of reg.get(er)) set.add(n)
      } else if (er !== undefined && !/^(null|undefined)$/.test(er)) {
        unresolved.add(er)
      } else {
        const ctl = valueFor(b, 'control', '{')
        if (ctl !== null) {
          for (const c of ctl.matchAll(/:\s*'([^']+)'/g)) {
            const v = c[1]
            if (CJK.test(v)) set.add(idName.get(v) || v)
          }
        }
      }
      if (!set.size) continue
      rows.push({ year: y, set })
      mapYears.push(y)
    }
    for (const [y, rs] of frameDiffYears(rows)) for (const r of rs) mark(crit, y, r)
  }

  // territoryByYear（日本槽為主）：numeric key 幀 → 政權集合差分
  const tbyBody = valueFor(packBody, 'territoryByYear', '{') ||
    localConst(text, 'territoryByYear', '{')
  if (tbyBody !== null) {
    const rows = []
    for (const e of keyedEntries(tbyBody)) {
      const set = frameFactions(e.text, fmap)
      if (!set.size) continue
      rows.push({ year: e.year, set })
      mapYears.push(e.year)
    }
    for (const [y, rs] of frameDiffYears(rows)) for (const r of rs) mark(crit, y, r)
  }

  const ev = valueFor(packBody, 'events', '[') || localConst(text, 'events', '[')
  const events = scanEvents(ev)
  const packId = /export const \w+: \w+Pack = \{\s*id:\s*'([^']+)'/.exec(text)?.[1]
  const known = new Set(events.map((e) => e.id))
  for (const d of depthEvents(packId)) if (!known.has(d.id)) events.push(d)
  slots.push({
    name: label,
    file: `src/${join(dir, file)}`,
    yearMin: yMin,
    yearMax: yMax,
    lastMapYear: mapYears.length ? Math.max(...mapYears) : null,
    crit,
    events,
  })
  mark(crit, yMin, '時代起點')
  mark(crit, yMax, '時代終點')
}

/* extensions identifier → 政權名集合（realmRanges／warlordRanges）。
 * 用 valueStart 先至唔會俾 `: FactionRange[]` 入面嘅中括號呃到。 */
const EXT_FILES = ['imperial/data/realmRanges.ts', 'imperial/data/warlordRanges.ts']
let extReg = null
function extRegistry() {
  if (extReg) return extReg
  extReg = new Map()
  for (const f of EXT_FILES) {
    const text = read(f)
    const alias = new Map()
    for (const m of text.matchAll(/(?:const|let)\s+([A-Za-z_$][\w$]*)/g)) {
      const vs = valueStart(text, m.index + m[0].length)
      if (vs < 0) continue
      if (text[vs] === '[') {
        const names = new Set()
        for (const c of balance(text, vs).body.matchAll(/cover\(\s*'([^']+)'/g)) names.add(c[1])
        if (names.size) extReg.set(m[1], names)
        continue
      }
      // QING_1860 = QING_1750 呢啲別名：第二輪先補到
      const id = /^[A-Za-z_$][\w$]*/.exec(text.slice(vs))
      if (id && id[0] !== m[1]) alias.set(m[1], id[0])
    }
    for (const [name, target] of alias) {
      if (extReg.has(name)) continue
      let cur = extReg.get(target)
      let hops = 0
      while (!cur && hops++ < 3) cur = extReg.get(alias.get(target) || '')
      if (cur) extReg.set(name, cur)
    }
  }
  return extReg
}

for (const [label, file] of [
  ['兩晉', 'jinPack.ts'],
  ['南北朝', 'nanbeiPack.ts'],
  ['隋', 'suiPack.ts'],
  ['唐', 'tangPack.ts'],
  ['五代', 'wudaiPack.ts'],
  ['遼宋', 'liaosongPack.ts'],
  ['元明清', 'yuanMingQingPack.ts'],
  ['中華民國', 'minguoPack.ts'],
  ['國共內戰', 'civilWarPack.ts'],
  ['新中國', 'prcPack.ts'],
]) packSlot(label, 'imperial/data', file)

for (const [label, file] of [
  ['古墳', 'kofunPack.ts'],
  ['飛鳥', 'asukaPack.ts'],
  ['奈良', 'naraPack.ts'],
  ['鎌倉', 'kamakuraPack.ts'],
  ['室町', 'muromachiPack.ts'],
  ['安土桃山', 'azuchiPack.ts'],
  ['江戶', 'edoPack.ts'],
  ['明治大正昭和', 'modernJapanPack.ts'],
]) packSlot(label, 'japanEras/packs', file)

/* 十一國深究包（韓國、泰國、越南、馬來西亞、菲律賓、印尼、印度、緬甸、柬埔寨、新加坡、蒙古）：
 * 同日本深究包同一個 `JapanDeepDivePack`
 * shape，`packSlot` 靠 `yearMin`／`yearMax`／`ticks`／`keyYears`／`territoryByYear`／`events`
 * 就食到，唔使另寫一條路。標籤一律「國家·時期」，報告先分得出邊個國家。 */
for (const [label, dir, file] of [
  ['韓國·古朝鮮三國', 'countries/korea', 'koancientPack.ts'],
  ['韓國·高麗', 'countries/korea', 'kogoryeoPack.ts'],
  ['韓國·朝鮮', 'countries/korea', 'kojoseonPack.ts'],
  ['韓國·近代', 'countries/korea', 'komodernPack.ts'],
  ['泰國·素可泰', 'countries/thailand', 'thsukhothaiPack.ts'],
  ['泰國·大城', 'countries/thailand', 'thayutthayaPack.ts'],
  ['泰國·曼谷', 'countries/thailand', 'thchakriPack.ts'],
  ['泰國·現代', 'countries/thailand', 'thmodernPack.ts'],
  ['越南·北屬自主', 'countries/vietnam', 'vnnorthPack.ts'],
  ['越南·李陳黎', 'countries/vietnam', 'vndynastyPack.ts'],
  ['越南·阮朝法屬', 'countries/vietnam', 'vnnguyenPack.ts'],
  ['越南·現代', 'countries/vietnam', 'vnmodernPack.ts'],
  ['馬來西亞·馬六甲', 'countries/malaysia', 'mymalaccaPack.ts'],
  ['馬來西亞·列強英屬', 'countries/malaysia', 'mycolonialPack.ts'],
  ['馬來西亞·獨立建國', 'countries/malaysia', 'mymerdekaPack.ts'],
  ['馬來西亞·現代', 'countries/malaysia', 'mymodernPack.ts'],
  ['菲律賓·西班牙治下', 'countries/philippines', 'phspanishPack.ts'],
  ['菲律賓·革命與自治', 'countries/philippines', 'phrevolutionPack.ts'],
  ['菲律賓·抵抗與復島', 'countries/philippines', 'phwarPack.ts'],
  ['菲律賓·共和國與戒嚴', 'countries/philippines', 'phmodernPack.ts'],
  ['印尼·王國時代', 'countries/indonesia', 'idkingdomsPack.ts'],
  ['印尼·荷屬時代', 'countries/indonesia', 'iddutchPack.ts'],
  ['印尼·獨立時代', 'countries/indonesia', 'idindependencePack.ts'],
  ['印尼·現代時代', 'countries/indonesia', 'idmodernPack.ts'],
  ['印度·古代帝國', 'countries/india', 'inancientPack.ts'],
  ['印度·德里蘇丹國與蒙兀兒', 'countries/india', 'inmughalPack.ts'],
  ['印度·英屬印度', 'countries/india', 'inbritishPack.ts'],
  ['印度·獨立與當代', 'countries/india', 'inmodernPack.ts'],
  ['緬甸·蒲甘王朝', 'countries/myanmar', 'mmpaganPack.ts'],
  ['緬甸·東吁王朝', 'countries/myanmar', 'mmtoungooPack.ts'],
  ['緬甸·貢榜王朝', 'countries/myanmar', 'mmkonbaungPack.ts'],
  ['緬甸·現代', 'countries/myanmar', 'mmmodernPack.ts'],
  ['柬埔寨·扶南與真臘', 'countries/cambodia', 'khfunanPack.ts'],
  ['柬埔寨·吳哥極盛', 'countries/cambodia', 'khangkorPack.ts'],
  ['柬埔寨·洛韋與保護國', 'countries/cambodia', 'khpostangkorPack.ts'],
  ['柬埔寨·現代', 'countries/cambodia', 'khmodernPack.ts'],
  ['新加坡·淡馬錫與柔佛', 'countries/singapore', 'sgtemasekPack.ts'],
  ['新加坡·開埠與海峽殖民地', 'countries/singapore', 'sgstraitsPack.ts'],
  ['新加坡·昭南淪陷與自治', 'countries/singapore', 'sgww2Pack.ts'],
  ['新加坡·獨立與現代化', 'countries/singapore', 'sgrepublicPack.ts'],
  ['蒙古·匈奴突厥與草原諸部', 'countries/mongolia', 'mnsteppePack.ts'],
  ['蒙古·大蒙古國', 'countries/mongolia', 'mnempirePack.ts'],
  ['蒙古·北元與喀爾喀', 'countries/mongolia', 'mnnorthernPack.ts'],
  ['蒙古·獨立與民主轉型', 'countries/mongolia', 'mnmodernPack.ts'],
  ['埃及·古王國至新王國', 'countries/egypt', 'egpharaonicPack.ts'],
  ['埃及·托勒密與羅馬埃及', 'countries/egypt', 'egptolemaicPack.ts'],
  ['埃及·法蒂瑪、馬穆魯克與奧斯曼', 'countries/egypt', 'egislamicPack.ts'],
  ['埃及·現代化與共和國', 'countries/egypt', 'egmodernPack.ts'],
  ['伊朗·阿契美尼德與薩珊波斯', 'countries/iran', 'irpersiaPack.ts'],
  ['伊朗·伊斯蘭化與伊兒汗時代', 'countries/iran', 'irislamicPack.ts'],
  ['伊朗·薩非王朝至立憲革命', 'countries/iran', 'irsafavidPack.ts'],
  ['伊朗·巴列維與伊斯蘭共和國', 'countries/iran', 'irmodernPack.ts'],
  ['伊拉克·蘇美爾、巴比倫與亞述', 'countries/iraq', 'iqmesopotamiaPack.ts'],
  ['伊拉克·阿拔斯哈里發與巴格達', 'countries/iraq', 'iqabbasidPack.ts'],
  ['伊拉克·伊兒汗至奧斯曼兩河', 'countries/iraq', 'iqottomanPack.ts'],
  ['伊拉克·王國獨立與現代共和國', 'countries/iraq', 'iqmodernPack.ts'],
  ['土耳其·赫梯、安納托利亞與拜占庭', 'countries/turkey', 'trancientPack.ts'],
  ['土耳其·塞爾柱魯姆與奧斯曼崛起', 'countries/turkey', 'trseljukPack.ts'],
  ['土耳其·奧斯曼帝國盛衰', 'countries/turkey', 'trottomanPack.ts'],
  ['土耳其·土耳其共和國', 'countries/turkey', 'trrepublicPack.ts'],
  ['德國·神聖羅馬帝國', 'countries/germany', 'dehrePack.ts'],
  ['德國·普魯士與德意志帝國', 'countries/germany', 'deprussiaPack.ts'],
  ['德國·威瑪與納粹德國', 'countries/germany', 'deweimarPack.ts'],
  ['德國·分裂與現代德國', 'countries/germany', 'demodernPack.ts'],
  ['英國·諾曼與中世紀王國', 'countries/uk', 'ukmedievalPack.ts'],
  ['英國·都鐸與斯圖亞特革命', 'countries/uk', 'uktudorPack.ts'],
  ['英國·大英帝國與工業革命', 'countries/uk', 'ukempirePack.ts'],
  ['英國·兩次大戰與現代英國', 'countries/uk', 'ukmodernPack.ts'],
  ['法國·法蘭克與百年戰爭', 'countries/france', 'frmedievalPack.ts'],
  ['法國·波旁絕對王權', 'countries/france', 'frbourbonPack.ts'],
  ['法國·大革命與拿破崙時代', 'countries/france', 'frrevolutionPack.ts'],
  ['法國·第三共和至現代法國', 'countries/france', 'frmodernPack.ts'],
  ['義大利·古羅馬共和與帝國', 'countries/italy', 'itromePack.ts'],
  ['義大利·城邦與文藝復興', 'countries/italy', 'itrenaissancePack.ts'],
  ['義大利·復興運動與義大利王國', 'countries/italy', 'itrisorgimentoPack.ts'],
  ['義大利·法西斯與現代共和國', 'countries/italy', 'itmodernPack.ts'],
  ['西班牙·安達盧斯與收復失地', 'countries/spain', 'esreconquistaPack.ts'],
  ['西班牙·哈布斯堡黃金帝國', 'countries/spain', 'esempirePack.ts'],
  ['西班牙·波旁改革與憲政動盪', 'countries/spain', 'esbourbonPack.ts'],
  ['西班牙·內戰、佛朗哥與民主轉型', 'countries/spain', 'esmodernPack.ts'],
  ['俄羅斯·基輔羅斯與莫斯科公國', 'countries/russia', 'rurusPack.ts'],
  ['俄羅斯·俄羅斯帝國擴張與改革', 'countries/russia', 'ruempirePack.ts'],
  ['俄羅斯·十月革命與蘇聯時代', 'countries/russia', 'rusovietPack.ts'],
  ['俄羅斯·蘇聯解體與現代俄羅斯', 'countries/russia', 'rumodernPack.ts'],
  ['波蘭·皮雅斯特與雅蓋隆王朝', 'countries/poland', 'plpiastPack.ts'],
  ['波蘭·波蘭立陶宛聯邦與瓜分', 'countries/poland', 'plcommonwealthPack.ts'],
  ['波蘭·復國與二戰抗爭', 'countries/poland', 'plinterwarPack.ts'],
  ['波蘭·團結工聯與現代波蘭', 'countries/poland', 'plmodernPack.ts'],
  ['烏克蘭·基輔羅斯與加利西亞', 'countries/ukraine', 'uakyivanPack.ts'],
  ['烏克蘭·哥薩克酋長國', 'countries/ukraine', 'uacossackPack.ts'],
  ['烏克蘭·二十世紀動盪與蘇維埃時期', 'countries/ukraine', 'uasovietPack.ts'],
  ['烏克蘭·獨立建國與現代烏克蘭', 'countries/ukraine', 'uamodernPack.ts'],
  ['羅馬尼亞·達契亞與羅馬行省', 'countries/romania', 'rodaciaPack.ts'],
  ['羅馬尼亞·瓦拉幾亞與摩爾達維亞公國', 'countries/romania', 'roprincipalitiesPack.ts'],
  ['羅馬尼亞·統一獨立與羅馬尼亞王國', 'countries/romania', 'rokingdomPack.ts'],
  ['羅馬尼亞·戰後體制與現代羅馬尼亞', 'countries/romania', 'romodernPack.ts'],
  ['荷蘭·低地諸省與八十年戰爭', 'countries/netherlands', 'nlrevoltPack.ts'],
  ['荷蘭·荷蘭黃金時代與海上貿易', 'countries/netherlands', 'nlgoldenPack.ts'],
  ['荷蘭·荷蘭王國與殖民帝國', 'countries/netherlands', 'nlkingdomPack.ts'],
  ['荷蘭·二戰重建與歐洲整合', 'countries/netherlands', 'nlmodernPack.ts'],
  ['比利時·法蘭德斯與勃艮第低地', 'countries/belgium', 'beflandersPack.ts'],
  ['比利時·獨立建國與立憲王國', 'countries/belgium', 'berevolutionPack.ts'],
  ['比利時·兩次大戰與戰後重建', 'countries/belgium', 'beworldwarsPack.ts'],
  ['比利時·聯邦轉型與歐盟中樞', 'countries/belgium', 'bemodernPack.ts'],
  ['美國·殖民地與獨立建國', 'countries/usa', 'uscolonialPack.ts'],
  ['美國·西進運動與南北戰爭', 'countries/usa', 'uscivilwarPack.ts'],
  ['美國·鍍金時代與兩次大戰', 'countries/usa', 'usworldwarsPack.ts'],
  ['美國·冷戰超級大國與當代美國', 'countries/usa', 'usmodernPack.ts'],
  ['加拿大·新法蘭西與英屬北美', 'countries/canada', 'cacolonialPack.ts'],
  ['加拿大·聯邦成立與橫貫鐵路', 'countries/canada', 'caconfedPack.ts'],
  ['加拿大·兩次大戰與主權獨立', 'countries/canada', 'caworldwarsPack.ts'],
  ['加拿大·多元文化憲政與現代加拿大', 'countries/canada', 'camodernPack.ts'],
  ['墨西哥·馬雅、阿茲特克與中美洲文明', 'countries/mexico', 'mxmesoamericaPack.ts'],
  ['墨西哥·西班牙征服與新西班牙', 'countries/mexico', 'mxnewspainPack.ts'],
  ['墨西哥·獨立戰爭、改革與墨西哥革命', 'countries/mexico', 'mxrevolutionPack.ts'],
  ['墨西哥·二十世紀建制與現代墨西哥', 'countries/mexico', 'mxmodernPack.ts'],
  ['巴西·葡屬殖民與甘蔗黃金經濟', 'countries/brazil', 'brcolonialPack.ts'],
  ['巴西·獨立與巴西帝國', 'countries/brazil', 'brempirePack.ts'],
  ['巴西·舊共和國與瓦加斯時代', 'countries/brazil', 'brrepublicPack.ts'],
  ['巴西·軍政轉型與現代巴西', 'countries/brazil', 'brmodernPack.ts'],
  ['哥倫比亞·穆伊斯卡與新格拉納達', 'countries/colombia', 'cocolonialPack.ts'],
  ['哥倫比亞·獨立與大哥倫比亞', 'countries/colombia', 'cograncolombiaPack.ts'],
  ['哥倫比亞·兩黨衝突與咖啡經濟', 'countries/colombia', 'corepublicPack.ts'],
  ['哥倫比亞·現代憲政與和平進程', 'countries/colombia', 'comodernPack.ts'],
  ['阿根廷·拉普拉塔總督轄區與獨立', 'countries/argentina', 'arindependencePack.ts'],
  ['阿根廷·聯邦統一與農牧黃金期', 'countries/argentina', 'arbuildingPack.ts'],
  ['阿根廷·庇隆主義與二十世紀政局', 'countries/argentina', 'arperonPack.ts'],
  ['阿根廷·民主重建與現代阿根廷', 'countries/argentina', 'armodernPack.ts'],
  ['秘魯·安第斯古文明與印加帝國', 'countries/peru', 'peincaPack.ts'],
  ['秘魯·西班牙征服與秘魯總督區', 'countries/peru', 'peviceroyaltyPack.ts'],
  ['秘魯·獨立建國與硝石戰爭', 'countries/peru', 'perepublicPack.ts'],
  ['秘魯·現代改革與民主轉型', 'countries/peru', 'pemodernPack.ts'],
  ['委內瑞拉·殖民時期與加拉加斯都督府', 'countries/venezuela', 'vecolonialPack.ts'],
  ['委內瑞拉·玻利瓦爾獨立戰爭', 'countries/venezuela', 'vebolivarPack.ts'],
  ['委內瑞拉·石油經濟與威權變局', 'countries/venezuela', 'veoilPack.ts'],
  ['委內瑞拉·民主公約與當代委內瑞拉', 'countries/venezuela', 'vemodernPack.ts'],
]) packSlot(label, dir, file)

/** 獨立槽（冇 pack 物件）：周、秦漢、三國、平安、幕末、戰國 */
function standaloneSlot(label, opts) {
  const { crit, mapYears, events, yearMin, yearMax, noCriticalField, file } = opts
  mark(crit, yearMin, '時代起點')
  mark(crit, yearMax, '時代終點')
  slots.push({
    name: label,
    file,
    yearMin,
    yearMax,
    lastMapYear: mapYears.length ? Math.max(...mapYears) : null,
    crit,
    events,
    noCriticalField,
  })
}

/* 三國主槽（App.tsx 直接行 src/data/）：TERRITORY_BY_YEAR 幀差分
 * ＋ factions.json 興亡 ＋ timeline.json 嘅卡 */
{
  const text = read('data/territoryControl.ts')
  const table = constTop(text, 'TERRITORY_BY_YEAR', '{')
  const fj = readJson('data/factions.json') || []
  const idName = new Map(fj.map((f) => [f.id, f.name]))
  const crit = new Map()
  const mapYears = []
  if (table !== null) {
    const rows = []
    for (const e of keyedEntries(table)) {
      const set = new Set()
      for (const c of e.text.matchAll(/:\s*'([^']+)'/g)) {
        if (CJK.test(c[1])) set.add(idName.get(c[1]) || c[1])
      }
      if (!set.size) continue
      rows.push({ year: e.year, set })
      mapYears.push(e.year)
    }
    for (const [y, rs] of frameDiffYears(rows)) for (const r of rs) mark(crit, y, r)
  }
  const events = jsonEvents(readJson('data/timeline.json'))
  for (const f of fj) {
    mark(crit, f.activeFrom, `政權出現:${f.name}`)
    mark(crit, f.activeTo, `政權退出:${f.name}`)
  }
  const years = [...mapYears, ...events.map((e) => e.year)]
  standaloneSlot('三國', {
    crit,
    file: 'src/data/timeline.json',
    mapYears,
    events,
    yearMin: Math.min(...years),
    yearMax: Math.max(...years),
  })
}

/* 周：ZHOU_SNAPSHOTS 嘅 ranges: hold([['yiluo','夏']])，第二個字面就係政權名 */
{
  const text = read('zhou/data/territoryControl.ts')
  const arr = constTop(text, 'ZHOU_SNAPSHOTS', '[')
  const crit = new Map()
  const mapYears = []
  const years = []
  if (arr !== null) {
    const rows = []
    for (const b of scanObjects(arr)) {
      const y = Number(literal(b, 'year'))
      if (!Number.isFinite(y)) continue
      years.push(y)
      const set = rangeFactions(valueFor(b, 'ranges', '[') || '')
      if (!set.size) continue
      rows.push({ year: y, set })
      mapYears.push(y)
    }
    for (const [y, rs] of frameDiffYears(rows)) for (const r of rs) mark(crit, y, r)
  }
  let ev = []
  for (const f of ['timeline.ts', 'timelineMore.ts', 'earlyDynasty.ts', 'earlyDynastyMore.ts']) {
    ev = ev.concat(scanEvents(read(join('zhou/data', f)), false))
  }
  standaloneSlot('夏商周', {
    crit,
    file: 'src/zhou/data/timeline*.ts',
    mapYears,
    events: ev,
    yearMin: Math.min(...years),
    yearMax: Math.max(...years),
    noCriticalField: true,
  })
}

/* 秦漢：QINHAN_SNAPSHOTS 嘅 ranges 用 identifier（qin221 等），
 * 去同檔 `const qin221 = cover('秦', …)` 拆政權名；終點取卡嘅最晚年 */
{
  const text = read('qinhan/data/territoryControl.ts')
  const arr = constTop(text, 'QINHAN_SNAPSHOTS', '[')
  const crit = new Map()
  const mapYears = []
  const years = []
  if (arr !== null) {
    const rows = []
    for (const b of scanObjects(arr)) {
      const y = Number(literal(b, 'year'))
      if (!Number.isFinite(y)) continue
      years.push(y)
      const set = rangeFactions(valueFor(b, 'ranges', '[') || '')
      if (!set.size) continue
      rows.push({ year: y, set })
      mapYears.push(y)
    }
    for (const [y, rs] of frameDiffYears(rows)) for (const r of rs) mark(crit, y, r)
  }
  const ev = scanEvents(read('qinhan/data/timeline.ts'), false)
  standaloneSlot('秦漢', {
    crit,
    file: 'src/qinhan/data/timeline.ts',
    mapYears,
    events: ev,
    yearMin: Math.min(...years),
    yearMax: Math.max(...ev.map((e) => e.year), ...years),
    noCriticalField: true,
  })
}

/* 平安／幕末：*_TERRITORY_BY_YEAR 幀 ＋ *_KEY_YEARS ＋ types.ts 嘅 *_FACTIONS
 * ＋ state 嘅 YEAR_MIN／YEAR_MAX。資料檔（history.ts 等）只讀唔改。 */
for (const [label, dir, prefix, stateFile] of [
  ['平安', 'heian', 'HEIAN', 'HeianYearContext.tsx'],
  ['幕末', 'bakumatsu', 'BAKUMATSU', 'BakumatsuYearContext.tsx'],
]) {
  const ter = read(join(dir, 'data/territory.ts'))
  const types = read(join(dir, 'types.ts'))
  const state = read(join(dir, 'state', stateFile))
  const crit = new Map()
  const mapYears = []
  const table = constTop(ter, `${prefix}_TERRITORY_BY_YEAR`, '{')
  if (table !== null) {
    const rows = []
    for (const e of keyedEntries(table)) {
      const set = frameFactions(e.text, new Map())
      if (!set.size) continue
      rows.push({ year: e.year, set })
      mapYears.push(e.year)
    }
    for (const [y, rs] of frameDiffYears(rows)) for (const r of rs) mark(crit, y, r)
  }
  const ky = constTop(ter, `${prefix}_KEY_YEARS`, '[')
  if (ky !== null) for (const m of ky.matchAll(/-?\d+/g)) mark(crit, Number(m[0]), 'keyYear')
  for (const f of factionRows(constTop(types, `${prefix}_FACTIONS`, '['))) {
    mark(crit, f.af, `政權出現:${f.name}`)
    mark(crit, f.at, `政權退出:${f.name}`)
  }
  standaloneSlot(label, {
    crit,
    file: `src/${dir}/data/history.ts`,
    mapYears,
    events: scanEvents(read(join(dir, 'data/history.ts'))),
    yearMin: Number(/YEAR_MIN\s*=\s*(-?\d+)/.exec(state)?.[1]),
    yearMax: Number(/YEAR_MAX\s*=\s*(-?\d+)/.exec(state)?.[1]),
  })
}

/* 戰國：SENGOKU_KEY_YEARS 幀年 ＋ factions.json 興亡 ＋ timeline.json 嘅卡
 * ＋ state 視窗（1573 年之後屬安土桃山槽，視窗過濾會擋住） */
{
  const ctl = read('sengoku/data/territoryControl.ts')
  const fj = readJson('sengoku/data/factions.json') || []
  const state = read('sengoku/state/SengokuYearContext.tsx')
  const crit = new Map()
  const mapYears = []
  const ky = constTop(ctl, 'SENGOKU_KEY_YEARS', '[')
  if (ky !== null) {
    for (const y of numberList(ky)) {
      mark(crit, y, 'keyYear')
      mapYears.push(y)
    }
  }
  const events = jsonEvents(readJson('sengoku/data/timeline.json'))
  for (const f of fj) {
    mark(crit, f.activeFrom, `政權出現:${f.name}`)
    mark(crit, f.activeTo, `政權退出:${f.name}`)
  }
  standaloneSlot('戰國', {
    crit,
    file: 'src/sengoku/data/timeline.json',
    mapYears,
    events,
    yearMin: Number(/YEAR_MIN\s*=\s*(-?\d+)/.exec(state)?.[1]),
    yearMax: Number(/YEAR_MAX\s*=\s*(-?\d+)/.exec(state)?.[1]),
  })
}

/* ---------- 判定與輸出 ---------- */
const eraFilter = argAfter('--era')
const yearFilter = argAfter('--year')
const mdOut = argAfter('--md')
const strict = process.argv.includes('--strict')
function argAfter(flag) {
  const i = process.argv.indexOf(flag)
  return i >= 0 ? process.argv[i + 1] : null
}

const eraRows = []
let allYears = 0
let allCards = 0
let allGaps = 0
let allUnflagged = 0
let allBound = 0
const lines = []
const queue = []
const md = [
  '# 關鍵事變盤點（audit:critical）',
  '',
  '本報告分兩節：第一節係閘門輸出，由 `node scripts/audit_critical.mjs --md ' +
    'reports/critical-incidents.md` 生成（準則讀自資料，唔寫死年份）；' +
    '第二節係人工整理嘅政治轉折清單，重跑第一節時會原樣保留。',
  '對應閘門：`npm run gates` 嘅 `audit:critical`（warn 級：只擋惡化）。',
  '',
  '## 第一節：地理政權興亡年（本節由 `node scripts/audit_critical.mjs --md` 生成）',
  '',
  '準則讀自資料，唔寫死年份：`ticks`／`keyYears`／`territoryByYear` 換圖年、' +
    'snapshots 相鄰幀嘅政權集合差分（出現／退出）、`factions[].activeFrom`／' +
    '`activeTo`、時代起點 `yearMin`／終點 `yearMax`。',
  '',
  '「界線標記」＝時代終點嗰年，或「政權退出」恰好落喺最後一個換圖年或之後' +
    '（古墳 537、飛鳥 709、奈良 793、明治 2026 呢類）——屬時代界線，唔算缺口；' +
    '呢啲年就算冇卡亦唔計入「有卡」。缺口＝連事件卡都冇而且唔淨係界線原因。' +
    '未標＝有卡但冇一張標咗 `critical: true`。有卡唔代表深度夠，要逐條驗。',
  '',
  '註：`activeFrom` 早於第一個換圖年（平安 平氏 1150，但地圖由 1156 先畫色塊）' +
    '照樣算缺口——嗰一年嘅權力變化確實冇卡；只有時代界線先豁免。' +
    '六個模組嘅事件 interface（周、秦漢、三國、帝制、戰國、日本時代 pack）都已有 ' +
    '`critical?` 欄，故全部槽都計「未標」。',
  '',
]
const eraMatched = []
for (const s of slots) {
  // --era 過濾：名稱對不上就整個槽跳過（lines／md／queue 一起縮），
  // 不是只在印出時篩——否則 --todo 仍會派其他時代的工作給代理。
  if (eraFilter && !s.name.includes(eraFilter)) continue
  eraMatched.push(s.name)
  const byYear = new Map()
  for (const e of s.events) {
    if (!byYear.has(e.year)) byYear.set(e.year, [])
    byYear.get(e.year).push(e)
  }
  const rows = []
  for (const [year, reasons] of [...s.crit].sort((a, b) => a[0] - b[0])) {
    if (!Number.isFinite(year)) continue
    if (year < s.yearMin || year > s.yearMax) continue
    const cards = byYear.get(year) || []
    // 界線原因：時代終點嗰年嘅一切原因；落在最後換圖年或之後嘅「政權退出」
    const isBoundary = (r) =>
      year === s.yearMax ||
      (r.startsWith('政權退出') && s.lastMapYear !== null && year >= s.lastMapYear)
    const boundaryOnly = [...reasons].every(isBoundary)
    const hasTrue = cards.some((c) => c.critical)
    const decided =
      cards.length > 0 && !hasTrue && cards.some((c) => c.adjudicated)
    rows.push({
      year,
      reasons,
      cardCount: cards.length,
      // 未標只計尚未裁定者。已裁（critical: false 或 note 寫明不標）不計。
      unflagged: cards.length > 0 && !hasTrue && !decided,
      // --year 驗收語意不變：沒有 critical: true 就未達標，已裁也不放行。
      missingTrue: cards.length > 0 && !hasTrue,
      adjudicated: decided,
      boundaryOnly,
      gap: cards.length === 0 && !boundaryOnly,
      titles: cards.map((c) => c.title),
    })
  }
  eraRows.push({ name: s.name, file: s.file, noCriticalField: !!s.noCriticalField, rows })
  const gaps = rows.filter((x) => x.gap)
  const bound = rows.filter((x) => x.boundaryOnly)
  const unflagged = rows.filter((x) => x.unflagged)
  const withCard = rows.filter((x) => x.cardCount > 0)
  allYears += rows.length
  allGaps += gaps.length
  allBound += bound.length
  allUnflagged += unflagged.length
  allCards += withCard.length
  if (eraFilter && !s.name.includes(eraFilter)) continue
  // 待辦佇列：缺口（連事件卡也沒有）排前，未標（有卡但需判斷）其次。
  // 每項附原因與檔案路徑，代理不必自行搜尋目標。
  for (const g of gaps) {
    queue.push({
      kind: '缺口',
      slot: s.name,
      year: g.year,
      why: [...g.reasons].join('、'),
      // 沒有 critical: true，補完卡只是把該年從「缺口」推到「未標」：
      // 總待辦數不動，代理卻會以為已經做完。
      todo: '新增事件卡並設 critical: true（出處要引原典，深度要過 audit:event-depth）',
      file: s.file,
    })
  }
  for (const u of unflagged) {
    queue.push({
      kind: '未標',
      slot: s.name,
      year: u.year,
      why: [...u.reasons].join('、'),
      cards: u.titles.join('；'),
      todo: '判斷是否關鍵事變：是則加 critical: true，否則在 note 寫明理由',
      file: s.file,
    })
  }
  lines.push(
    `${s.name}｜關鍵年 ${rows.length}｜有卡 ${withCard.length}` +
      `｜缺口 ${gaps.length}｜未標 ${unflagged.length}` +
      `｜界線 ${bound.map((x) => x.year).join('、') || '無'}`
  )
  md.push(
    `### ${s.name}｜關鍵年 ${rows.length}，有卡 ${withCard.length}，` +
      `缺口 ${gaps.length}，未標 ${unflagged.length}，界線 ${bound.length}`
  )
  md.push('')
  if (gaps.length) {
    md.push('無事件卡（缺口）：', '')
    for (const g of gaps) md.push(`- **${g.year}** — ${[...g.reasons].join('、')}`)
    md.push('')
  }
  const withCards = rows.filter((x) => !x.gap && !x.boundaryOnly)
  if (withCards.length) {
    md.push('已有卡（深度要逐條驗）：', '')
    for (const g of withCards) {
      md.push(
        `- ${g.year} — ${[...g.reasons].join('、')} → ${g.titles.join('；')}` +
          (g.unflagged && !s.noCriticalField ? '（未標 critical）' : '') +
          (g.adjudicated ? '（已裁）' : '')
      )
    }
    md.push('')
  }
  if (bound.length) {
    md.push('界線標記（屬時代界線，非缺口）：', '')
    for (const b of bound) md.push(`- ${b.year} — ${[...b.reasons].join('、')}`)
    md.push('')
  }
}
if (eraFilter && !eraMatched.length) {
  console.error(
    `找不到名稱含「${eraFilter}」的時代槽（共 ${slots.length} 槽：${slots.map((x) => x.name).join('、')}）` +
      `——時代名打錯會令驗收默默什麼都不驗，故直接失敗`,
  )
  process.exit(2)
}
if (yearFilter !== null) {
  const y = Number(yearFilter)
  if (!Number.isFinite(y)) {
    console.error(`--year 要給年份數字，收到「${yearFilter}」`)
    process.exit(2)
  }
  let bad = 0
  for (const v of eraRows) {
    const row = v.rows.find((r) => r.year === y)
    if (!row) continue
    if (row.gap) {
      bad += 1
      console.log(`✗ ${v.name} ${y}：該關鍵年完全沒有事件卡（${[...row.reasons].join('、')}）→ ${v.file}`)
    } else if (row.missingTrue && v.noCriticalField) {
      bad += 1
      console.log(
        `✗ ${v.name} ${y}：有卡但未標 critical，而該槽的事件 interface 沒有 critical 欄位 → 要先在 ${v.file} 的型別補欄`,
      )
    } else if (row.missingTrue) {
      bad += 1
      console.log(`✗ ${v.name} ${y}：有 ${row.cardCount} 張卡但冇一張標 critical: true → ${v.file}`)
    } else {
      console.log(`✓ ${v.name} ${y}：已標 critical（${row.titles.join('；')}）`)
    }
  }
  if (!bad && !eraRows.some((v) => v.rows.some((r) => r.year === y))) {
    console.error(
      `「${eraFilter}」的關鍵年清單沒有 ${y} 年——年分打錯或該年不是關鍵年，驗收不會默默通過`,
    )
    process.exit(2)
  }
  console.log(
    bad
      ? `audit:critical --era ${eraFilter} --year ${y} — 未達標 ${bad} 槽`
      : `audit:critical --era ${eraFilter} --year ${y} — 已達標`,
  )
  process.exit(bad ? 1 : 0)
}
console.log(lines.join('\n'))
if (unresolved.size) {
  console.error(`提示：拆唔到嘅 identifier：${[...unresolved].sort().join('、')}`)
}
console.log(
  `audit:critical — ${slots.length} 槽｜關鍵年 ${allYears}｜有卡 ${allCards}` +
    `｜缺口 ${allGaps}｜未標 ${allUnflagged}｜界線 ${allBound}`
)
if (mdOut && eraFilter) {
  console.error(`--era 不可以與 --md 一起用：過濾後的輸出只有部分時代，寫入會打爛整份報告`)
  process.exit(2)
}
if (mdOut) {
  // 第二節（政治轉折年）係人工整理的清單，重跑只換第一節，唔准打爛第二節
  const prev = existsSync(mdOut) ? readFileSync(mdOut, 'utf8') : ''
  const at = prev.indexOf('## 第二節：政治轉折年')
  const tail = at >= 0 ? '\n' + prev.slice(at).trimEnd() + '\n' : ''
  writeFileSync(mdOut, md.join('\n').replace(/\s*$/, '\n') + tail)
  console.log(`寫入 ${mdOut}${tail ? '（已保留第二節）' : ''}`)
}
// --todo N：列出可執行的待辦（缺口先、未標其次），讓代理每輪照辦幾項
if (argAfter('--todo') !== null) {
  const n = Math.max(1, Number(argAfter('--todo')) || 1)
  const start = Math.max(0, Number(argAfter('--start')) || 0)
  const rank = { 缺口: 0, 未標: 1 }
  const items = [...queue].sort(
    (a, b) => rank[a.kind] - rank[b.kind] || a.year - b.year
  )
  const nGap = items.filter((x) => x.kind === '缺口').length
  const slice = items.slice(start, start + n)
  const span = slice.length
    ? `本次列第 ${start + 1}–${start + slice.length} 項`
    : '本次無待辦'
  console.log(
    `audit:critical --todo — 待辦 ${items.length}（缺口 ${nGap}｜未標 ${items.length - nGap}）` +
      `｜${span}`
  )
  console.log(
    '準則：關鍵事變＝改變時代，或令地圖上的政權出現／消失；時代界線年豁免（見報告第一節）。'
  )
  slice.forEach((it, i) => {
    const cut = (s2, k) => (s2 && s2.length > k ? s2.slice(0, k) + '…' : s2 || '')
    console.log(
      `${start + i + 1}. ${it.kind}｜${it.slot}｜${it.year}｜${cut(it.why, 60)}` +
        (it.cards ? `｜已有卡：${cut(it.cards, 40)}` : '') +
        `｜${it.todo} → ${it.file || '（未記檔案）'}`
    )
  })
  const rest = items.length - slice.length
  if (rest > 0) {
    console.log(
      `尚餘 ${rest} 項未列，下一批用 node scripts/audit_critical.mjs --todo ${n} --start ${start + slice.length}`
    )
  }
  console.log('改完必跑：npm run gates 與 node scripts/agent-selfcheck.mjs --branch')
}
// --cards：傾每張事件卡一行（槽<TAB>年<TAB>標題<TAB>critical），俾第二節對帳用
if (process.argv.includes('--cards')) {
  const rows = []
  for (const s of slots) {
    for (const e of [...s.events].sort((a, b) => a.year - b.year)) {
      rows.push(`${s.name}\t${e.year}\t${e.title}\t${e.critical ? 'critical' : ''}`)
    }
  }
  console.log(rows.join('\n'))
}
if (strict && allGaps > 0) process.exitCode = 1
