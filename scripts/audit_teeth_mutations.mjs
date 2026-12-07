#!/usr/bin/env node
/**
 * 突變測試：證明四支 `--teeth` 閘門本身有牙（2026-11-14 使用者裁定入庫；
 * 2026-11-15 第十二輪補入 audit:mobile——佢嘅六條注入探針此前冇任何東西驗證過；
 * 2026-11-23 補入 audit:data——簡體表混入繁簡同形「西」誤報 30 處，舊牙口連
 *   「唔准誤報」嗰邊都冇，逼到其他 agent 刪正文避閘，呢組成對突變係直接回歸）。
 *
 * 點解要呢支：`audit:map --teeth`、`audit:chars --teeth`、`audit:mobile --teeth` 與
 * `audit:data --teeth`
 * 都係「注入壞樣本 → 必須報紅」，但判斷用嘅係**同一支閘門**。所以一旦有人把規則
 * 改弱——正則收細、豁免放大、字表抽走一個字、註冊表來源檔名打錯——teeth 會跟住
 * 變橡皮章而照樣全綠（本專案已記過五次同一根因）。
 * 唯一嘅證法係主動破壞規則本身，睇 teeth 會唔會叫。
 *
 * 安全設計（硬性要求）：**永遠唔改 tracked 檔**。所有突變都發生喺 mkdtemp 的副本上。
 * 收工時逐檔比對「我哋抄落嘅原文」：內容等於我哋寫過嘅突變本＝洩漏（硬紅）；
 * 其他改動一律當外部（第二個 process 同時喺呢支工作區落盤），只提示唔判紅。
 *   （12-01 改：舊版用全倉 `git status --porcelain` 前後對照，代理喺同一支工作區
 *     commit 就會把佢嘅改動算到本閘門頭上 → 假紅。判「邊個改嘅」應該用內容，唔好用地圖。）
 *   （教訓：之前 temp 目錄嗰支 python 版係直接改 scripts/audit_map_accuracy.mjs，
 *     中途斷喺會留低半改狀態；teeth_chars.py 更係喺 src/ 落盤注入檔，會被 `git add -A` 誤收。）
 *
 * 用法：npm run audit:teeth-mutations            （四組都跑）
 *       npm run audit:teeth-mutations -- --only=map|chars|mobile|data
 *
 * 口徑：末行 `audit:teeth-mutations — 失敗 N 項` 係 scripts/gate-ci.mjs 抓嘅指標，改格式要一起改。
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { dirname, join, sep } from 'node:path'
import { tmpdir } from 'node:os'
import { spawnSync } from 'node:child_process'

const ROOT = process.cwd()
const argv = process.argv.slice(2)
const ONLY = (argv.find((a) => a.startsWith('--only=')) ?? `--only=all`).slice('--only='.length)

/**
 * 我哋抄入副本嘅原文（rel → 內容）同寫過嘅全部突變本。收工時靠呢兩份嘢判「髒係邊個整嘅」，
 * 唔好再靠全倉 porcelain 前後對照——嗰種判法會因為第二個 process 同時喺呢個 worktree 落盤
 * 而假紅（11-30 實錄：代理喺同一支工作區 commit，本閘門把佢嘅改動算到我哋頭上）。
 * 本腳本永遠只寫 mkdtemp 副本，所以「邊個改嘅」是可以準則判出嚟嘅：
 * 內容等於我哋寫過嘅突變本＝我哋洩漏（硬紅）；其他改動＝外部，只提示。
 */
const pristine = new Map()
const mutatedTexts = new Set()
let dirPrefix = ''
const read = (rel) => {
  const text = readFileSync(join(ROOT, rel), 'utf8')
  if (!pristine.has(rel)) pristine.set(rel, text)
  return text
}
const write = (abs, text) => {
  mkdirSync(dirname(abs), { recursive: true })
  writeFileSync(abs, text, 'utf8')
  if (dirPrefix && abs.startsWith(dirPrefix)) mutatedTexts.add(text)
}

/**
 * 突變一律用「檔內唯一字串」做錨點。錨點不再唯一（通常是 0 次＝規則被人改寫走咗）
 * 一律算失敗，唔可以靜靜跳過——跳過就係假綠。
 */
