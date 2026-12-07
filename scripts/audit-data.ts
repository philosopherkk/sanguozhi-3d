/**
 * 三國志專題（184–280）資料稽核。只列違規，不改資料。
 * 執行：npm run audit:data
 */

import {
  readFileSync,
  readdirSync,
  writeFileSync,
  type Dirent,
} from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import battles from '../src/data/battles.json' with { type: 'json' }
import factions from '../src/data/factions.json' with { type: 'json' }
import people from '../src/data/people.json' with { type: 'json' }
import population from '../src/data/population.json' with { type: 'json' }
import timeline from '../src/data/timeline.json' with { type: 'json' }
import { FACTION_ARTICLES } from '../src/data/factionArticles.ts'
import { SANGUO_SITUATION } from '../src/data/factionSituation.ts'
import { CHINA_MARCH_ROUTES, FRONTIER_ZONES } from '../src/data/marchRoutes.ts'
import { PERSON_PROFILES } from '../src/data/personProfiles.ts'
import { READING_LAYERS } from '../src/data/readingLayers.ts'
import { timelineDetailFor } from '../src/data/timelineDetails.ts'
import {
  UNREGISTERED_AFTER_280,
  UNREGISTERED_AFTER_280_LEAD_SOURCE,
  wuxiLegendNote,
} from '../src/data/unregisteredHouseholds.ts'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = join(__dirname, '..')

const YEAR_MIN = 184
const YEAR_MAX = 280

/** 正史主 source 允許書名（#16：宋書僅可作 note 後代史回溯） */
const PRIMARY_BOOK_MARKERS = ['三國志', '後漢書', '資治通鑑', '晉書', '裴注'] as const

const YANYI_TROPE_WARN = [
  '草船借箭',
  '空城計',
  '桃園結義',
  '溫酒斬華雄',
  '連環計',
] as const

/** 簡體專用字（與繁體不同碼位；不含繁簡同形如「表」「西」） */
const SIMPLIFIED_ONLY_RE =
  /[国学会长门东车为发时这来过说们么没东习欢进还电点产见飞风仪汉边变气团万与专书页齐广庄庆击补网对队阳阴隐显灵虽虫医药总画线战观舰]/u
// 2026-11-08 補入「战／观／舰」：gen_civil_war.py 曾把「三大战役」寫進產物，
// 而本閘門當時掃唔到，直到把生成器輸出與已提交 pack 對跑先發現（見 docs/PORT_FROM_LEGACY.md）。
// 2026-11-23 抽走「西」：佢繁簡同形，一直喺字表入面，同上面句註解直接矛盾。
// 後果實測：30 處假 warn（東漢、西漢／巴西／YearScrubber 註解），仲逼到其他
// agent 為「避開簡體字探針」刪走正文「、西漢」（commit 2bddae2d）——閘門誤報
// 唔止係噪音，佢會把合法內容剷走。成對探針見下面 `--teeth` 探針段。
// 2026-12-07 抽走「云」：佢係古典「曰」義嘅正體本字（U+4E91，子曰詩云、傳云、紀云），
// 同「雲」朵之簡化字（U+96F2）係兩回事——「云」根本不屬「簡體專用字」，卻一直被無條件
// 標記，令 accuracy 分支七處古典「云＝曰」note（董卓傳云、紀云、僅云、異文云云）全部
// 假 warn（收割 20261207 實測 20→26 嘅主因）。與「西」同例：誤報會把合法內容剷走。
// 成對探針（傳云、紀云、僅云）釘住「古典云用法不許再咬」。

/**
 * 粵語語氣字：repo 規則（AGENTS.md）規定資料欄位、程式註釋與 UI 文案
 * 一律用書面語，只有回覆使用者時才可使用粵語口語。
 */
const COLLOQUIAL_RE = /[嘅咗佢喺冇咩噉嚟嘢唔]/u
// 2026-11-23 補「唔」：audit-chars 嘅 CANTONESE 表有佢，本檔冇——同一個口語字
// 兩支閘門一口徑先唔會漏。補前實測語料 0 命中，warn 基線唔會升。

