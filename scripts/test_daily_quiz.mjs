/**
 * 每日挑戰與 SEO／PWA 產物的煙霧測試（無測試框架，直接 node 跑）：
 *   node --experimental-strip-types scripts/test_daily_quiz.mjs
 *
 * 涵蓋：
 *  1 generateQuizRound 確定性（同種子同結果、異種子不同結果）；
 *  2 年份題線索不洩漏答案年份；干擾年份與答案及其他干擾相距 ≥5 年；
 *  3 戰績分享文字的格式（每日／練習兩種模式）；
 *  4 連續天數規則（昨天續連、今日重玩不加、中斷重置）；
 *  5 SEO 產物：133 個時代頁＋總覽頁＋站點地圖 268 條 <url>；
 *  6 PWA 產物：manifest 可解析且欄位齊；sw.js 語法通過 node --check。
 *
 * 前置：先跑 npm run build（dist/ 與 public/search-index.json 都要在）。
 */
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import {
  formatQuizShareText,
  generateQuizRound,
  recordDailyQuizResult,
  readDailyQuizStats,
} from '../src/lib/dailyQuiz.ts'

const REPO = resolve(import.meta.dirname, '..')
let failures = 0

function check(ok, label) {
  if (ok) {
    process.stdout.write(`  ✓ ${label}\n`)
  } else {
    failures += 1
    process.stdout.write(`  ✗ ${label}\n`)
  }
}

/* ── 1. 確定性 ── */
process.stdout.write('1) generateQuizRound 確定性\n')
const index = JSON.parse(
  readFileSync(join(REPO, 'public', 'search-index.json'), 'utf8'),
)
const roundA = generateQuizRound(index, 'smoke-2026-12-08')
const roundB = generateQuizRound(index, 'smoke-2026-12-08')
const roundC = generateQuizRound(index, 'practice-other-seed')
check(roundA.length === 5, `一輪 5 題（實得 ${roundA.length}）`)
check(
  JSON.stringify(roundA) === JSON.stringify(roundB),
  '同種子兩次結果完全相同',
)
check(
  JSON.stringify(roundA.map((q) => q.id)) !==
    JSON.stringify(roundC.map((q) => q.id)),
  '異種子題目不同',
)
const kinds = new Set(roundA.map((q) => q.kind))
check(kinds.size === 3, '三種題型齊備')

/* ── 2. 題目內部約束（橫掃 60 個種子） ── */
process.stdout.write('2) 題目約束（60 個種子）\n')
let leak = 0
let gapViolation = 0
let dupChoice = 0
let missingAnswer = 0
let yearQuestions = 0
for (let i = 0; i < 60; i++) {
  const qs = generateQuizRound(index, `smoke-scan-${i}`)
  for (const q of qs) {
    const labels = q.choices.map((c) => c.label)
    if (new Set(labels).size !== labels.length) dupChoice += 1
    if (!q.choices.some((c) => c.id === q.answerId)) missingAnswer += 1
    if (q.kind !== 'event-year') continue
    yearQuestions += 1
    const answer = q.choices.find((c) => c.id === q.answerId)
    const answerYear = Number(answer.id.slice('year:'.length))
    if (q.clue && q.clue.includes(String(Math.abs(answerYear)))) leak += 1
    const years = q.choices.map((c) => Number(c.id.slice('year:'.length)))
    for (const y of years) {
      if (y === answerYear) continue
      if (Math.abs(y - answerYear) < 5) gapViolation += 1
    }
    for (let a = 0; a < years.length; a++) {
      for (let b = a + 1; b < years.length; b++) {
        if (Math.abs(years[a] - years[b]) < 5) gapViolation += 1
      }
    }
  }
}
check(leak === 0, `年份題線索不洩漏答案年份（違反 ${leak}）`)
check(gapViolation === 0, `干擾年份相距 ≥5 年（違反 ${gapViolation}）`)
check(dupChoice === 0, `選項標籤不重複（重複 ${dupChoice}）`)
check(missingAnswer === 0, `答案必在選項內（缺 ${missingAnswer}）`)
check(yearQuestions > 0, `掃描到年份題 ${yearQuestions} 題`)

