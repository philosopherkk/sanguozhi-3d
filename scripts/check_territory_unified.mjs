#!/usr/bin/env node
/**
 * 檢查國家時代包指定年份的 territoryByYear 是否保持單一統一疆域（不應在非內戰年份將同國拆為多色割據）。
 *
 * 用法：
 *   node scripts/check_territory_unified.mjs <pack-file> --years=1964,1969,1991
 *     [--allow-separate=my_singapore]
 *     [--allow-missing=1955:id_papua]
 *
 * 規則：
 *   1. 指定年份皆須存在於 territoryByYear 與 shadeNotes。
 *   2. 該包 domains 內每一區塊皆須於指定年份上色（除非列於 --allow-missing）。
 *   3. 排除 --allow-separate 所列之獨立鄰國區塊後，該年所有本國區塊須歸屬同一勢力（不得拆色）。
 *
 * 純唯讀檢核，不寫入任何檔案；失敗 exit 1，通過 exit 0。
 */
import { readFileSync } from 'node:fs'
import { dirname, isAbsolute, join, resolve } from 'node:path'

const ROOT = join(import.meta.dirname, '..')

const args = process.argv.slice(2)
const targetArg = args.find((a) => !a.startsWith('--'))
const yearsArg = args.find((a) => a.startsWith('--years='))
const separateArg = args.find((a) => a.startsWith('--allow-separate='))
const missingArg = args.find((a) => a.startsWith('--allow-missing='))

if (!targetArg || !yearsArg) {
  console.error(
    '用法：node scripts/check_territory_unified.mjs <pack-file> --years=Y1,Y2 [--allow-separate=id] [--allow-missing=Y:id]',
  )
  process.exit(2)
}

const packPath = isAbsolute(targetArg) ? targetArg : resolve(ROOT, targetArg)
const targetYears = yearsArg
  .slice('--years='.length)
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean)
const separateIds = new Set(
  separateArg
    ? separateArg
        .slice('--allow-separate='.length)
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    : [],
)
const allowMissing = new Set(
  missingArg
    ? missingArg
        .slice('--allow-missing='.length)
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    : [],
)

/** 自起始括號處配對截取平衡區塊內容（支援單引號、雙引號與註解）。 */
function extractBalanced(src, openIdx, openCh = '{', closeCh = '}') {
  let depth = 0
  let inStr = null
  let inLineComment = false
  let inBlockComment = false
  for (let i = openIdx; i < src.length; i++) {
    const ch = src[i]
    const next = src[i + 1]
    if (inLineComment) {
      if (ch === '\n') inLineComment = false
      continue
    }
    if (inBlockComment) {
      if (ch === '*' && next === '/') {
        inBlockComment = false
        i++
      }
      continue
    }
    if (inStr) {
      if (ch === '\\') {
        i++
        continue
      }
      if (ch === inStr) inStr = null
      continue
    }
    if (ch === '/' && next === '/') {
      inLineComment = true
      i++
      continue
    }
    if (ch === '/' && next === '*') {
      inBlockComment = true
      i++
      continue
    }
    if (ch === "'" || ch === '"' || ch === '`') {
      inStr = ch
      continue
    }
    if (ch === openCh) depth++
    else if (ch === closeCh) {
      depth--
      if (depth === 0) return src.slice(openIdx + 1, i)
    }
  }
  return null
}

function stripComments(s) {
  return s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '')
}

/** 找出物件鍵對應的大括號體。 */
function objectBodyAfter(src, regex) {
  const m = regex.exec(src)
  if (!m) return null
  const braceIdx = src.indexOf('{', m.index + m[0].length - 1)
  if (braceIdx < 0) return null
  return extractBalanced(src, braceIdx, '{', '}')
}