// ── --teeth：成對探針（2026-11-23）──
// 本閘門嘅教訓同 audit:chars 一樣：淨寫「要偵到」嗰邊，抽走半個字表都照樣全綠；
// 而「西」入咗字表呢單事故證明了**必須連「唔准誤報」嗰邊都釘**。
// 兩邊都係 fixture 名單，唔靠生產資料（其他 agent 改數據會令斷言飄移）。
// 探針跑完即退出，唔會覆寫 docs/AUDIT.md。
if (process.argv.slice(2).includes('--teeth')) {
  let teethFail = 0
  const t = (name: string, ok: boolean) => {
    if (!ok) {
      teethFail += 1
      console.log(`  ✗ ${name}`)
    }
  }
  // 探針數量斷言：抽走探針＝抽走牙（同 teeth-mutations harness 嘅 min 一樣嘅防線）。
  const MUST_BITE = ['汉', '东汉', '这是', '说不完', '我们', '战争', '头发']
  const MUST_NOT_BITE = ['西漢', '巴西', '西服', '表格', '東西', '傳云', '紀云', '僅云']
  t('探針名單縮水（MUST_BITE < 7）', MUST_BITE.length >= 7)
  t('探針名單縮水（MUST_NOT_BITE < 5）', MUST_NOT_BITE.length >= 5)
  for (const s of MUST_BITE) t(`簡體表偵唔到：「${s}」`, SIMPLIFIED_ONLY_RE.test(s))
  for (const s of MUST_NOT_BITE) t(`簡體表誤報繁簡同形／正體詞：「${s}」`, !SIMPLIFIED_ONLY_RE.test(s))
  // 粵語表同成對口徑：口語字要偵到，繁簡同形／形近的正體字唔准誤報。
  const COL_BITE = ['嘅', '唔', '冇']
  const COL_NOT_BITE = ['其中', '來自', '矛盾']
  t('粵語探針縮水（COL_BITE < 3）', COL_BITE.length >= 3)
  for (const s of COL_BITE) t(`粵語表偵唔到：「${s}」`, COLLOQUIAL_RE.test(s))
  for (const s of COL_NOT_BITE) t(`粵語表誤報正體詞：「${s}」`, !COLLOQUIAL_RE.test(s))
  console.log(`\naudit:data --teeth — 失敗 ${teethFail} 項`)
  process.exit(teethFail ? 1 : 0)
}

type Level = 'fail' | 'warn'

interface Issue {
  level: Level
  code: string
  location: string
  message: string
}

const issues: Issue[] = []

function add(level: Level, code: string, location: string, message: string) {
  issues.push({ level, code, location, message })
}

function hasSourceShape(source: string): boolean {
  if (!source.trim()) return false
  if (!source.includes('《')) return false
  return /[·卷篇傳紀志書]/.test(source)
}

function bookTitlesIn(source: string): string[] {
  const titles: string[] = []
  const re = /《([^》]+)》/g
  let m: RegExpExecArray | null
  while ((m = re.exec(source)) !== null) {
    titles.push(m[1]!)
  }
  return titles
}

function titleMatchesPrimary(title: string): boolean {
  if (title.includes('裴注')) return true
  // 《魏書·夏侯淵傳》《蜀書·黃忠傳》《吳書·周瑜傳》格式即《三國志》卷次篇名
  // （本 repo 慣例；北朝《魏書》單稱不會帶「·某傳」篇名後綴）。
  if (/^(魏書|蜀書|吳書)·/.test(title)) return true
  return PRIMARY_BOOK_MARKERS.some(
    (m) => m !== '裴注' && title.includes(m),
  )
}

/** 「《三國志·蜀書·諸葛亮傳》注引《漢晉春秋》」式：次要書名跟在注引之後，屬裴注途徑。 */
function isPeizhuCited(source: string, title: string): boolean {
  if (!source.includes('三國志')) return false
  const idx = source.indexOf('注引')
  return idx >= 0 && source.indexOf(`《${title}》`, idx) > idx
}

