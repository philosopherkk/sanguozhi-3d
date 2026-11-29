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
 *   node scripts/harvest-agents.mjs --land=231 併入 PR #231，再把 agent/* 重建到 main
 *
 * 三道安全閘：
 *   1. 合併用 `git merge-tree` 在物件庫裡算，完全不碰任何工作區；
 *   2. 推之前必在 harvest 工作區跑完整 `npm run gates`，閘門惡化即拒絕推；
 *   3. 單 commit 與合併樹的 diff 必須為 0 行、全樹不得有衝突標記，否則中止。
 *
 * 併入後一定要跑 `--land`：它把遠端 agent/* 重建到 main 並 `git worktree repair`。
 * 漏做會令下一輪 cron 從舊基線 rebase 上百條 commit（11-25 實錄）。
 */
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync, symlinkSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { dirname, join } from 'node:path'

const args = process.argv.slice(2)
const APPLY = args.includes('--apply')
const landArg = args.find((a) => a.startsWith('--land='))
const LAND = landArg ? landArg.split('=')[1] : null
const onlyArg = args.find((a) => a.startsWith('--only='))
const ONLY = onlyArg ? onlyArg.split('=').slice(1).join('=').split(',').map((s) => s.trim()).filter(Boolean) : null

/** 主工作區由 common dir 推算：在 agent 工作區裡執行也不會各算各的路徑 */
const COMMON = execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], { encoding: 'utf8' }).trim()
const MAIN = dirname(COMMON)
const HARVEST = join(dirname(MAIN), 'harvest-agents')
const REGISTRY = join(homedir(), '.historyfirst-reaper', 'agents.json')

