#!/usr/bin/env node
// Fast single-pack checker for country era packs (korea/thailand/vietnam/malaysia/…).
// Node built-ins only. Prints <= 20 lines; exits 1 on any failure, 2 on usage error.
//
// usage:
//   node scripts/country_check.mjs <path-to-pack.ts> [--no-wiki]
//     [--min-events=N] [--min-people=N] [--min-routes=N]
//   node scripts/country_check.mjs --selftest   # 離線證明各偵測有牙
//
// 2026-12-10 升級（效率計畫 Batch 1）：
//  - 三層絕對下限（elem≥60、sec≥120、uni≥300）：相對比例擋不住「三層全部過短」。
//  - 移植 audit_event_depth 的三種灌水偵測（dup-in-event／boilerplate／desc-echo）。
//  - 維基死鏈檢查：重用 audit_wiki_links 的 collectLinks／findDead；--no-wiki 跳過，
//    離線或限速時保守記錄為未驗證（offline-skip），不判失敗。
//  - --min-events／--min-people／--min-routes 計數斷言（工作單驗收用）。
// 2026-12-12 升級（出處點名快閘）：
//  - 對齊 audit-ranges.ts 規則 16：events／people／routes／leadersByYear／situation.*.politics
//    的 source 必須含《》或『』具名出處，擋下 source-generic 與 source-wiki-only。
import { readFileSync, existsSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { tmpdir } from 'node:os'
import { collectLinks, findDead } from './audit_wiki_links.mjs'

const here = fileURLToPath(new URL('.', import.meta.url))
const args = process.argv.slice(2)

// --- flags ---------------------------------------------------------------------
const optNum = (name) => {
  const hit = args.find((a) => a.startsWith(name + '='))
  if (!hit) return null
  const n = Number(hit.slice(name.length + 1))
  if (!Number.isInteger(n) || n < 0) {
    console.log(`country_check  ${name}= 需要非負整數`)
    process.exit(2)
  }
  return n
}
const minEvents = optNum('--min-events')
const minPeople = optNum('--min-people')
const minRoutes = optNum('--min-routes')
// 批次複驗（plan_verify.mjs）設 COUNTRY_CHECK_NO_WIKI=1：gate-ci 已另跑完整 audit:wiki-links，
// 避免數百條 ☑ 逐一重覆打維基 API 觸發限流與逾時。單獨手跑仍預設驗維基連結。
const noWiki = args.includes('--no-wiki') || process.env.COUNTRY_CHECK_NO_WIKI === '1'
const target = args.find((a) => !a.startsWith('--'))

// --- selftest --------------------------------------------------------------------
// 全部使用暫時目錄的合成樣本＋一支現有 pack，離線執行（--no-wiki），證明每類偵測有牙。
if (args.includes('--selftest')) {
  const self = join(here, 'country_check.mjs')
  const dir = mkdtempSync(join(tmpdir(), 'country-check-'))
  let bad = 0
  const chk = (name, cond) => {
    console.log(`  ${cond ? '✓' : '✗'} ${name}`)
    if (!cond) bad++
  }
  const run = (file, extra = []) =>
    spawnSync(process.execPath, [self, join(dir, file), '--no-wiki', ...extra], { encoding: 'utf8' })
  const write = (file, text) => writeFileSync(join(dir, file), text)

  write(
    'concat.ts',
    `export const padConcat = {
  causes: '河水暴漲城牆崩壞' + '守軍因此慌亂',
}
`,
  )
  write(
    'floor.ts',
    `export const padFloor = {
  k1: {
    elementary: '一二三四五六七八九十',
    secondary: '一二三四五六七八九十甲乙丙丁戊己庚辛壬癸',
    university: '${'甲'.repeat(32)}',
  },
}
`,
  )
  write(
    'pad-dup.ts',
    `export const padDup = {
  events: [
    { id: 'e1', causes: '夏日時雨而降河水暴漲城牆受創。守軍因此慌亂', course: '夏日時雨而降河水暴漲城牆受創。大將乃引兵出援' },
  ],
}
`,
  )
  write(
    'pad-boiler.ts',
    `export const padBoiler = {
  events: [
    { id: 'e1', causes: '王命迅速傳到沿海各處衛所。第一衛奉命' },
    { id: 'e2', causes: '王命迅速傳到沿海各處衛所。第二衛抗拒' },
    { id: 'e3', causes: '王命迅速傳到沿海各處衛所。第三衛沉默' },
  ],
}
`,
  )
  write(
    'pad-echo.ts',
    `export const padEcho = {
  events: [
    {
      id: 'e1',
      desc: '朝廷於是命大軍東征進攻敵城',
      course: '朝廷於是命大軍東征進攻敵城，敵城旋即陷落',
    },
  ],
}
`,
  )
  write(
    'counts.ts',
    `const routes: { id: string }[] = [
  { id: 'r1' },
  { id: 'r2' },
]
export const countsPack = {
  id: 'counts',
  events: [
    { id: 'e1' },
    { id: 'e2' },
  ],
  routes,
}
`,
  )
  write(
    'src-generic.ts',
    `export const srcGeneric = {
  events: [
    { id: 'e1', source: '各方日報；通說整理，非逐字引文。' },
  ],
}
`,
  )
  write(
    'src-wiki.ts',
    `export const srcWiki = {
  people: [
    { id: 'p1', source: '中文維基條目「某人」；通說整理，非逐字引文。' },
  ],
}
`,
  )

  const rConcat = run('concat.ts')
  chk('concat 失敗偵測', rConcat.status === 1 && rConcat.stdout.includes('concat'))
  const rFloor = run('floor.ts')
  chk('floors 下限失敗偵測', rFloor.status === 1 && rFloor.stdout.includes('floors'))
  const rDup = run('pad-dup.ts')
  chk('dup-in-event 偵測', rDup.status === 1 && rDup.stdout.includes('dup-in-event'))
  const rBoiler = run('pad-boiler.ts')
  chk('boilerplate 偵測', rBoiler.status === 1 && rBoiler.stdout.includes('boilerplate'))
  const rEcho = run('pad-echo.ts')
  chk('desc-echo 偵測', rEcho.status === 1 && rEcho.stdout.includes('desc-echo'))
  const rCountBad = run('counts.ts', ['--min-events=99'])
  chk('計數斷言不足時失敗', rCountBad.status === 1 && rCountBad.stdout.includes('counts'))
  const rCountOk = run('counts.ts', ['--min-events=2', '--min-routes=2'])
  chk('計數斷言足夠時通過（含 shorthand routes）', rCountOk.status === 0)
  const rSrcGen = run('src-generic.ts')
  chk('source-generic 偵測', rSrcGen.status === 1 && rSrcGen.stdout.includes('generic@'))
  const rSrcWiki = run('src-wiki.ts')
  chk('source-wiki-only 偵測', rSrcWiki.status === 1 && rSrcWiki.stdout.includes('wiki-only@'))
  const realPack = join(here, '..', 'src', 'countries', 'philippines', 'phspanishPack.ts')
  const rReal = spawnSync(process.execPath, [self, realPack, '--no-wiki'], { encoding: 'utf8' })
  chk('現有 pack 以 --no-wiki 通過', rReal.status === 0 && rReal.stdout.includes('PASS'))

  rmSync(dir, { recursive: true, force: true })
  console.log(bad ? `✗ selftest ${bad} 項失敗` : '✓ selftest 全部通過（10 項）')
  process.exit(bad ? 1 : 0)
}

if (!target) {
  console.log('usage: node scripts/country_check.mjs <pack.ts> [--no-wiki] [--min-events=N] [--min-people=N] [--min-routes=N] | --selftest')
  process.exit(2)
}
const abs = resolve(target)
if (!existsSync(abs)) {
  console.log(`country_check  ${target}\n✗ no such file`)
  process.exit(2)
}
const src = readFileSync(abs, 'utf8')
const name = target.split('/').pop()

// --- index helpers -----------------------------------------------------------
const lineStarts = [0]
for (let i = 0; i < src.length; i++) if (src[i] === '\n') lineStarts.push(i + 1)
function lineAt(idx) {
  let lo = 0
  let hi = lineStarts.length - 1
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1
    if (lineStarts[mid] <= idx) lo = mid
    else hi = mid - 1
  }
  return lo + 1
}
const nonWs = (s) => s.replace(/\s+/g, '').length
const stripped = (s) => s.replace(/\s+/g, '')