/* ── 3. 分享文字格式 ── */
process.stdout.write('3) 分享文字\n')
const daily = formatQuizShareText({
  dateKey: '2026-12-08',
  isDaily: true,
  results: [true, true, false, true, false],
  streak: 4,
  shareUrl: 'https://historyfirst.vercel.app',
})
const dailyLines = daily.split('\n')
check(dailyLines[0] === '歷史回顧 每日挑戰 2026-12-08', '每日模式首行')
check(dailyLines[1] === '🟩🟩🟥🟩🟥 3/5', '成績列（符號＋分數）')
check(dailyLines[2] === '連續挑戰 4 天', '連續天數列')
check(dailyLines[3] === 'https://historyfirst.vercel.app', '分享網址列')
const practice = formatQuizShareText({
  dateKey: '2026-12-08',
  isDaily: false,
  results: [false, false],
  streak: 0,
  shareUrl: '',
})
const practiceLines = practice.split('\n')
check(practiceLines[0] === '歷史回顧 隨機練習', '練習模式首行')
check(practiceLines[1] === '🟥🟥 0/2', '練習模式成績列')
check(!practice.includes('連續挑戰'), '練習模式不帶連續天數')
check(!practice.includes('\n\n'), '無空白列')

/* ── 4. 連續天數規則（以記憶體 localStorage 模擬） ── */
process.stdout.write('4) 連續天數規則\n')
const store = new Map()
globalThis.localStorage = {
  getItem: (k) => store.get(k) ?? null,
  setItem: (k, v) => store.set(k, v),
  removeItem: (k) => store.delete(k),
}
check(readDailyQuizStats().streak === 0, '初始 streak 為 0')
let stats = recordDailyQuizResult('2026-12-06', [true, true])
check(stats.streak === 1 && stats.totalPlayed === 1, '首次完成 streak 1')
stats = recordDailyQuizResult('2026-12-08', [true])
check(stats.streak === 1, '中斷後重置為 1（前次非昨日）')
stats = recordDailyQuizResult('2026-12-08', [true, false])
check(stats.streak === 1, '同日重玩維持 streak')
stats = recordDailyQuizResult('2026-12-09', [true, true, true])
check(stats.streak === 2 && stats.bestStreak === 2, '昨日續連 streak 2')
stats = recordDailyQuizResult('2026-12-09', [false])
check(stats.totalPlayed === 3, '同日重玩不累加局數')
delete globalThis.localStorage

/* ── 5. SEO 產物 ── */
process.stdout.write('5) SEO 產物\n')
const dist = join(REPO, 'dist')
const eraDir = join(dist, 'era')
check(existsSync(join(eraDir, 'index.html')), 'dist/era/index.html 存在')
const eraPages = existsSync(eraDir)
  ? readdirSync(eraDir, { withFileTypes: true }).filter(
      (d) => d.isDirectory() && existsSync(join(eraDir, d.name, 'index.html')),
    )
  : []
check(eraPages.length === 133, `133 個時代頁（實得 ${eraPages.length}）`)
const firstEra = eraPages.length > 0 ? eraPages[0].name : ''
const sample = firstEra
  ? readFileSync(join(eraDir, firstEra, 'index.html'), 'utf8')
  : ''
check(sample.includes('<html lang="zh-Hant">'), '時代頁語系為 zh-Hant')
check(sample.includes('rel="canonical"'), '時代頁帶 canonical')
check(sample.includes('application/ld+json'), '時代頁帶 JSON-LD 結構化資料')
check(sample.includes('prefers-color-scheme: dark'), '時代頁支援深色配色')
const sitemap = readFileSync(join(dist, 'sitemap.xml'), 'utf8')
const urlCount = (sitemap.match(/<url>/g) ?? []).length
check(urlCount === 268, `站點地圖 268 條 <url>（實得 ${urlCount}）`)
check(sitemap.includes('<loc>https://historyfirst.vercel.app/</loc>'), '含首頁')
check(sitemap.includes('<loc>https://historyfirst.vercel.app/era/</loc>'), '含時代總覽')
const interactive = (sitemap.match(/\?c=[a-z]+&amp;e=[a-z]+/g) ?? []).length
check(interactive === 133, `含 133 條互動網址（實得 ${interactive}）`)

/* ── 6. PWA 產物 ── */
process.stdout.write('6) PWA 產物\n')
const manifest = JSON.parse(
  readFileSync(join(REPO, 'public', 'manifest.webmanifest'), 'utf8'),
)
check(typeof manifest.name === 'string' && manifest.name.length > 0, 'manifest 有 name')
check(manifest.display === 'standalone', 'manifest display 為 standalone')
check(manifest.orientation === undefined, 'manifest 不鎖定直向')
check(Array.isArray(manifest.icons) && manifest.icons.length > 0, 'manifest 有圖示')
check(existsSync(join(REPO, 'public', 'sw.js')), 'public/sw.js 存在')
try {
  execFileSync(process.execPath, ['--check', join(REPO, 'public', 'sw.js')])
  check(true, 'sw.js 通過 node --check')
} catch {
  check(false, 'sw.js 通過 node --check')
}

process.stdout.write(
  failures === 0
    ? 'test_daily_quiz — 全部通過\n'
    : `test_daily_quiz — ${failures} 項失敗\n`,
)
process.exit(failures === 0 ? 0 : 1)