function mutate(src, m) {
  if (m.re) {
    const [body, flags = ''] = m.re
    const all = new RegExp(body, flags.includes('g') ? flags : `${flags}g`)
    const n = [...src.matchAll(all)].length
    if (n !== 1) return { text: src, err: `錨點出現 ${n} 次：${m.name}` }
    return { text: src.replace(new RegExp(body, flags), () => m.to), err: null }
  }
  const n = src.split(m.find).length - 1
  if (n !== 1) return { text: src, err: `錨點出現 ${n} 次：${m.name}` }
  return { text: src.replace(m.find, () => m.to), err: null }
}

/** 用閘門自己嗰行指標（同 gate-ci 一樣嘅口徑）；解析唔到一律當 -1（工具壞，唔算咬到）。 */
function failsOf(out, metric) {
  const m = out.match(metric)
  return m ? Number(m[1]) : -1
}

function gitStatus() {
  const r = spawnSync('git', ['status', '--porcelain'], { cwd: ROOT, encoding: 'utf8' })
  return (r.stdout || '').trim()
}

const SUITES = [
  {
    name: 'map',
    gate: 'audit:map --teeth',
    min: 18,
    metric: /失敗 (\d+) 項/,
    /** 副本唔需要任何 repo 檔：註冊表一律由 cwd（=repo 根）讀，故 spawn 時 cwd 要係 repo。 */
    stage(dir) {
      const file = join(dir, 'map', 'audit_map_accuracy.mjs')
      write(file, read('scripts/audit_map_accuracy.mjs'))
      return { file, spawn: (f) => spawnSync(process.execPath, [f, '--teeth'], { cwd: ROOT, encoding: 'utf8' }) }
    },
    mutations: [
      { name: 'ID_Q 淨單引號（產生器嘅雙引號 id 又出局）', re: [/^const ID_Q = .*$/, 'm'],
        to: String.raw`const ID_Q = /\bid:\s*'([\p{Script=Han}\w-]+)'/gu` },
      { name: 'ID_Q 淨 ASCII（中文 id 成批失明）', re: [/^const ID_Q = .*$/, 'm'],
        to: String.raw`const ID_Q = /\bid:\s*['"]([\w-]+)['"]/g` },
      { name: '唔解析識別碼引用（territoryByYear: CONTROL）',
        find: "const body = m[2] === '{' ? blockBody(t, m.index + m[0].length - 1) : namedObjectBody(t, m[2])",
        to: "const body = m[2] === '{' ? blockBody(t, m.index + m[0].length - 1) : ''" },
      { name: '唔認常數值（im_x: F.jp 呢類）', find: String.raw`(?:'[^']*'|"[^"]*"|[A-Za-z_$][\w$.]*)`,
        to: String.raw`(?:['"]([\w-]+)['"]|[A-Za-z_$][\w$.]*)` },
      { name: '抽走 territory-id-off-canvas 規則',
        find: 'const offCanvas = [...keys].filter((id) => !warGeoIds.has(id) && !localIds.has(id))',
        to: 'const offCanvas = []' },
      { name: 'WAR_THEATRE 收窄（朝鮮之役出局）',
        find: String.raw`/^src\/japanEras\/packs\/(modernJapanPack|imjinWar)\.ts$/`,
        to: String.raw`/^src\/japanEras\/packs\/(modernJapanPack)\.ts$/` },
      { name: 'WAR_THEATRE 放寬（越界食其他 pack）',
        find: String.raw`/^src\/japanEras\/packs\/(modernJapanPack|imjinWar)\.ts$/`,
        to: String.raw`/^src\/japanEras\/packs\/[\w-]+\.ts$/` },
      { name: '抽走 NON_DOMAIN_KEYS 跳過表（metadata 鍵變誤判）',
        find: 'if (NON_DOMAIN_KEYS.has(m[1])) continue', to: 'void 0' },
      { name: '環檔正則唔認引號鍵（japanEraRings 失明）',
        find: String.raw`addFrom('src/geo/japanEraRings.ts', /"([a-z_0-9]+)"\s*:\s*\[/g)`,
        to: String.raw`addFrom('src/geo/japanEraRings.ts', /\b([a-z_0-9]+):\s*\[/g)` },
      { name: 'd0–d27 來源換返 jpDomains（佢只係 id: d.id）',
        find: "addFrom('src/sengoku/data/tracedDomains.ts', ID_Q)",
        to: "addFrom('src/japanEras/jpDomains.ts', ID_Q)" },
      { name: '註冊表來源檔名打錯（安靜少一批 id）',
        find: "addFrom('src/geo/imjinTerritory.ts', ID_Q, warGeoIds)",
        to: "addFrom('src/geo/imjinTerritoryy.ts', ID_Q, warGeoIds)" },
      { name: '掃描 root 收細（大部分 pack 喺閘門外）',
        find: "const files = walk(join(SCAN_ROOT, 'src'))",
        to: "const files = walk(join(SCAN_ROOT, 'src/japanEras'))" },
      { name: 'localIds 收返寬鬆（事件／路線／勢力 id 撞名即假綠）',
        find: 'const localIds = localDomainIds(t)',
        to: String.raw`const localIds = new Set([...t.matchAll(/\bid:\s*['"]([\w-]{2,40})['"]/g)].map((m) => m[1]))` },
      { name: "controlKeys 冇 u flag（\\p{Script=Han} 變普通字元集）", find: `'gu',`, to: `'g',` },
      { name: 'provinces 由註冊表消失（中文 id 嗰批）',
        find: "addFrom('src/data/provinces.ts', ID_Q)", to: '// 突變：provinces 唔再入表' },
      { name: '抽走註冊表探針 幽州（默默減少探針）',
        find: "    幽州: 'provinces.ts（中國州郡，id 係 CJK）',", to: '' },
      { name: 'localDomainIds 永遠返空（假紅方向：誤殺真 pack）',
        find: 'function localDomainIds(text) {', to: 'function localDomainIds(text) {\n  if (text) return new Set()' },
      { name: 'localDomainIds 唔再睇幾何（變返寬鬆）',
        find: 'text.slice(open, m.index).matchAll(', to: 'text.matchAll(' },
    ],
  },
  {
    name: 'chars',
    gate: 'audit:chars --teeth',
    min: 30,
    metric: /失敗 (\d+) 項/,
    /** 副本要喺 `<tmp>/chars/` 重鋪成縮小版 repo：佢會 own import.meta.dirname 去搵
     *  `./lib/gate-baseline.ts` 與 `../reports/chars-allowlist.json`；缺一個就係假紅。 */
    stage(dir) {
      const base = join(dir, 'chars')
      const file = join(base, 'scripts', 'audit-chars.ts')
      write(file, read('scripts/audit-chars.ts'))
      write(join(base, 'scripts', 'lib', 'gate-baseline.ts'), read('scripts/lib/gate-baseline.ts'))
      write(join(base, 'reports', 'chars-allowlist.json'), read('reports/chars-allowlist.json'))
      // 2026-11-25 補：audit-chars 會讀同目錄的 gate-ci.mjs（核對兩條 selfcheck 閘門仍有註冊），
      // 副本缺這檔就 fail-closed 報紅 → 控制項假紅。照 lib／allowlist 的慣例一併鋪進去。
      write(join(base, 'scripts', 'gate-ci.mjs'), read('scripts/gate-ci.mjs'))
      return {
        file,
        spawn: (f) =>
          spawnSync(process.execPath, ['--experimental-strip-types', f, '--teeth'], { cwd: ROOT, encoding: 'utf8' }),
      }
    },
    mutations: [
      { name: 'maskNearKana 半徑放寬（等於返轉頭整行跳過）',
        find: 'kana.some((k) => Math.abs(k - i) < 4)', to: 'kana.some((k) => Math.abs(k - i) < 400)' },
      { name: 'maskNearKana 完全唔遮蔽（日文原字全部變錯字）',
        find: 'kana.some((k) => Math.abs(k - i) < 4)', to: 'false' },
      // 要引用閘門嘅目標錯字，一律用 \uXXXX 轉義，唔准為新檔開「按檔名豁免」——
      // 豁免範圍太大就等於失明（audit:chars 嘅五次根因）。U+5BF9 對、U+6238 日式新字。
      { name: 'HARD 抽走最常見簡體字 U+5BF9（字表覆蓋率退化）', find: "\u5bf9: '對', ", to: '' },
      { name: 'HARD 抽走日本新字 U+6238', find: "\u6238: '戶', ", to: '' },
      // 第十四輪（2026-11-25）：「噶U+53A6」呢類簡體形溜過閘門後補入嘅字級條目。抽走佢 →
      // audit-chars --teeth 嘅「U+53A6 必須咬到」未咬到 ＋ 源碼守門「HARD 表含 U+53A6→U+5EC8」報紅。
      // ⚠ 廈 係 U+5EC8 唔係 U+5ECA（本檔第一版寫錯 codepoint，突變搵唔到錨點先至露餡）
      { name: 'HARD 抽走 U+53A6（廈 字級條目退化 → 簡體形溜過）',
        find: "\u53a6: '\u5ec8',", to: '' },
      { name: '粵語豁免過寬（isAgentWorkspace 恒真 → 網站文字都放行）',
        find: 'function isAgentWorkspace(p: string): boolean {',
        to: 'function isAgentWorkspace(p: string): boolean {\n  return true // 突變' },
      { name: '粵語豁免過窄（恒假 → docs/scripts 一夜變紅）',
        find: 'function isAgentWorkspace(p: string): boolean {',
        to: 'function isAgentWorkspace(p: string): boolean {\n  return false // 突變' },
      { name: '預設掃描根目錄失去 docs（整輪正體化喺閘門外）',
        find: "const roots = positional.length ? positional : ['src', 'scripts', 'docs']",
        to: "const roots = positional.length ? positional : ['src', 'scripts']" },
      // ── chars-block 標記豁免（2026-11-14 納入 .py 時一併加嘅牙）──
      // 口徑要講準：`audit:chars --teeth` 只跑自己嘅探針、**唔掃 repo**，所以呢四條
      // 全部係由 teeth 內部的 chars-block 探針接住（豁免失效 → 探測表啲字外洩 → 探針紅）。
      // 副檔名嗰條唔同類：抽走 .py 係**靜默退化**，永遠唔會自己報紅，
      // 所以由 audit-chars 嘅源碼守門（掃描副檔名清單斷言）接住。
      { name: 'BLOCK_START 正則改錯（探測表豁免制空 → 成批錯字落地）', re: [/^const BLOCK_START = .*$/, 'm'],
        to: 'const BLOCK_START = /^\\s*(?:\\/\\/|#|\\*)\\s*chars-block-START\\b(.*)$/' },
      { name: 'BLOCK_END 正則改錯（豁免唔合攏，fail-closed 要叫）', re: [/^const BLOCK_END = .*$/, 'm'],
        to: 'const BLOCK_END = /^\\s*(?:\\/\\/|#|\\*)\\s*chars-block-END\\b/' },
      { name: '標記豁免直接唔生效（偵測表被人「正體化」都冇人叫）',
        find: 'if (blocks.covered.has(i)) return', to: 'void 0' },
      { name: '副檔名清單失去 .py（`处`／`径` 嗰類盲區迴歸）',
        find: "p.endsWith('.py') ||", to: "p.endsWith('.pyy') ||" },
      // ── JSON 欄位級豁免（2026-11-14 納入 .json 時一併加嘅牙）──
      // 呢一組每條都對得上 audit-chars --teeth 入面一條 JSON 探針：
      // 豁免制空 → 「引文欄唔報」變誤報；豁免過寬（入敘述欄／成行跳過）→ 「敘述欄照報」變未咬到。
      // 淨係得一個方向嘅探針係假牙：抽走半邊都會全綠。
      { name: '副檔名清單失去 .json（資料檔敘述一夜變閘門外）',
        find: "p.endsWith('.json')) &&", to: "p.endsWith('.jsonn')) &&" },
      { name: '欄位豁免制空（引文欄變返錯字：會逼人改壞引文原形）',
        find: "scanned = scanned.replace(CITE_VALUE, '')", to: "void CITE_VALUE // 突變：唔遮" },
      { name: '欄位豁免過寬（CITE_KEYS 入咗 note → 吞掉網站可見敘述）',
        find: "'id', 'label', 'source',", to: "'id', 'label', 'note', 'source'," },
      { name: '用成行跳過代替遮值（同行敘述欄跟住失明）',
        find: "if (f.endsWith('.json')) scanned = scanned.replace(CITE_VALUE, '')",
        to: "if (f.endsWith('.json') && CITE_VALUE.test(line)) return" },
      { name: '詞頭 locale 一致性抽走（中文條目用日文詞頭都冇人叫）',
        find: 'if (f.endsWith(\'.json\') && full.includes(\'"locale"\')',
        to: 'if (false && f.endsWith(\'.json\') && full.includes(\'"locale"\')' },
      // ── 豁免有錨（2026-11-14 第三輪：file＋char 粗粒度豁免嘅洞）──
      // 呢三條對應 audit-chars --teeth 入面四條 fixture 探針（有錨唔報／冇錨照報／
      // 冇 context 照報並講明係配置錯／錨太短照報）。
      { name: '豁免唔再睇錨（同檔同字變返全面放行）',
        find: 'const anchored = cands.find((a) => anchorOf(a).length >= ALLOW_CONTEXT_MIN && line.includes(anchorOf(a)))',
        to: 'const anchored = cands[0]' },
      { name: '豁免檔嘅配置檢查抽走（冇錨嘅豁免唔再算錯）',
        find: 'if (anchorOf(a).length < ALLOW_CONTEXT_MIN) {',
        to: 'if (false && anchorOf(a).length < ALLOW_CONTEXT_MIN) {' },
      { name: '錨長度下限放寬為 0（空字串變做萬能豁免）',
        find: 'const ALLOW_CONTEXT_MIN = 4', to: 'const ALLOW_CONTEXT_MIN = 0' },
      // ── 詞級規則（兩用字只能逐詞判）──
      // 字級 HARD 表收唔到呢批字（批准、皇后、里程、干係、党項 全部係正確字），所以簡體式寫法
      // 只能靠詞級名單。抽走迭代嘅對象 → 呢類成批溜走，探針同源碼守門都要報紅。
      { name: '詞級規則抽走（兩用字嘅簡體式寫法成批溜走）',
        find: 'for (const [word, fix] of Object.entries(HARD_WORDS)) {',
        to: 'for (const [word, fix] of [] as [string, string][]) {' },
      // 兩條結構約束（2026-11-14 第八輪）：張表有 75 個詞，刪走一組（再喺其他組加返詞補數）、
      // 或順手加個唔 related 嘅詞，現有資料都唔會報紅——只能靠「每組要有詞」同
      // 「每個詞要屬於一組」呢兩條守門。錨點一律用轉義：呢檔唔喺 audit-chars 嘅
      // SKIP_FILE 內，字面寫出目標錯字會被自己咬。
      { name: '刪走一整組兩用字規則（后 組）',
        find: "  \u4ee5\u540e: '\u4ee5\u5f8c', \u4e4b\u540e: '\u4e4b\u5f8c', \u7136\u540e: '\u7136\u5f8c', \u80cc\u540e: '\u80cc\u5f8c', \u540e\u9762: '\u5f8c\u9762',\n"
          + "  \u540e\u52e4: '\u5f8c\u52e4', \u540e\u8005: '\u5f8c\u8005', \u5148\u540e: '\u5148\u5f8c',\n", to: '' },
      { name: '詞級組名單抽走一支（規則變做無人認領）',
        find: "'\u5374', '\u5f81']",
        to: "'\u5374']" },
      // 2026-11-15 第十輪：\u5f81\u5175\u2192\u5fb5\u5175 係視語境字量出來的唯一真錯字（庫內 1 處／\u5fb5\u5175 43 處）。
      { name: '\u5169\u7528\u5b57\u8a5e\u8868\u62bd\u8d70 \u5f81\u5175\u2192\u5fb5\u5175\uff08\u65b0\u7d44\u552f\u4e00\u771f\u932f\u5b57\u5152\u53c8\u6d41\u51fa\uff09',
        find: "  \u5f81\u5175: '\u5fb5\u5175',\n", to: '' },
      { name: '詞表混入唔屬於任何組嘅詞（drift 無人查）',
        find: "  \u51b7\u5374: '\u51b7\u537b',",
        to: "  \u51b7\u5374: '\u51b7\u537b', \u9060\u5f81: '\u9060\u5f81', \u6771\u5f81: '\u6771\u5f81'," },
      // 詞典覆蓋率記錄表（2026-11-15 第九輪）：呢啲詞本身唔係錯字，掃到都唔會報，所以
      // 張表被清空、變做冇理由嘅萬能豁免、或同 HARD_WORDS 自我矛盾，行為斷言一律全綠。
      // 唯一嘅證法係破壞張表本身，睇源碼守門會唔會叫。
      { name: '覆蓋率記錄表改名（守門搵唔到張表，判讀記錄消失）',
        find: 'const HARD_WORD_KEEP: Array<{ word: string; reason: string }> = [',
        to: 'const HARD_WORD_KEEPX: Array<{ word: string; reason: string }> = [' },
      { name: '把 HARD_WORDS 嘅詞搬入覆蓋率記錄表（規則自相矛盾）',
        find: "  { word: '\u540e\u4e0b',",
        to: "  { word: '\u4ee5\u540e'," },
      { name: '覆蓋率記錄冇理由（為咗過閘門填空）',
        find: "  { word: '\u5e72\u4eba', reason: '\u82e5\u5e72\uff0b\u4eba\uff0c\u300c\u82e5\u5e72\u300d\u672c\u5b57' },",
        to: "  { word: '\u5e72\u4eba', reason: '\u5e72' }," },
      { name: '覆蓋率記錄條目形狀改錯（條目靜靜消失都唔知）',
        find: "  { word: '\u540e\u63a5', reason:",
        to: "  { wordX: '\u540e\u63a5', reason:" },
      { name: '兩用字組名單抽走一支（記錄表嘅詞變做冇組可歸）',
        find: "'\u5e72', '\u4f1a',",
        to: "'\u4f1a'," },
      // 2026-11-25：新增行零容忍（audit:selfcheck）只能靠源碼守門——閘門被註銷時，
      // 既有輸出零變化，行為突變永遠測不到。呢條把守門的正則改錯，健康 repo 都要照報。
      { name: '守門正則寫錯（selfcheck 閘門被註銷也照綠，護欄變裝飾）',
        find: '/agent-selfcheck\\.mjs origin\\/main/',
        to: '/agent-selfcheck\\.mjs origin\\/nope/' },
    ],
  },
  {
    name: 'mobile',
    gate: 'audit:mobile --teeth',
    min: 9,
    metric: /audit:mobile --teeth — 失敗 (\d+) 項/,
    stage(dir) {
      const file = join(dir, 'mobile', 'audit_mobile_css.mjs')
      write(file, read('scripts/audit_mobile_css.mjs'))
      // 副本以 --files-root 指向真 repo：突變的是規則、唔係樣本。如果連樣本都冇，
      // 「讀檔炸掉」會被當成「teeth 報紅」——嗰種紅一樣係假綠。
      return {
        file,
        spawn: (f) =>
          spawnSync(process.execPath, [f, '--teeth', `--files-root=${ROOT}`], {
            cwd: ROOT,
            encoding: 'utf8',
          }),
      }
    },
    mutations: [
      // 六項逐條放寬六個探測器：放寬咗規則，對應嘅 --teeth 注入就必須冇人抓（套件睇 teeth 報紅）。
      { name: '爆框探測器唔再睇 min-width（空規則都照過）',
        find: "declOf(r.body, 'min-width') === '0',", to: 'true,' },
      { name: '側欄單欄匯報抽走（map-side 壓成窄條永遠唔報）',
        find: "fails.push('mapside-stack')", to: 'void 0' },
      { name: '安全區檢查恆真（主頁指示條壓住按鈕冇人叫）',
        find: '(/safe-area/.test(r.body) || /--safe-/.test(r.body))', to: 'true' },
      { name: 'dvh 改認 vh（地址欄食晒頁尾嘅舊缺陷復辟）',
        find: '/dvh/.test(v)', to: '/vh/.test(v)' },
      { name: '可捲動主區匯報抽走（地圖下面嘅內容翻唔到冇人叫）',
        find: "fails.push('mobile-pager')", to: 'void 0' },
      { name: '地圖限高匯報抽走（地圖佔滿一屏、內容被推走冇人叫）',
        find: "fails.push('mobile-map-bound')", to: 'void 0' },
      { name: '按擊區 rem 下限設 0（--tap-min 退回 16px 冇人叫）',
        find: 'return parseFloat(rem[1]) >= 2.5', to: 'return parseFloat(rem[1]) >= 0' },
      // ── 接線兩項 ── 上面全部針對單一探測器；呢兩項破壞共用管道，一壞就係成批規則失明。
      { name: 'parseRules 丟失 media 歸屬（窄屏規則變無從屬，單欄偵測整套失效）',
        find: 'parseRules(body, selector, out)', to: 'parseRules(body, null, out)' },
      { name: '窄屏定義收細到 360px（640／700 的修訂全部默默喺閘門以外）',
        find: 'mediaMaxW(r.media) <= 760', to: 'mediaMaxW(r.media) <= 360' },
    ],
  },
  {
    name: 'data',
    gate: 'audit:data --teeth',
    min: 4,
    metric: /audit:data --teeth — 失敗 (\d+) 項/,
    /** 副本要 import 真 src/data 先跑到得 `--teeth`（頂層 import 冇得避）；
     *  symlink 指返真 src，突變的是規則、唔係樣本，亦唔會覆寫 docs/AUDIT.md。 */
    stage(dir) {
      const base = join(dir, 'data')
      const file = join(base, 'audit-data.ts')
      write(file, read('scripts/audit-data.ts'))
      symlinkSync(join(ROOT, 'src'), join(dir, 'src'), 'dir')
      return {
        file,
        spawn: (f) =>
          spawnSync(process.execPath, ['--experimental-strip-types', f, '--teeth'], {
            cwd: ROOT,
            encoding: 'utf8',
          }),
      }
    },
    mutations: [
      // 呢組係 2026-11-23 單事故的直接回歸：「西」喺簡體表入面誤報 30 處，
      // 而舊牙口連「唔准誤報」嗰邊都冇——以下每條都要睇到 teeth 報紅。
      // 2026-12-07：U+4E91（古典「曰」義正體本字）已由簡體字表抽走（見 audit-data.ts
      // 同日註解）；舊錨點含 U+4E91、隨之出現 0 次，改用唔含 U+4E91 嘅唯一錨點
      // U+4EEA U+6C49 U+8FB9 U+53D8。變異目的不變：抽走 U+6C49 → teeth 必須報紅。
      { name: '簡體表抽走 U+6C49（最常見的簡體字之一失明）',
        find: '\u4eea\u6c49\u8fb9\u53d8', to: '\u4eea\u8fb9\u53d8' },
      { name: '簡體表加返「西」（30 處誤報復辟，正正係本輪嘅事故）',
        find: '\u6ca1\u4e1c\u4e60\u6b22\u8fdb', to: '\u6ca1\u4e1c\u897f\u4e60\u6b22\u8fdb' },
      { name: '粵語表抽走「嘅」（網站文案口語化無人叫）',
        find: '/[嘅咗佢喺冇咩噉嚟嘢唔]/u', to: '/[咗佢喺冇咩噉嚟嘢唔]/u' },
      { name: '要偵到嗰邊嘅探針清單抽走一半（淨低嘅清單照樣全綠）',
        find: "const MUST_BITE = ['\u6c49', '\u4e1c\u6c49', '\u8fd9\u662f', '\u8bf4\u4e0d\u5b8c', '\u6211\u4eec', '\u6218\u4e89', '\u5934\u53d1']",
        to: "const MUST_BITE = ['\u6c49', '\u4e1c\u6c49', '\u8fd9\u662f']" },
    ],
  },
]