// --- string/template aware scanners -----------------------------------------
// readLiteral: given index at a quote char, return { content, end } past close.
function readLiteral(i) {
  const q = src[i]
  let j = i + 1
  let out = ''
  if (q === '`') {
    while (j < src.length) {
      const c = src[j]
      if (c === '\\') {
        out += 'x'
        j += 2
        continue
      }
      if (c === '`') return { content: out, end: j + 1 }
      if (c === '$' && src[j + 1] === '{') {
        let depth = 1
        j += 2
        while (j < src.length && depth > 0) {
          if (src[j] === '{') depth++
          else if (src[j] === '}') depth--
          j++
        }
        out += 'x'
        continue
      }
      out += c
      j++
    }
    return { content: out, end: j }
  }
  while (j < src.length) {
    const c = src[j]
    if (c === '\\') {
      out += 'x'
      j += 2
      continue
    }
    if (c === q) return { content: out, end: j + 1 }
    out += c
    j++
  }
  return { content: out, end: j }
}
// skipWs: skip whitespace and // and /* */ comments.
function skipWs(i) {
  while (i < src.length) {
    const c = src[i]
    if (c === ' ' || c === '\t' || c === '\n' || c === '\r') {
      i++
      continue
    }
    if (c === '/' && src[i + 1] === '/') {
      while (i < src.length && src[i] !== '\n') i++
      continue
    }
    if (c === '/' && src[i + 1] === '*') {
      const e = src.indexOf('*/', i + 2)
      i = e < 0 ? src.length : e + 2
      continue
    }
    break
  }
  return i
}
// readValue: from just after `key:`, join one or more string/template literals
// joined by `+`. Type annotations (`key: string`) yield hasLiteral=false -> skip.
// `concat` is true when the value is a `'…' + '…'` chain (2+ literals).
function readValue(i) {
  let pos = skipWs(i)
  const parts = []
  let hasLiteral = false
  while (pos < src.length) {
    const c = src[pos]
    if (c === '`' || c === "'" || c === '"') {
      const r = readLiteral(pos)
      parts.push(r.content)
      hasLiteral = true
      pos = skipWs(r.end)
    } else if (c === '+') {
      pos = skipWs(pos + 1)
    } else break
  }
  return { text: parts.join(''), hasLiteral, end: pos, concat: parts.length > 1 }
}
// matchBracket: src[from] is '[' or '{'; return index of matching close or -1.
function matchBracket(from) {
  const open = src[from]
  const close = open === '[' ? ']' : open === '{' ? '}' : ')'
  let depth = 0
  let i = from
  while (i < src.length) {
    const c = src[i]
    if (c === "'" || c === '"' || c === '`') {
      i = readLiteral(i).end
      continue
    }
    if (c === '/' && (src[i + 1] === '/' || src[i + 1] === '*')) {
      i = skipWs(i)
      continue
    }
    if (c === open) depth++
    else if (c === close) {
      depth--
      if (depth === 0) return i
    }
    i++
  }
  return -1
}
// bodySpan: like bodyOf, returning { start, end } indices into src, or null.
function bodySpan(reKey, opener) {
  const m = reKey.exec(src)
  if (!m) return null
  let start
  if (opener === 'auto') start = m.index + m[0].length - 1
  else {
    const p = skipWs(m.index + m[0].length)
    if (src[p] !== opener) return null
    start = p
  }
  const end = matchBracket(start)
  if (end < 0) return null
  return { start, end: end + 1 }
}
// bodyOf: run regex, then locate the bracket it opens ('auto' = last char of
// match already IS the bracket; otherwise skip to next non-ws char == opener).
// Returns the inner text of the matched [..]/{..} block, or null.
function bodyOf(reKey, opener) {
  const sp = bodySpan(reKey, opener)
  return sp ? src.slice(sp.start, sp.end) : null
}
function collectField(key) {
  const res = []
  const re = new RegExp('(?:^|[\\s{,])' + key + '\\s*:', 'g')
  let m
  while ((m = re.exec(src))) {
    const colon = m.index + m[0].length - 1
    const v = readValue(colon + 1)
    if (!v.hasLiteral) continue
    res.push({ line: lineAt(colon), text: v.text, len: nonWs(v.text), concat: v.concat })
  }
  return res
}
function yearsIn(body) {
  const ys = new Set()
  if (!body) return ys
  for (const m of body.matchAll(/year:\s*(-?\d+)/g)) ys.add(Number(m[1]))
  return ys
}