function auditSourceField(
  location: string,
  source: unknown,
  note: unknown,
  opts?: { skipAllowlist?: boolean },
) {
  if (typeof source !== 'string' || !source.trim()) {
    add('fail', 'source-missing', location, '缺少非空 source（須含書名＋卷／篇）')
    return
  }
  if (!hasSourceShape(source)) {
    add(
      'fail',
      'source-format',
      location,
      `source 格式不符（須含《書名·卷／篇》）：${source.slice(0, 80)}`,
    )
  }
  if (source.includes('宋書')) {
    add(
      'fail',
      'source-songshu-primary',
      location,
      '宋書不得列為主 source；應移入 note 並標「後代史回溯」',
    )
  }
  if (opts?.skipAllowlist) return
  for (const title of bookTitlesIn(source)) {
    if (title.includes('宋書')) continue
    if (isPeizhuCited(source, title)) continue
    if (!titleMatchesPrimary(title)) {
      add(
        'warn',
        'source-allowlist',
        location,
        `source 含非主允許書名《${title}》（允許：三國志、裴注、後漢書、資治通鑑、晉書）`,
      )
    }
  }
  if (
    typeof note === 'string' &&
    note.includes('宋書') &&
    !note.includes('後代史回溯')
  ) {
    add(
      'warn',
      'note-songshu-tag',
      location,
      'note 引用宋書但未標「後代史回溯」',
    )
  }
}

function auditDisputed(location: string, obj: Record<string, unknown>) {
  if (obj.disputed === true) {
    const note = obj.note
    if (typeof note !== 'string' || !note.trim()) {
      add('fail', 'disputed-no-note', location, 'disputed:true 須有 note')
    }
  }
}

function auditYearField(location: string, year: unknown, strict: boolean) {
  if (typeof year !== 'number' || Number.isNaN(year)) return
  if (year < YEAR_MIN || year > YEAR_MAX) {
    add(
      strict ? 'fail' : 'warn',
      'year-range',
      location,
      `year ${year} 不在 ${YEAR_MIN}–${YEAR_MAX}`,
    )
  }
}

function walkWithSource(
  value: unknown,
  location: string,
  opts?: { yearStrict?: boolean; skipAllowlist?: boolean },
) {
  if (Array.isArray(value)) {
    value.forEach((item, i) =>
      walkWithSource(item, `${location}[${i}]`, opts),
    )
    return
  }
  if (!value || typeof value !== 'object') return
  const obj = value as Record<string, unknown>
  if (typeof obj.source === 'string') {
    auditSourceField(location, obj.source, obj.note, opts)
    auditDisputed(location, obj)
    if ('year' in obj) {
      auditYearField(location, obj.year, opts?.yearStrict ?? false)
    }
  }
  for (const [k, v] of Object.entries(obj)) {
    walkWithSource(v, `${location}.${k}`, opts)
  }
}

const YANYI_ALLOW_MARKER = 'lint-allow:yanyi'

function lineHasYanyiAllow(lines: string[], lineIndex: number): boolean {
  const line = lines[lineIndex] ?? ''
  if (line.includes(YANYI_ALLOW_MARKER)) return true
  if (lineIndex > 0 && lines[lineIndex - 1]?.includes(YANYI_ALLOW_MARKER)) {
    return true
  }
  return false
}

function collectDataSourceFiles(dir: string, relPrefix: string, out: string[]) {
  let entries: Dirent[]
  try {
    entries = readdirSync(dir, { withFileTypes: true })
  } catch {
    return
  }
  for (const ent of entries) {
    const rel = `${relPrefix}/${ent.name}`
    const full = join(dir, ent.name)
    if (ent.isDirectory()) {
      collectDataSourceFiles(full, rel, out)
    } else if (
      ent.name.endsWith('.json') ||
      (ent.name.endsWith('.ts') && !ent.name.endsWith('.d.ts'))
    ) {
      out.push(rel)
    }
  }
}

/** 演義關鍵字：逐行掃描原始檔，同行或上一行含 lint-allow:yanyi 則略過（供反駁演義之 note 使用） */
function scanDataFilesForYanyi() {
  const files: string[] = []
  collectDataSourceFiles(join(ROOT, 'src/data'), 'src/data', files)
  for (const rel of files) {
    let text: string
    try {
      text = readFileSync(join(ROOT, rel), 'utf8')
    } catch {
      continue
    }
    const lines = text.split('\n')
    for (let i = 0; i < lines.length; i++) {
      if (lineHasYanyiAllow(lines, i)) continue
      for (const trope of YANYI_TROPE_WARN) {
        if (lines[i]!.includes(trope)) {
          add(
            'warn',
            'yanyi-trope',
            `${rel}:${i + 1}`,
            `可能為演義情節用語：「${trope}」`,
          )
        }
      }
    }
  }
}

