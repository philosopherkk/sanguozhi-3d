#!/usr/bin/env node
/**
 * 簡易版故事包覆蓋率盤點（唯讀）。
 *
 * 簡易版讀者進入未接故事包的 era 時只會看到說明卡（`LegacyNote`），
 * 看不到故事與人物，因此這個缺口要能量化、能排工。
 *
 * 用法：
 *   node scripts/audit_kid_coverage.mjs              印現值＋缺嘅時代
 *   node scripts/audit_kid_coverage.mjs --expect=45  未達標即 exit 1
 *   node scripts/audit_kid_coverage.mjs --json       機器可讀輸出
 *
 * ⚠ 解析不到時代清單或故事包時一律 exit 3（未量 ≠ 通過）。
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(fileURLToPath(import.meta.url), '..', '..')
const arg = (k) => process.argv.find((a) => a.startsWith(`--${k}=`))?.split('=')[1]
const asJson = process.argv.includes('--json')

/**
 * 非 TTY 時 `console.log` 係異步，`process.exit()` 會食晒未送出嘅尾行，
 * 睇落好似冇輸出（同一條教訓已寫喺 harvest-agents.mjs）→ 直接 writeSync。
 */
const say = (line) => process.stdout.write(line + '\n')

/** 六國全部時代槽（與 `kid_probe.mjs` 同一個來源，口徑唔准分岔）。 */
function allSlots() {
  const src = readFileSync(join(ROOT, 'src/state/TopicContext.tsx'), 'utf8')
  const grab = (name) => {
    const i = src.indexOf(`export const ${name}`)
    if (i < 0) return []
    const j = src.indexOf('\n]', i)
    return [...src.slice(i, j).matchAll(/id: '([a-z]+)'/g)].map((m) => m[1])
  }
  return [
    ['CHINA_ERA_SLOTS', '中國'],
    ['JAPAN_ERA_SLOTS', '日本'],
    ['KOREA_ERA_SLOTS', '朝鮮'],
    ['THAILAND_ERA_SLOTS', '泰國'],
    ['VIETNAM_ERA_SLOTS', '越南'],
    ['MALAYSIA_ERA_SLOTS', '馬來西亞'],
  ].flatMap(([slots, country]) => grab(slots).map((id) => ({ id, country })))
}

/** `useKidStories.ts` 內 LOADERS 的 key（已接故事包的時代）。 */
function loadedEras() {
  const src = readFileSync(join(ROOT, 'src/kid/useKidStories.ts'), 'utf8')
  const i = src.indexOf('const LOADERS')
  if (i < 0) return []
  const j = src.indexOf('\n}', i)
  return [...src.slice(i, j).matchAll(/^\s{2}([a-z]+):/gm)].map((m) => m[1])
}

const slots = allSlots()
const loaded = loadedEras()
if (slots.length < 40 || loaded.length < 10) {
  say(
    `audit_kid_coverage — 解析失敗：時代 ${slots.length} 個／故事包 ${loaded.length} 個（正常應 ≥40 與 ≥10），未量 = 未過`,
  )
  process.exit(3)
}

const known = new Set(loaded)
const ghost = loaded.filter((e) => !slots.some((s) => s.id === e))
const missing = slots.filter((s) => !known.has(s.id))
/** 冇給 --expect 時只做盤點（一律 exit 0）；給了才判達標與否。
 * 工作單 ☑ 行掛的是無參數模式：覆蓋率上升時那行唔該照樣綠。 */
const expect = arg('expect') === null ? null : Number(arg('expect'))
const covered = slots.length - missing.length

if (asJson) {
  say(
    JSON.stringify(
      { covered, total: slots.length, expect, missing: missing.map((m) => m.id), ghost },
      null,
      2,
    ),
  )
} else {
  say(`簡易版故事包覆蓋：${covered}／${slots.length} 個時代（目標 ${expect ?? '未設定'}）`)
  if (missing.length) {
    const byCountry = new Map()
    for (const m of missing) {
      byCountry.set(m.country, [...(byCountry.get(m.country) ?? []), m.id])
    }
    for (const [country, ids] of byCountry) {
      say(`  缺（${country}）：${ids.join('、')}`)
    }
    say('  這些時代的讀者只看到說明卡（KidShell → LegacyNote），看不到故事與人物。')
  }
  if (ghost.length) say(`  ⚠ LOADERS 入面有 ${ghost.join('、')} 唔係已知時代槽（改名未同步？）`)
}

if (ghost.length) process.exit(1)
if (expect !== null && covered < expect) process.exit(1)
process.exit(0)