/** 解析 const F = { key: '值' } 勢力對照表。 */
function parseFactionConst(src) {
  const map = new Map()
  const body = objectBodyAfter(src, /\bconst\s+F\s*=\s*\{/)
  if (!body) return map
  const cleaned = stripComments(body)
  for (const m of cleaned.matchAll(/([A-Za-z_$][\w$]*)\s*:\s*(['"])([^'"]+)\2/g)) {
    map.set(`F.${m[1]}`, m[3])
  }
  return map
}

/** 從 pack 匯入的 domains 陣列取得全部領域 id。 */
function resolveDomainIds(src, filePath) {
  const domMatch = src.match(/\bdomains\s*:\s*([A-Za-z_$][\w$]*)/)
  if (!domMatch) return []
  const ident = domMatch[1]
  // 先查同檔是否宣告
  let targetSrc = src
  const impRe = new RegExp(
    `import\\s*\\{[^}]*\\b${ident}\\b[^}]*\\}\\s*from\\s*['"]([^'"]+)['"]`,
  )
  const impM = src.match(impRe)
  if (impM) {
    const rel = impM[1]
    const base = resolve(dirname(filePath), rel)
    const geoPath = base.endsWith('.ts') ? base : `${base}.ts`
    targetSrc = readFileSync(geoPath, 'utf8')
  }
  const declRe = new RegExp(`\\b(?:export\\s+)?const\\s+${ident}\\b[^=]*=\\s*\\[`)
  const dm = declRe.exec(targetSrc)
  if (!dm) return []
  const arrIdx = targetSrc.indexOf('[', dm.index + dm[0].length - 1)
  const arrBody = extractBalanced(targetSrc, arrIdx, '[', ']')
  if (!arrBody) return []
  const ids = []
  for (const m of stripComments(arrBody).matchAll(/\bid\s*:\s*(['"])([^'"]+)\1/g)) {
    ids.push(m[2])
  }
  return ids
}

/** 解析 territoryByYear 各年度區塊對應。 */
function parseTerritoryByYear(src, factionMap) {
  const body = objectBodyAfter(src, /\bterritoryByYear\s*:\s*\{/)
  if (!body) return null
  const out = new Map()
  let idx = 0
  const re = /(?:\[\s*(-?\d+)\s*\]|['"]?(-?\d+)['"]?)\s*:\s*\{/g
  let m
  while ((m = re.exec(body)) !== null) {
    if (m.index < idx) continue
    const year = m[1] ?? m[2]
    const openIdx = body.indexOf('{', m.index + m[0].length - 1)
    const inner = extractBalanced(body, openIdx, '{', '}')
    if (inner === null) continue
    idx = openIdx + inner.length + 2
    const entries = new Map()
    const cleaned = stripComments(inner)
    for (const kv of cleaned.matchAll(
      /['"]?([A-Za-z0-9_]+)['"]?\s*:\s*(F\.[A-Za-z_$][\w$]*|['"][^'"]+['"])/g,
    )) {
      const domId = kv[1]
      const rawVal = kv[2]
      const val = rawVal.startsWith('F.')
        ? (factionMap.get(rawVal) ?? rawVal)
        : rawVal.slice(1, -1)
      entries.set(domId, val)
    }
    out.set(year, entries)
  }
  return out
}

/** 解析 shadeNotes 中已登錄之年份。 */
function parseShadeNoteYears(src) {
  const body = objectBodyAfter(src, /\bshadeNotes\s*:\s*\{/)
  if (!body) return new Set()
  const years = new Set()
  const cleaned = stripComments(body)
  for (const m of cleaned.matchAll(/(?:\[\s*(-?\d+)\s*\]|['"]?(-?\d+)['"]?)\s*:\s*['"`]/g)) {
    years.add(m[1] ?? m[2])
  }
  return years
}

const src = readFileSync(packPath, 'utf8')
const factionMap = parseFactionConst(src)
const domainIds = resolveDomainIds(src, packPath)
const territoryByYear = parseTerritoryByYear(src, factionMap)
const shadeYears = parseShadeNoteYears(src)

const failures = []

if (!territoryByYear) {
  failures.push('找不到 territoryByYear 物件')
} else {
  for (const y of targetYears) {
    const row = territoryByYear.get(y)
    if (!row) {
      failures.push(`${y} 年：territoryByYear 缺少該年快照`)
      continue
    }
    for (const d of domainIds) {
      if (allowMissing.has(`${y}:${d}`)) continue
      if (!row.has(d)) {
        failures.push(`${y} 年：缺少領域 ${d}`)
      }
    }
    const domesticFactions = new Set()
    for (const [domId, fac] of row.entries()) {
      if (separateIds.has(domId)) continue
      domesticFactions.add(fac)
    }
    if (domesticFactions.size === 0) {
      failures.push(`${y} 年：本國領域無任何勢力上色`)
    } else if (domesticFactions.size > 1) {
      failures.push(
        `${y} 年：本國疆域被拆成 ${domesticFactions.size} 個勢力（${[...domesticFactions].join(' / ')}），須統一為單一勢力`,
      )
    }
    if (!shadeYears.has(y)) {
      failures.push(`${y} 年：shadeNotes 缺少該年說明`)
    }
  }
}

const relPath = packPath.startsWith(ROOT + '/') ? packPath.slice(ROOT.length + 1) : targetArg
if (failures.length) {
  console.log(`✗ check_territory_unified  ${relPath}`)
  for (const f of failures) console.log(`  - ${f}`)
  process.exit(1)
} else {
  console.log(`✓ check_territory_unified  ${relPath}（已驗證年份：${targetYears.join('、')}）`)
  process.exit(0)
}