function scanStringsForSimplified(value: unknown, location: string) {
  if (typeof value === 'string') {
    if (SIMPLIFIED_ONLY_RE.test(value)) {
      const chars = [...new Set(value.match(SIMPLIFIED_ONLY_RE) ?? [])].join('')
      add(
        'warn',
        'simplified-han',
        location,
        `疑似簡體字：${chars}`,
      )
    }
    if (COLLOQUIAL_RE.test(value)) {
      const chars = [...new Set(value.match(COLLOQUIAL_RE) ?? [])].join('')
      add(
        'warn',
        'colloquial-han',
        location,
        `資料欄位含粵語語氣字，應改書面語：${chars}`,
      )
    }
    return
  }
  if (Array.isArray(value)) {
    value.forEach((item, i) =>
      scanStringsForSimplified(item, `${location}[${i}]`),
    )
    return
  }
  if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) {
      scanStringsForSimplified(v, `${location}.${k}`)
    }
  }
}

function collectTsxFiles(dir: string, out: string[]) {
  let entries: Dirent[]
  try {
    entries = readdirSync(dir, { withFileTypes: true })
  } catch {
    return
  }
  for (const ent of entries) {
    const full = join(dir, ent.name)
    if (ent.isDirectory()) collectTsxFiles(full, out)
    else if (ent.name.endsWith('.tsx')) out.push(full)
  }
}

function scanUiFiles() {
  const files: string[] = []
  collectTsxFiles(join(ROOT, 'src/components'), files)
  files.push(join(ROOT, 'src/SanguozhiApp.tsx'))
  const seen = new Set<string>()
  for (const file of files) {
    if (seen.has(file)) continue
    seen.add(file)
    let text: string
    try {
      text = readFileSync(file, 'utf8')
    } catch {
      continue
    }
    if (SIMPLIFIED_ONLY_RE.test(text)) {
      const chars = [...new Set(text.match(SIMPLIFIED_ONLY_RE) ?? [])].join('')
      add(
        'warn',
        'simplified-ui',
        file.replace(ROOT + '/', ''),
        `UI 檔疑似簡體字：${chars}`,
      )
    }
  }
}

/**
 * 全 src 掃描粵語語氣字（含程式註釋）。資料檔另由 scanStringsForSimplified
 * 逐欄位報告，此處跳過 src/data 與各 data 目錄，避免重複計數。
 */
function scanColloquialInSource() {
  const files: string[] = []
  const walk = (dir: string) => {
    let entries: Dirent[]
    try {
      entries = readdirSync(dir, { withFileTypes: true })
    } catch {
      return
    }
    for (const ent of entries) {
      const full = join(dir, ent.name)
      if (ent.isDirectory()) walk(full)
      else if (ent.name.endsWith('.ts') || ent.name.endsWith('.tsx')) files.push(full)
    }
  }
  walk(join(ROOT, 'src'))
  for (const file of files) {
    const rel = file.replace(ROOT + '/', '')
    if (rel.startsWith('src/data/') || rel.includes('/data/')) continue
    let text: string
    try {
      text = readFileSync(file, 'utf8')
    } catch {
      continue
    }
    const chars = [...new Set(text.match(COLLOQUIAL_RE) ?? [])].join('')
    if (chars) {
      add('warn', 'colloquial-source', rel, `含粵語語氣字，應改用書面語：${chars}`)
    }
  }
}

// --- 資料集 ---

walkWithSource(battles, 'src/data/battles.json', { yearStrict: true })
walkWithSource(timeline, 'src/data/timeline.json', { yearStrict: true })
walkWithSource(people, 'src/data/people.json')
walkWithSource(population, 'src/data/population.json', { yearStrict: false })
walkWithSource(factions, 'src/data/factions.json')

for (const [i, route] of CHINA_MARCH_ROUTES.entries()) {
  const loc = `src/data/marchRoutes.ts:CHINA_MARCH_ROUTES[${i}] (${route.id})`
  auditSourceField(loc, route.source, undefined)
  auditYearField(loc, route.year, true)
}

for (const [i, zone] of FRONTIER_ZONES.entries()) {
  const loc = `src/data/marchRoutes.ts:FRONTIER_ZONES[${i}] (${zone.id})`
  if ('source' in zone && typeof zone.source === 'string') {
    auditSourceField(loc, zone.source, undefined)
  }
}