function sh(a, cwd = MAIN) {
  return execFileSync('git', ['-C', cwd, ...a], {
    encoding: 'utf8',
    maxBuffer: 256 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim()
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
function gh(argv) {
  return execFileSync('gh', argv, {
    cwd: MAIN,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'pipe'],
  })
}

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
const keys = (ONLY && ONLY.length ? ONLY : Object.keys(registry).length ? Object.keys(registry) : ['accuracy', 'enrich', 'map', 'march', 'ui']).sort()
const wtOf = (k) => (registry[k] || {}).worktree || join(dirname(MAIN), `historyfirst-wt-${k}`)

function mergeTree(a, b) {
  const r = spawnSync('git', ['-C', MAIN, 'merge-tree', '--write-tree', '--name-only', a, b], {
    encoding: 'utf8',
    maxBuffer: 256 * 1024 * 1024,
  })
  if (r.status >= 2) return { fatal: (r.stderr || r.stdout || '').trim() }
  const out = (r.stdout || '').replace(/\s+$/, '')
  const blank = out.indexOf('\n\n')
  const tail = blank === -1 ? '' : out.slice(blank + 2)
  return {
    tree: blank === -1 ? out : out.slice(0, blank),
    conflicts: tail
      .split('\n')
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
  const branch = `agent/${k}`
  const b = { key: k, branch }
  try {
    b.sha = sh(['rev-parse', '--verify', `origin/${branch}`])
  } catch {
    b.note = '遠端無此分支'
    rows.push(b)
    continue
  }
  b.ahead = Number(sh(['rev-list', '--count', `origin/main..origin/${branch}`]))
  b.files = sh(['diff', '--name-only', `origin/main...${b.sha}`]).split('\n').filter(Boolean).length
  if (existsSync(wtOf(k))) {
    const dirty = sh(['status', '--porcelain'], wtOf(k)).split('\n').filter(Boolean).length
    const unpushed = sh(['rev-list', '--count', `origin/${branch}..HEAD`], wtOf(k))
    b.local = `本地 ${sh(['rev-parse', '--short', 'HEAD'], wtOf(k))}｜未提交 ${dirty} 檔｜未推 ${unpushed} 條`
    if (dirty || Number(unpushed)) b.note = '⚠ 工作區有未提交或未推的成果（收割程式不會碰它）'
  } else {
    b.local = '工作區不存在'
    b.note = '⚠ 工作區不存在（要 git worktree repair）'
  }
  rows.push(b)
}
console.log('軌道       領先  改檔  遠端 sha   工作區')
for (const r of rows) {
  console.log(`${r.key.padEnd(9)} ${String(r.ahead ?? '—').padStart(4)}  ${String(r.files ?? '—').padStart(4)}  ${(r.sha || '—').slice(0, 8).padEnd(9)}  ${r.local || ''} ${r.note || ''}`)
}

/* ---------------- 2. --land ---------------- */

if (LAND) {
  let info
  try {
    info = JSON.parse(gh(['pr', 'view', LAND, '--json', 'headRefName', 'state', 'body']).stdout)
  } catch (e) {
    die(`讀不到 PR #${LAND}：${String(e.stderr || e).trim()}`)
  }
  if (info.state !== 'OPEN') die(`PR #${LAND} 為 ${info.state}，不處理`)
  const covered = (info.body.match(/收割分支：(.+)/) || [])[1]
  if (!covered) die(`PR #${LAND} 內文沒有「收割分支：」一行，不敢重建 agent/*`)
  const rebuild = covered.split(',').map((s) => s.trim()).filter(Boolean)
  console.log(`\n併入 PR #${LAND}（rebase）`)
  let mergeOut = ''
  try {
    mergeOut = gh(['pr', 'merge', LAND, '--rebase'])
  } catch (e) {
    mergeOut = String(e.stdout || '') + String(e.stderr || e)
  }
  process.stdout.write(mergeOut)
  sh(['fetch', 'origin', '--prune'])
  const state = JSON.parse(gh(['pr', 'view', LAND, '--json', 'state']).stdout).state
  if (state !== 'MERGED') {
    die(`PR #${LAND} 合併後狀態為 ${state}，故不重建 agent/*。gh 輸出：\n${mergeOut.slice(0, 600)}`)
  }
  for (const k of rebuild) sh(['push', '-q', 'origin', `origin/main:refs/heads/agent/${k}`])
  const wts = rebuild.map(wtOf).filter(existsSync)
  if (wts.length) console.log(sh(['worktree', 'repair', ...wts]) || '工作區指針正常')
  try {
    sh(['push', '-q', 'origin', '--delete', info.headRefName])
  } catch {
    console.log(`⚠ 未能刪遠端 ${info.headRefName}（可能已刪，手工清理即可）`)
  }
  console.log(`已把 ${rebuild.map((k) => 'agent/' + k).join('、')} 重建到 main，下一輪 cron 的 rebase 即為空操作`)
  process.exit(0)
}

/* ---------------- 3. 合併樹（純物件庫） ---------------- */

const todo = rows.filter((r) => r.sha && r.ahead > 0).sort((a, b) => a.files - b.files)
if (!todo.length) {
  console.log('\n五支分支皆不比主線領先，無需收割。')
  process.exit(0)
}
console.log(`\n合併順序（改檔少者先，衝突面最小）：${todo.map((r) => r.key).join(' → ')}`)

const merged = []
const conflicted = []
let head = mainSha
for (const r of todo) {
  const res = mergeTree(head, r.sha)
  if (res.fatal) die(`${r.branch} 合併失敗：${res.fatal}`)
  if (res.conflicts.length) {
    conflicted.push({ ...r, files: res.conflicts })
    continue
  }
  head = sh([...IDENT, 'commit-tree', res.tree, '-p', head, '-m', `合併 ${r.branch}`])
  merged.push(r)
}
if (conflicted.length) {
  console.log('\n有衝突，本輪跳過（留待人工或下一輪）：')
  for (const c of conflicted) console.log(`  ${c.branch}：${c.files.length} 檔，例如 ${c.files.slice(0, 4).join('、')}`)
}
if (!merged.length) die('沒有可乾淨合併的分支')

const tree = sh(['rev-parse', `${head}^{tree}`])
console.log(`\n合併樹 ${tree.slice(0, 12)}（含 ${merged.map((r) => r.key).join('、')}）`)
if (!APPLY) {
  console.log('唯讀模式：未推分支、未開 PR。確認以上報告後加 --apply。')
  process.exit(0)
}

/* ---------------- 4. 落地：單 commit → 閘門 → PR ---------------- */

const now = new Date()
const date = [now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0'), String(now.getDate()).padStart(2, '0')].join('')
const prBranch = `harvest/${date}`
if (!existsSync(HARVEST)) sh(['worktree', 'add', '--detach', HARVEST, mainSha])
if (sh(['status', '--porcelain'], HARVEST)) die(`${HARVEST} 有未提交改動，先去清`)
sh(['fetch', 'origin'], HARVEST)
sh(['checkout', '-q', '-B', prBranch, 'origin/main'], HARVEST)
sh(['read-tree', '-u', '--reset', tree], HARVEST)
sh([...IDENT, 'commit', '-q', '-m', `合併 ${merged.map((r) => r.key).join('、')} 分支成果（${date}）`, '-m', `由 scripts/harvest-agents.mjs 依合併樹 ${tree.slice(0, 12)} 產生。`], HARVEST)
if (sh(['diff', tree, 'HEAD', '--'], HARVEST)) die('單 commit 與合併樹不一致（diff 非 0 行），中止')
const markers = shOrEmpty(['grep', '-I', '-n', '-E', '^<{7}|^>{7}', 'HEAD', '--'], HARVEST)
if (markers) die('合併樹殘留衝突標記：\n' + markers.slice(0, 2000))

if (!existsSync(join(HARVEST, 'node_modules'))) symlinkSync(join(MAIN, 'node_modules'), join(HARVEST, 'node_modules'), 'dir')
console.log('跑完整閘門 npm run gates（數分鐘）…')
const g = spawnSync('npm', ['run', 'gates'], { cwd: HARVEST, encoding: 'utf8', maxBuffer: 128 * 1024 * 1024 })
const out = (g.stdout || '') + (g.stderr || '')
if (g.status !== 0) {
  console.error('✗ 合併樹閘門未過，拒絕推分支。摘要：')
  console.error(out.split('\n').filter((l) => /惡化|→|✗/.test(l)).slice(-25).join('\n'))
  console.error(`（完整輸出可於 ${HARVEST} 手跑 npm run gates 檢視）`)
  process.exit(2)
}
console.log('閘門結果：' + (out.match(/gates — .*/) || ['（無摘要行）'])[0])

const body = [
  '## 每日收割（由腳本產生）',
  '',
  `合併樹 \`${tree.slice(0, 12)}\`，已驗證三件事：合併樹與本 commit 的 diff 為 0 行、全樹無衝突標記、在合併樹工作區跑完整 \`npm run gates\` 通過。`,
  '',
  '收割分支：' + merged.map((r) => r.key).join(','),
  '',
  '| 軌道 | 領先 commit | 改檔數 |',
  '|---|---|---|',
  ...merged.map((r) => `| \`${r.branch}\` | ${r.ahead} | ${r.files} |`),
  ...(conflicted.length ? ['', `本輪因衝突跳過：${conflicted.map((c) => `\`${c.branch}\``).join(' ')}`] : []),
  '',
  '```',
  (out.split('\n').filter((l) => /=/.test(l)).slice(-22).join('\n') || '（閘門輸出無摘要行）'),
  '```',
  '',
  '## 併入之後必跑',
  '',
  '```',
  'node scripts/harvest-agents.mjs --land={{PR}}',
  '```',
  '',
  '它會把遠端 `agent/*` 重建到 main 並 `git worktree repair`；漏跑令下一輪 cron 由舊基線 rebase。',
].join('\n')

sh(['push', '-q', '-u', 'origin', prBranch])
const file = join(tmpdir(), `harvest-${date}.md`)
writeFileSync(file, body.replace('{{PR}}', '（開好 PR 後以 --land 編號取代）'))
const url = gh(['pr', 'create', '--base', 'main', '--head', prBranch, '--title', `合併 ${merged.map((r) => r.key).join('、')} 分支成果（${date}）`, '--body-file', file]).stdout.trim()
const num = url.split('/').pop()
writeFileSync(file, body.replace('{{PR}}', num))
console.log(`\n已開 PR #${num}：${url}`)
console.log(`本地閘門已綠；確認 CI 後跑：node scripts/harvest-agents.mjs --land=${num}`)
