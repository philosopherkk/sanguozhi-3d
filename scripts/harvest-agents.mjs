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
 *   node scripts/harvest-agents.mjs --rebuild=ui 只重建指定分支（--rebuild=all 全部）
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
import { existsSync, readFileSync, writeFileSync, symlinkSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { dirname, join } from 'node:path'

const args = process.argv.slice(2)
const APPLY = args.includes('--apply')
const landArg = args.find((a) => a.startsWith('--land='))
const LAND = landArg ? landArg.split('=')[1] : null
const onlyArg = args.find((a) => a.startsWith('--only='))
const ONLY = onlyArg ? onlyArg.split('=').slice(1).join('=').split(',').map((s) => s.trim()).filter(Boolean) : null
const rebuildArg = args.find((x) => x.startsWith('--rebuild'))
const REBUILD = rebuildArg ? (rebuildArg.split('=')[1] || 'all') : null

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
/**
 * 鎖檔係 agent 自己的坐標（第一行 key、第二行開工、第三行心跳）。
 * 落地時絕對不能重建「正在跑」那支的遠端分支：它這一輪結束時要 push，
 * 分支被移走就會 non-fast-forward，成果卡在本地。
 */
function lockHolder() {
  try {
    const [key, at, hb] = readFileSync(join(homedir(), '.historyfirst-agent.lock'), 'utf8').split('\n')
    const now = Date.now() / 1000
    const age = (now - Number(at)) / 60
    const hbAge = (now - Number(hb || at)) / 60
    if (!key || !Number.isFinite(age)) return null
    return age < 90 && (age < 60 || hbAge < 35) ? { key, age: Math.round(age) } : null
  } catch {
    return null
  }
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
function rebuildOne(k, mainTree) {
  const branch = `agent/${k}`
  const wt = wtOf(k)
  let remote
  try {
    remote = sh(['rev-parse', '--verify', `refs/remotes/origin/${branch}`])
  } catch {
    return { k, ok: false, why: '遠端無此分支（要 git worktree repair 或由 main 重建）' }
  }
  if (existsSync(wt)) {
    const dirty = sh(['status', '--porcelain'], wt).split('\n').filter(Boolean).length
    const unpushed = Number(sh(['rev-list', '--count', `origin/${branch}..HEAD`], wt))
    if (dirty || unpushed) {
      return { k, ok: false, why: `工作區有未提交 ${dirty} 檔／未推 ${unpushed} 條，不碰` }
    }
  }
  const t = mergeTree('origin/main', `origin/${branch}`)
  if (t.fatal) return { k, ok: false, why: `merge-tree 失敗：${t.fatal.slice(0, 120)}` }
  if (t.conflicts.length) return { k, ok: false, why: `與 main 仍有衝突（${t.conflicts[0]}），留待下一輪` }
  if (t.tree !== mainTree) {
    return { k, ok: false, why: `合併後又推了新內容（${remote.slice(0, 8)} 的差異未進 main），留待下一輪收割` }
  }
  sh(['push', '-q', '--force-with-lease', 'origin', `origin/main:refs/heads/${branch}`])
  // 只有在乾淨且無未推成果時才把本地分支一起移過去，否則本地停在舊 tip，下輪 cron 要 rebase 一疊舊 commit
  let local = ''
  if (existsSync(wt)) {
    if (sh(['rev-parse', 'HEAD'], wt) !== remote) {
      local = '本地 HEAD 與遠端不同步，跳過本地重置'
    } else {
      sh(['reset', '-q', '--hard', `origin/${branch}`], wt)
      local = '本地已同步'
    }
  }
  return { k, ok: true, why: `agent/${k} → ${sh(['rev-parse', '--short', 'origin/main'])}${local ? '｜' + local : ''}` }
}

function rebuildAll(list) {
  sh(['fetch', 'origin', '--prune'])
  const mainTree = sh(['rev-parse', 'origin/main^{tree}'])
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
  const wts = list.map(wtOf).filter(existsSync)
  if (wts.length) console.log(sh(['worktree', 'repair', ...wts]) || '工作區指針正常')
  for (const r of done) console.log(`  ✓ ${r.why}`)
  for (const r of skipped) console.log(`  ⚠ agent/${r.k}：${r.why}`)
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

if (LAND) {
  let info
  try {
    info = JSON.parse(gh(['pr', 'view', LAND, '--json', 'headRefName,state,body']))
  } catch (e) {
    die(`讀不到 PR #${LAND}：${String(e.stderr || e).trim()}`)
  }
  if (info.state === 'MERGED') {
    console.log(`PR #${LAND} 已是 MERGED，直接重建 agent/*`)
  } else if (info.state !== 'OPEN') {
    die(`PR #${LAND} 為 ${info.state}，不處理`)
  } else {
    if (!keysOfBody(info.body).length) die(`PR #${LAND} 內文沒有「收割分支：」一行，不敢重建 agent/*`)
    console.log(`\n併入 PR #${LAND}（rebase）`)
    let mergeOut = ''
    try {
      mergeOut = gh(['pr', 'merge', LAND, '--rebase'])
    } catch (e) {
      mergeOut = String(e.stdout || '') + String(e.stderr || e)
    }
    process.stdout.write(mergeOut)
    const state = JSON.parse(gh(['pr', 'view', LAND, '--json', 'state'])).state
    if (state !== 'MERGED') {
      die(`PR #${LAND} 合併後狀態為 ${state}，故不重建 agent/*。gh 輸出：\n${mergeOut.slice(0, 600)}`)
    }
  }
  console.log('\n重建 agent/* 到 main（只動內容已全數在 main 的分支）')
  const { done } = rebuildAll(keysOfBody(info.body))
  // PR 已併入，收割分支就可以刪：被跳過的分支要留的是它自己的 agent/*，不是 harvest 分支
  if (done.length) {
    try {
      sh(['push', '-q', 'origin', '--delete', info.headRefName])
    } catch {
      console.log(`⚠ 未能刪遠端 ${info.headRefName}（可能已刪，手工清理即可）`)
    }
  }
  process.exit(0)
}

if (REBUILD) {
  const list = !REBUILD || REBUILD === 'all' ? keys : REBUILD.split(',').map((s) => s.trim()).filter(Boolean)
  console.log(`\n重建 agent/* 到 main：${list.join('、')}`)
  const { done, skipped } = rebuildAll(list)
  process.exit(done.length ? 0 : 1)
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
// `gh pr create` 沒有 --json（實測 gh 2.106），成功時 stdout 只有新建 PR 的 URL
const url = gh(['pr', 'create', '--base', 'main', '--head', prBranch, '--title', `合併 ${merged.map((r) => r.key).join('、')} 分支成果（${date}）`, '--body-file', file]).trim()
const num = url.split('/').pop()
// 內文要寫上自己的 PR 編號，故開好 PR 後改寫一次（先寫檔再 edit，避免引號滲入 shell）
writeFileSync(file, body.replace('{{PR}}', num))
gh(['pr', 'edit', num, '--body-file', file])
console.log(`\n已開 PR #${num}：${url}`)
console.log(`本地閘門已綠；確認 CI 後跑：node scripts/harvest-agents.mjs --land=${num}`)