walkWithSource(PERSON_PROFILES, 'src/data/personProfiles.ts')
walkWithSource(FACTION_ARTICLES, 'src/data/factionArticles.ts')
walkWithSource(SANGUO_SITUATION, 'src/data/factionSituation.ts')
walkWithSource(UNREGISTERED_AFTER_280, 'src/data/unregisteredHouseholds.ts')
auditSourceField(
  'src/data/unregisteredHouseholds.ts:LEAD_SOURCE',
  UNREGISTERED_AFTER_280_LEAD_SOURCE,
  undefined,
)

for (const row of timeline) {
  const detail = timelineDetailFor(row.id)
  if (detail) {
    walkWithSource(detail, `src/data/timelineDetails.ts:${row.id}`)
  }
}

scanDataFilesForYanyi()

scanStringsForSimplified(battles, 'src/data/battles.json')
scanStringsForSimplified(timeline, 'src/data/timeline.json')
scanStringsForSimplified(people, 'src/data/people.json')
scanStringsForSimplified(population, 'src/data/population.json')
scanStringsForSimplified(READING_LAYERS, 'src/data/readingLayers.ts')
scanStringsForSimplified(SANGUO_SITUATION, 'src/data/factionSituation.ts')
scanStringsForSimplified(UNREGISTERED_AFTER_280, 'src/data/unregisteredHouseholds.ts')
scanStringsForSimplified(wuxiLegendNote(280), 'unregisteredHouseholds.wuxiLegendNote')

scanUiFiles()
scanColloquialInSource()

// --- 報告 ---

const fails = issues.filter((i) => i.level === 'fail')
const warns = issues.filter((i) => i.level === 'warn')

const byCode = (list: Issue[]) => {
  const m = new Map<string, number>()
  for (const i of list) {
    m.set(i.code, (m.get(i.code) ?? 0) + 1)
  }
  return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0]))
}

function formatList(list: Issue[]): string {
  if (list.length === 0) return '_（無）_\n'
  return (
    list
      .map(
        (i) =>
          `- **${i.code}** · \`${i.location}\` — ${i.message}`,
      )
      .join('\n') + '\n'
  )
}

const generatedAt = new Date().toISOString()

const md = `# 三國志資料稽核報告

由 \`npm run audit:data\` 產生。範圍：\`src/data/\` 三國專題（184–280），另掃描 \`SanguozhiApp\` 與 \`src/components/**\` 簡體字。

**產生時間：** ${generatedAt}

## 摘要

| 級別 | 數量 |
|------|------|
| fail | ${fails.length} |
| warn | ${warns.length} |

### fail 按 code

${byCode(fails).map(([c, n]) => `- \`${c}\`: ${n}`).join('\n') || '_（無）_'}

### warn 按 code

${byCode(warns).map(([c, n]) => `- \`${c}\`: ${n}`).join('\n') || '_（無）_'}

## 規則

1. 每筆含 \`source\` 的資料列須非空，且含《書名·卷／篇》。
2. \`disputed: true\` 須有 \`note\`。
3. 事件／戰役／行軍 \`year\` 須在 184–280（人口對照年等例外為 warn）。
4. 主 \`source\` 允許：三國志、裴注、後漢書、資治通鑑、晉書；**宋書** 僅可出現在 \`note\` 並標「後代史回溯」。
5. 演義專屬情節（草船借箭、空城計、桃園結義、溫酒斬華雄、連環計）→ warn（三顧茅廬不在此列）；反駁演義之 note 可在同行或上一行加 \`// lint-allow:yanyi\`。
6. 簡體專用字（curated S-set）→ warn。
7. 粵語語氣字（嘅、咗、佢、喺、冇、咩、噉、嚟、嘢）→ warn；資料欄位、程式註釋與 UI 文案一律套用書面語，僅回覆使用者時可用粵語口語。

## fail 明細

${formatList(fails)}

## warn 明細

${formatList(warns)}

---

稽核腳本：\`scripts/audit-data.ts\`（\`node --experimental-strip-types\`）。CI 見 \`.github/workflows/audit.yml\`。
`

writeFileSync(join(ROOT, 'docs/AUDIT.md'), md, 'utf8')

console.log(`audit:data — fail ${fails.length}, warn ${warns.length}`)
console.log(`Report: docs/AUDIT.md`)

if (fails.length > 0) {
  process.exitCode = 1
}