// --- contrast ----------------------------------------------------------------
function contrastOnPanel(hex) {
  let h = hex.slice(1)
  if (h.length === 3) h = h.split('').map((c) => c + c).join('')
  const fg = [0, 2, 4].map((k) => parseInt(h.slice(k, k + 2), 16))
  const bg = [0xfe, 0xfb, 0xf4]
  const lum = (rgb) => {
    const a = rgb.map((v) => {
      const s = v / 255
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4)
    })
    return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2]
  }
  const l1 = lum(fg)
  const l2 = lum(bg)
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)
}

const problems = []
const ok = []

// --- 0) concat fast-fail ------------------------------------------------------
// audit_event_depth.mjs and audit_reading_layers.mjs only read the FIRST string
// literal of a `'…' + '…'` chain, so a concatenated field silently reads as too
// short (缺口 / 分層不合格). These six fields must be ONE unbroken literal;
// reject concatenation here immediately, with the same field-detection regex.
const concatFails = []
for (const key of ['causes', 'course', 'outcome', 'elementary', 'secondary', 'university']) {
  for (const f of collectField(key)) if (f.concat) concatFails.push(`${key}@L${f.line}`)
}
if (concatFails.length > 0) {
  console.log(
    `country_check  ${name}\n\u2717 concat  (${concatFails.length}) causes/course/outcome/elementary/secondary/university must be a single '…' literal, no '…' + '…': ${concatFails.slice(0, 4).join(', ')}${concatFails.length > 4 ? ', …' : ''}`,
  )
  console.log('FAIL')
  process.exit(1)
}
ok.push('concat  single-literal')