const dir = mkdtempSync(join(tmpdir(), 'teeth-mut-'))
dirPrefix = `${dir}${sep}`
let bad = 0
let ran = 0
const before = gitStatus()

try {
  for (const suite of SUITES) {
    if (ONLY !== 'all' && ONLY !== suite.name) continue
    const { file, spawn } = suite.stage(dir)
    const src = readFileSync(file, 'utf8')

    const run = (f) => {
      const r = spawn(f)
      return failsOf((r.stdout || '') + (r.stderr || ''), suite.metric)
    }
    // 控制項：未突變嘅副本必須全綠。冇呢一步，「每項突變都報紅」可能只係因為
    // 副本根本跑唔起（例如少咗一個 import 檔）——嗰種「全紅」一樣係假綠。
    const base = run(file)
    if (base !== 0) {
      bad += 1
      console.log(`  ✗ ${suite.name}：未突變嘅副本已經報 ${base}（harness 或者副本佈局壞咗）`)
      continue
    }
    console.log(`\n── ${suite.name}（副本 ${file.replace(join(dir, '/'), '<tmp>/')}）── 基準 0 項`)

    if (suite.mutations.length < suite.min) {
      bad += 1
      console.log(`  ✗ 突變淨得 ${suite.mutations.length} 項（斷言 >= ${suite.min}）：抽走突變等於抽走牙`)
    }
    for (const m of suite.mutations) {
      const { text, err } = mutate(src, m)
      if (err) {
        bad += 1
        ran += 1
        console.log(`  ✗ ${m.name}：${err}（規則被改寫走，突變跟住失效——請同步更新本 harness）`)
        continue
      }
      write(file, text)
      const n = run(file)
      ran += 1
      if (n <= 0) {
        bad += 1
        console.log(`  ✗ 假綠：${m.name} → teeth 只有 ${n} 項（規則壞到呢個地步都冇人叫）`)
      } else {
        console.log(`  ✓ ${m.name} → teeth 報 ${n} 項`)
      }
      write(file, src)
    }
  }

  // 有冇落盤：先按內容判「邊個改嘅」，再睇 porcelain。舊版淨係比對全倉 porcelain，
  // 第二個 process（例如同一支工作區嘅排程代理）一改檔就假紅（11-30 實錄）。
  const leaks = []
  const external = []
  for (const [rel, srcText] of pristine) {
    let now
    try {
      now = readFileSync(join(ROOT, rel), 'utf8')
    } catch {
      now = null
    }
    if (now === srcText) continue
    if (now !== null && mutatedTexts.has(now)) leaks.push(`${rel}（內容正正係我哋寫入副本嘅突變本）`)
    else if (now === null) leaks.push(`${rel} 喺覆核期間俾人刪咗`)
    else external.push(rel)
  }
  if (leaks.length) {
    bad += 1
    console.log(`\n  ✗ harness 喺 repo 落咗盤（本支腳本硬性禁止改 tracked 檔）：\n    ${leaks.join('\n    ')}`)
  }
  const after = gitStatus()
  const dirty = (s) => new Set(s.split('\n').filter(Boolean).map((l) => l.slice(3).trim()))
  const d0 = dirty(before)
  const newDirty = [...dirty(after)].filter((p) => !d0.has(p)).filter((p) => pristine.has(p))
  if (newDirty.length) {
    bad += 1
    console.log(`\n  ✗ 本腳本抄過嘅檔變髒：${newDirty.join('、')}`)
  }
  if (external.length) {
    console.log(`\n  ‼ 覆核期間呢啲 tracked 檔被外部改動（唔係本腳本所為：我哋只寫 mkdtemp 副本）：${external.join('、')}`)
  }
} finally {
  rmSync(dir, { recursive: true, force: true })
}

console.log(`\naudit:teeth-mutations — 失敗 ${bad} 項（突變 ${ran} 項）`)
console.log(bad ? '✗ 有突變冇被 teeth 咬到：閘門嘅牙唔完整' : '✓ 每一項突變都會被 teeth 咬到，副本零落盤')
process.exit(bad ? 1 : 0)