// --- 1) chars via audit-chars.ts --------------------------------------------
const audit = spawnSync(
  process.execPath,
  ['--experimental-strip-types', join(here, 'audit-chars.ts'), abs],
  { encoding: 'utf8' },
)
const charsOut = (audit.stdout || '') + (audit.stderr || '')
const hardLines = charsOut.split('\n').filter((l) => l.startsWith('HARD '))
if (hardLines.length === 0) ok.push('chars  HARD=0')
else
  problems.push({
    cat: 'chars',
    detail: hardLines.slice(0, 2).map((l) => l.replace(/^HARD /, '').slice(0, 60)),
    n: hardLines.length,
  })

// --- 2) contrast -------------------------------------------------------------
let colorCount = 0
const colorFails = []
for (const m of src.matchAll(/color:\s*(["'])(#[0-9a-fA-F]{3,6})\1/g)) {
  colorCount++
  const ratio = contrastOnPanel(m[2])
  if (ratio < 3.0) colorFails.push(`${m[2]}@L${lineAt(m.index)}=${ratio.toFixed(2)}`)
}
if (colorFails.length === 0) ok.push(`contrast  ${colorCount} colors >=3.0`)
else problems.push({ cat: 'contrast', detail: colorFails, n: colorFails.length })

// --- 3) depth (causes/course/outcome) ---------------------------------------
const dThr = { causes: 200, course: 200, outcome: 400 }
let depthCount = 0
const depthFails = []
for (const key of ['causes', 'course', 'outcome']) {
  for (const f of collectField(key)) {
    depthCount++
    if (f.len < dThr[key]) depthFails.push(`${key}@L${f.line}=${f.len}<${dThr[key]}`)
  }
}
if (depthFails.length === 0) ok.push(`depth  ${depthCount} fields`)
else problems.push({ cat: 'depth', detail: depthFails, n: depthFails.length })

// --- 4) readings triples -----------------------------------------------------
const elem = collectField('elementary')
const sec = collectField('secondary')
const uni = collectField('university')
const readFails = []
const triples = Math.max(elem.length, sec.length, uni.length)
if (elem.length !== sec.length || elem.length !== uni.length)
  readFails.push(`layer-count elem=${elem.length} sec=${sec.length} uni=${uni.length}`)
for (let i = 0; i < triples; i++) {
  const e = elem[i]
  const s = sec[i]
  const u = uni[i]
  if (!e || !s || !u) {
    readFails.push(`incomplete triple #${i + 1}`)
    continue
  }
  const se = stripped(e.text)
  const ss = stripped(s.text)
  const su = stripped(u.text)
  if (s.len < 1.5 * e.len) readFails.push(`sec@L${s.line}=${s.len}<${(1.5 * e.len).toFixed(0)}`)
  if (u.len < 3.0 * e.len) readFails.push(`uni@L${u.line}=${u.len}<${(3.0 * e.len).toFixed(0)}`)
  if (se === ss || ss === su || se === su) readFails.push(`dup triple@L${e.line}`)
}
if (readFails.length === 0) ok.push(`readings  ${elem.length} triple(s)`)
else problems.push({ cat: 'readings', detail: readFails, n: readFails.length })

// --- 4b) 三層絕對下限 -----------------------------------------------------------
// 相對比例（sec≥1.5×elem、uni≥3×elem）擋不住「三層全部過短」：三層都寫二十字，
// 比例完全合格、內容卻近乎無物。絕對下限保證每層有最低資訊量。
const FLOOR = { elementary: 60, secondary: 120, university: 300 }
const floorFails = []
for (const [key, list] of [['elementary', elem], ['secondary', sec], ['university', uni]])
  for (const f of list)
    if (f.len < FLOOR[key]) floorFails.push(`${key}@L${f.line}=${f.len}<${FLOOR[key]}`)
if (floorFails.length === 0) ok.push('floors  elem>=60 sec>=120 uni>=300')
else problems.push({ cat: 'floors', detail: floorFails, n: floorFails.length })

// --- 4c) 灌水偵測（移植自 audit_event_depth.mjs）-------------------------------
// 只量字數時「把 desc 換句話說」「同一句貼三次」都能過閘；移植三種實際形態：
//  1. dup-in-event：同一事件內出現完全相同的句子（跨欄重複，≥12 字）
//  2. boilerplate：同一檔內 ≥3 個不同事件共用同一句子（樣板灌水）
//  3. desc-echo：causes／course 與該事件 desc 字二元組 Jaccard ≥ 0.35（換句話說充數）
const SENT_MIN = 12
const DESC_ECHO = 0.35
/** 去除空白與標點，只留可比較的實字，如此才能比出「同一句」。 */
function normSentence(s) {
  return s
    .replace(/[\s「」『』《》〈〉（）()[\]【】‘’“”'",、，。；：！？…—－·．-]/g, '')
    .trim()
}
function sentences(text) {
  return text
    .split(/[。！？；\n]/)
    .map(normSentence)
    .filter((s) => s.length >= SENT_MIN)
}
/** 字二元組 Jaccard：中文無詞邊界，二元組對「改寫」最敏感。 */
function bigrams(s) {
  const g = new Set()
  for (let i = 0; i + 1 < s.length; i += 1) g.add(s.slice(i, i + 2))
  return g
}
function jaccard(a, b) {
  if (!a.size || !b.size) return 0
  let inter = 0
  for (const x of a) if (b.has(x)) inter += 1
  return inter / (a.size + b.size - inter)
}
/** 回溯找最近一個 id 欄位，讓報告指出是哪個事件（同 audit_event_depth）。 */
function nearestIdAt(index) {
  const back = src.slice(Math.max(0, index - 2000), index)
  const matches = [...back.matchAll(/\bid\s*:\s*(['"`])([^'"`\n]{1,80})\1/g)]
  return matches.length ? matches[matches.length - 1][2] : '(未識別 id)'
}
const padRows = []
for (const key of ['causes', 'course', 'outcome']) {
  const re = new RegExp('(?:^|[\\s{,])' + key + '\\s*:\\s*', 'g')
  for (const m of src.matchAll(re)) {
    const v = readValue(m.index + m[0].length)
    if (!v.hasLiteral) continue
    padRows.push({ key, id: nearestIdAt(m.index), text: v.text, line: lineAt(m.index) })
  }
}
const descById = new Map()
for (const m of src.matchAll(/(?:^|[{,\s])desc\s*:\s*/g)) {
  const v = readValue(m.index + m[0].length)
  if (!v.hasLiteral) continue
  const id = nearestIdAt(m.index)
  if (!descById.has(id)) descById.set(id, normSentence(v.text))
}
const padFails = []
{
  const byEvent = new Map()
  for (const r of padRows) {
    if (!byEvent.has(r.id)) byEvent.set(r.id, [])
    byEvent.get(r.id).push(r)
  }
  for (const [id, list] of byEvent) {
    if (list.length < 2) continue
    const seen = new Map()
    for (const r of list)
      for (const s of sentences(r.text)) seen.set(s, (seen.get(s) || 0) + 1)
    for (const [s, n] of seen)
      if (n >= 2) padFails.push(`dup-in-event ${id}@L${list[0].line}: ${s.slice(0, 20)}`)
  }
}
{
  const bySent = new Map()
  for (const r of padRows)
    for (const s of sentences(r.text)) {
      if (!bySent.has(s)) bySent.set(s, new Set())
      bySent.get(s).add(r.id)
    }
  for (const [s, owners] of bySent)
    if (owners.size >= 3) padFails.push(`boilerplate ${owners.size} events share: ${s.slice(0, 20)}`)
}
for (const r of padRows) {
  if (r.key === 'outcome') continue
  const d = descById.get(r.id)
  if (!d || d.length < SENT_MIN) continue
  const score = jaccard(bigrams(normSentence(r.text)), bigrams(d))
  if (score >= DESC_ECHO)
    padFails.push(`desc-echo ${r.key}@L${r.line} id=${r.id} j=${score.toFixed(2)}`)
}
if (padFails.length === 0) ok.push('padding  0 (dup/boiler/echo)')
else problems.push({ cat: 'padding', detail: padFails, n: padFails.length })

// --- 4d) 計數斷言（--min-events／--min-people／--min-routes）---------------------
// 計算 `events:`／`people:`／`routes:` 陣列中的頂層物件個數；若是引用（`routes: ROUTES`）
// 就追到 `const ROUTES = [...]`。供工作單驗收「事件／人物／行軍線不少於 N」。
function countTopObjects(slice) {
  let depth = 0
  let n = 0
  let i = 0
  while (i < slice.length) {
    const c = slice[i]
    if (c === "'" || c === '"' || c === '`') {
      const q = c
      i++
      while (i < slice.length) {
        if (slice[i] === '\\') {
          i += 2
          continue
        }
        if (slice[i] === q) {
          i++
          break
        }
        if (q === '`' && slice[i] === '$' && slice[i + 1] === '{') {
          let d2 = 1
          i += 2
          while (i < slice.length && d2 > 0) {
            if (slice[i] === '{') d2++
            else if (slice[i] === '}') d2--
            i++
          }
          continue
        }
        i++
      }
      continue
    }
    if (c === '/' && (slice[i + 1] === '/' || slice[i + 1] === '*')) {
      if (slice[i + 1] === '/') {
        while (i < slice.length && slice[i] !== '\n') i++
      } else {
        const e = slice.indexOf('*/', i + 2)
        i = e < 0 ? slice.length : e + 2
      }
      continue
    }
    if (c === '{') {
      depth++
      if (depth === 1) n++
    } else if (c === '}') depth--
    i++
  }
  return n
}
function countField(key) {
  const re = new RegExp('(?:^|[\\s{,])' + key + '\\s*:\\s*', 'g')
  let m
  while ((m = re.exec(src))) {
    const p = skipWs(m.index + m[0].length)
    if (src[p] === '[') {
      const end = matchBracket(p)
      if (end >= 0) return countTopObjects(src.slice(p, end + 1))
    } else {
      const idm = /^([A-Za-z_$][\w$]*)/.exec(src.slice(p))
      if (idm) {
        const cm = new RegExp('\\b(?:const|let|var)\\s+' + idm[1] + '\\b[^=]*=\\s*\\[').exec(src)
        if (cm) {
          const cp = cm.index + cm[0].length - 1
          const end = matchBracket(cp)
          if (end >= 0) return countTopObjects(src.slice(cp, end + 1))
        }
      }
    }
  }
  const sm = new RegExp('\\b(?:const|let|var)\\s+' + key + '\\b[^=]*=\\s*\\[').exec(src)
  if (!sm) return null
  const sp = sm.index + sm[0].length - 1
  const end = matchBracket(sp)
  return end < 0 ? null : countTopObjects(src.slice(sp, end + 1))
}
const countFails = []
const countNote = []
for (const [key, min] of [['events', minEvents], ['people', minPeople], ['routes', minRoutes]]) {
  if (min === null) continue
  const n = countField(key)
  if (n === null) countFails.push(`${key}: 找不到陣列`)
  else if (n < min) countFails.push(`${key}=${n}<${min}`)
  else countNote.push(`${key}=${n}>=${min}`)
}
if (minEvents !== null || minPeople !== null || minRoutes !== null) {
  if (countFails.length === 0) ok.push(`counts  ${countNote.join(' ')}`)
  else problems.push({ cat: 'counts', detail: countFails, n: countFails.length })
}

// --- 4e) 維基死鏈（重用 audit_wiki_links；--no-wiki 跳過）--------------------------
// 只有 API 明確回 missing 才判死；離線／限速時 findDead 保守計為未驗證，記
// offline-skip 並放行——寧可漏報，不可因網路問題把整支 pack 判紅。
if (noWiki) ok.push('wiki  skipped (--no-wiki)')
else {
  try {
    const links = collectLinks([abs])
    if (links.length === 0) ok.push('wiki  0 links')
    else {
      const { dead, unvalidated } = findDead(links)
      if (dead.length > 0)
        problems.push({
          cat: 'wiki',
          detail: dead.slice(0, 4).map((d) => d.title),
          n: dead.length,
        })
      else if (unvalidated > 0)
        ok.push(`wiki  offline-skip (${unvalidated}/${links.length} unvalidated)`)
      else ok.push(`wiki  ${links.length} links OK`)
    }
  } catch (e) {
    ok.push(`wiki  offline-skip (${String((e && e.message) || e).slice(0, 40)})`)
  }
}

// --- 4f) 出處點名（對齊 audit-ranges.ts 規則 16）---------------------------------
// events／people／routes／leadersByYear 的 source 與 situation.*.politics 的第二參數
// 必須含《》或『』具名出處（書名、條約名、憲法、檔案名），不接受純通說或純維基。
function fieldSpan(key) {
  const re = new RegExp('(?:^|[\\s{,])' + key + '\\s*:\\s*', 'g')
  let m
  while ((m = re.exec(src))) {
    const p = skipWs(m.index + m[0].length)
    if (src[p] === '[' || src[p] === '{') {
      const end = matchBracket(p)
      if (end >= 0) return { start: p, end: end + 1 }
    } else {
      const idm = /^([A-Za-z_$][\w$]*)/.exec(src.slice(p))
      if (idm) {
        const cm = new RegExp('\\b(?:const|let|var)\\s+' + idm[1] + '\\b[^=]*=\\s*([\\[\\{])').exec(src)
        if (cm) {
          const cp = cm.index + cm[0].length - 1
          const end = matchBracket(cp)
          if (end >= 0) return { start: cp, end: end + 1 }
        }
      }
    }
  }
  const sm = new RegExp('\\b(?:const|let|var)\\s+' + key + '\\b[^=]*=\\s*([\\[\\{])').exec(src)
  if (!sm) return null
  const sp = sm.index + sm[0].length - 1
  const end = matchBracket(sp)
  return end < 0 ? null : { start: sp, end: end + 1 }
}
const NAMED_SOURCE = /《|『/
const WIKI_SOURCE = /維基|[Ww]ikipedia/
const sourceFails = []
let sourceCount = 0
function checkSourceLiteral(text, line) {
  sourceCount++
  if (!text.trim()) sourceFails.push(`missing@L${line}`)
  else if (!NAMED_SOURCE.test(text)) {
    sourceFails.push(`${WIKI_SOURCE.test(text) ? 'wiki-only' : 'generic'}@L${line}`)
  }
}
for (const key of ['events', 'people', 'routes', 'leadersByYear']) {
  const sp = fieldSpan(key)
  if (!sp) continue
  const slice = src.slice(sp.start, sp.end)
  const re = /(?:^|[\s{,])source\s*:/g
  let m
  while ((m = re.exec(slice))) {
    const colon = sp.start + m.index + m[0].length - 1
    const v = readValue(colon + 1)
    if (!v.hasLiteral) continue
    checkSourceLiteral(v.text, lineAt(colon))
  }
}
const sitSpan = fieldSpan('situation')
if (sitSpan) {
  const slice = src.slice(sitSpan.start, sitSpan.end)
  const re = /\bpolitics\s*:\s*fact\s*\(/g
  let m
  while ((m = re.exec(slice))) {
    const arg1Start = sitSpan.start + m.index + m[0].length
    const v1 = readValue(arg1Start)
    if (!v1.hasLiteral) continue
    const comma = skipWs(v1.end)
    if (src[comma] !== ',') continue
    const v2 = readValue(comma + 1)
    if (!v2.hasLiteral) continue
    checkSourceLiteral(v2.text, lineAt(comma + 1))
  }
}
if (sourceFails.length === 0) ok.push(`sources  ${sourceCount} named (《》/『』)`)
else problems.push({ cat: 'sources', detail: sourceFails, n: sourceFails.length })

// --- 5) wiring: route years vs event years; territory ids vs domain ids ------
const wireFails = []
const routeYears = new Set([
  ...yearsIn(bodyOf(/\bconst\s+routes\b[^=]*=\s*\[/, 'auto')),
  ...yearsIn(bodyOf(/\broutes\s*:\s*\[/, 'auto')),
])
const eventYears = new Set([
  ...yearsIn(bodyOf(/\bconst\s+events\b[^=]*=\s*\[/, 'auto')),
  ...yearsIn(bodyOf(/\bevents\s*:\s*\[/, 'auto')),
])
if (routeYears.size && eventYears.size) {
  for (const y of routeYears) if (!eventYears.has(y)) wireFails.push(`route-year-no-event ${y}`)
}
// territory domain keys (literal ids only) must exist in domains ids
const domainsBody = bodyOf(/\bdomains\s*:/, '[')
const domainIds = new Set()
if (domainsBody) for (const m of domainsBody.matchAll(/id:\s*["']([^"']+)["']/g)) domainIds.add(m[1])
const terrBody = bodyOf(/\bterritoryByYear\s*:\s*\{/, 'auto')
const terrKeys = new Set()
if (terrBody) {
  for (const m of terrBody.matchAll(/\[\s*["']([^"']+)["']\s*,/g)) terrKeys.add(m[1])
  for (const m of terrBody.matchAll(/["']([^"']+)["']\s*:/g)) terrKeys.add(m[1])
}
if (domainIds.size && terrKeys.size) {
  for (const k of terrKeys) if (!domainIds.has(k)) wireFails.push(`territory-id-off-list ${k}`)
}
if (wireFails.length === 0) {
  const dnote = domainIds.size ? '' : ' (domains imported)'
  ok.push(`wiring  routes+domains${dnote}`)
} else problems.push({ cat: 'wiring', detail: wireFails, n: wireFails.length })

// --- 6) era id must be lowercase letters only --------------------------------
const eraM = src.match(/:\s*\w*Pack\w*\s*=\s*\{[\s\S]*?\bid:\s*(['"])([^'"]+)\1/)
const eraId = eraM ? eraM[2] : null
if (eraId === null) ok.push('era-id  n/a')
else if (/^[a-z]+$/.test(eraId)) ok.push(`era-id  ${eraId}`)
else problems.push({ cat: 'era-id', detail: [`"${eraId}" not [a-z]+`], n: 1 })

// --- print (<= 20 lines) -----------------------------------------------------
console.log(`country_check  ${name}`)
for (const o of ok) console.log(`\u2713 ${o}`)
for (const p of problems)
  console.log(`\u2717 ${p.cat}  (${p.n}) ${p.detail.slice(0, 4).join(', ')}`)
const fail = problems.length > 0
console.log(fail ? 'FAIL' : 'PASS')
process.exit(fail ? 1 : 0)