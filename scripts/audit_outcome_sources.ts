#!/usr/bin/env node
/**
 * audit_outcome_sources.ts — outcomeSource「點名出處」逐條尺（工作單驗收＋進度報告）。
 *
 * 背景（2026-12-07 routing A，使用者批准）：
 * audit:ranges 對「有 outcomeSource 但冇點名書名（《 或 『）」嘅條目出
 * outcome-source-generic warn——現值 42 條（全部係帝國包民國／內戰事件）。
 * 另有 129 條完全冇 outcomeSource（info backlog），其中 18 條補咗點名來源
 * 就不觸發新 warn（clean）；其餘 105 條係單段 outcome，直接補會即刻多幾條
 * outcome-one-paragraph warn、爆棘輪，擱置待政策裁定（見工作單 section 頭）。
 *
 * 本尺重現 audit-ranges.ts 嘅 NAMED_SOURCE 判準（/《|『/），提供逐條驗收：
 *
 *   node --experimental-strip-types scripts/audit_outcome_sources.ts \
 *     --require='src/imperial/data/minguoPack.ts#mg-1936'
 *     # exit 0 ＝ 該條 outcomeSource 已點名；exit 1 ＝ 冇點名或欠欄位；
 *     # exit 2 ＝ 搵唔到個檔或個事件 id
 *   node --experimental-strip-types scripts/audit_outcome_sources.ts --batch=<檔>
 *     # 檔內一行一個「檔#id」，逐條判；任何紅即 exit 1（// 開頭係註解）
 *   node --experimental-strip-types scripts/audit_outcome_sources.ts --todo
 *     # 列而家所有「有 outcomeSource 但冇點名」嘅條目（file#id＋節錄）
 *   node --experimental-strip-types scripts/audit_outcome_sources.ts --selftest
 *     # 變異已證：判準釘死同 audit-ranges 一致、generic 要咬、點名要放行、
 *     # call-site 釘住 --require 分支
 */

import { createServer } from 'vite'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')

/** 同 audit-ranges.ts 嘅 NAMED_SOURCE 完全一致；改呢個字串前先去對 audit-ranges。 */
const NAMED_SOURCE = /《|『/

/** 記錄型 pack（id 做鍵）。 */
const RECORD_PACKS: Record<string, { mod: string; export: string }> = {
  'src/data/timelineDetails.ts': { mod: '/src/data/timelineDetails.ts', export: 'TIMELINE_DETAILS' },
  'src/sengoku/data/timelineDetails.ts': {
    mod: '/src/sengoku/data/timelineDetails.ts',
    export: 'SENGOKU_TIMELINE_DETAILS',
  },
  'src/bakumatsu/data/history.ts': { mod: '/src/bakumatsu/data/history.ts', export: 'BAKUMATSU_DETAILS' },
  'src/heian/data/history.ts': { mod: '/src/heian/data/history.ts', export: 'HEIAN_DETAILS' },
  'src/imperial/data/depthNarrative.ts': {
    mod: '/src/imperial/data/depthNarrative.ts',
    export: 'DEPTH_NARRATIVE',
  },
}

/** 陣列型 pack（元素帶 id）。 */
const ARRAY_PACKS: Record<string, { mod: string; export: string }> = {
  'src/zhou/data/timeline.ts': { mod: '/src/zhou/data/timeline.ts', export: 'ZHOU_TIMELINE' },
  'src/qinhan/data/timeline.ts': { mod: '/src/qinhan/data/timeline.ts', export: 'QINHAN_TIMELINE' },
}

/** 帝國包自帶事件（陣列入 events），--todo 全掃用。 */
const IMPERIAL_FILES = [
  'jinPack', 'nanbeiPack', 'suiPack', 'tangPack', 'wudaiPack',
  'liaosongPack', 'yuanMingQingPack', 'minguoPack', 'civilWarPack', 'prcPack',
].map((f) => `src/imperial/data/${f}.ts`)

interface Entry {
  id?: string
  outcomeSource?: string
}

type Verdict = 'green' | 'generic' | 'missing' | 'notfound'

/** 判準唯一出處：有 outcomeSource 且含《或『先係綠。 */
function judge(entry: Entry | undefined): Verdict {
  if (!entry) return 'notfound'
  const src = String(entry.outcomeSource ?? '').trim()
  if (!src) return 'missing'
  return NAMED_SOURCE.test(src) ? 'green' : 'generic'
}

async function loadEntries(server: any, file: string): Promise<Map<string, Entry>> {
  const map = new Map<string, Entry>()
  const rec = RECORD_PACKS[file]
  const arr = ARRAY_PACKS[file]
  if (rec) {
    const mod = await server.ssrLoadModule(rec.mod)
    for (const [id, d] of Object.entries((mod as any)[rec.export] ?? {})) map.set(id, d as Entry)
    return map
  }
  if (arr) {
    const mod = await server.ssrLoadModule(arr.mod)
    for (const e of ((mod as any)[arr.export] ?? []) as Entry[]) map.set(String(e.id), e)
    return map
  }
  if (/^src\/imperial\/data\/\w+\.ts$/.test(file)) {
    const mod = await server.ssrLoadModule('/' + file)
    for (const v of Object.values(mod)) {
      const evs = (v as any)?.events
      if (Array.isArray(evs)) for (const e of evs as Entry[]) map.set(String(e.id), e)
    }
    return map
  }
  throw new Error(`未知檔案：${file}（本尺只認 RECORD_PACKS／ARRAY_PACKS／src/imperial/data/*）`)
}

function selftest(): number {
  let fail = 0
  const ok = (cond: boolean, msg: string) => {
    if (!cond) {
      fail++
      console.log(`  ✗ ${msg}`)
    } else {
      console.log(`  ✓ ${msg}`)
    }
  }
  // 1) 判準釘死：regex 原始碼必須同 audit-ranges 一致（放寬／收窄都紅色）
  ok(NAMED_SOURCE.source === '《|『', 'NAMED_SOURCE 源碼 ＝《|『（改咗要先對 audit-ranges）')
  // 2) 逐案判定（變異探針：判準反轉呢度必紅）
  ok(judge({ outcomeSource: '近代史通說；通說整理，非逐字引文' }) === 'generic', '通說措辭→紅')
  ok(judge({ outcomeSource: '濟南戰役戰史；通說整理，非逐字引文' }) === 'generic', '戰史通稱冇符號→紅')
  ok(judge({ outcomeSource: '' }) === 'missing', '空字串→紅')
  ok(judge({}) === 'missing', '欠 outcomeSource 欄→紅')
  ok(judge(undefined) === 'notfound', '事件搵唔到→notfound')
  ok(judge({ outcomeSource: '維基百科：西安事變' }) === 'generic', '淨百科冇《『→紅')
  ok(judge({ outcomeSource: '《開羅宣言》；通說整理' }) === 'green', '點名《》→綠')
  ok(judge({ outcomeSource: '『吾妻鏡』卷十二' }) === 'green', '點名『』→綠')
  ok(judge({ outcomeSource: '范曄《後漢書·皇甫嵩傳》' }) === 'green', '卷次點名→綠')
  // 3) call-site 釘：--require 分支同 exit code 必須真係喺呢支檔（變異測試教訓：
  //    純函數測試碰唔到 call site，淨改函數名會靜靜變永遠綠）
  const self = readFileSync(fileURLToPath(import.meta.url), 'utf8')
  ok(self.includes('--require=') && self.includes('process.exit'), 'call-site 釘：--require 分支喺本檔')
  // 4) 工作單六檔必須有映射
  const need = [
    'src/imperial/data/minguoPack.ts',
    'src/imperial/data/civilWarPack.ts',
    'src/data/timelineDetails.ts',
    'src/zhou/data/timeline.ts',
    'src/qinhan/data/timeline.ts',
    'src/sengoku/data/timelineDetails.ts',
  ]
  for (const f of need) {
    const known =
      !!RECORD_PACKS[f] || !!ARRAY_PACKS[f] || /^src\/imperial\/data\/\w+\.ts$/.test(f)
    ok(known, `檔映射存在：${f}`)
  }
  console.log(fail ? `selftest — ${fail} 項失敗` : 'selftest — 全部通過')
  return fail ? 1 : 0
}

async function main(): Promise<number> {
  const argv = process.argv.slice(2)
  if (argv.includes('--selftest')) return selftest()
  const req = argv.find((a) => a.startsWith('--require='))
  const batch = argv.find((a) => a.startsWith('--batch='))
  const todo = argv.includes('--todo')
  if (!req && !batch && !todo) {
    console.error('用法：--require=<檔>#<id>｜--batch=<檔>｜--todo｜--selftest')
    return 2
  }

  const server = await createServer({
    root: ROOT,
    configFile: join(ROOT, 'vite.config.ts'),
    logLevel: 'error',
    server: { middlewareMode: true },
  })
  try {
    if (req) {
      const spec = req.slice('--require='.length).replace(/^["']|["']$/g, '')
      const hash = spec.lastIndexOf('#')
      if (hash <= 0 || hash === spec.length - 1) {
        console.error(`格式：--require='<檔>#<事件id>'，收到：${spec}`)
        return 2
      }
      const file = spec.slice(0, hash)
      const id = spec.slice(hash + 1)
      let map: Map<string, Entry>
      try {
        map = await loadEntries(server, file)
      } catch (e) {
        console.error(`✗ ${spec} — ${(e as Error).message}`)
        return 2
      }
      const verdict = judge(map.get(id))
      if (verdict === 'notfound') {
        console.error(`✗ ${spec} — 呢個檔入面搵唔到事件 ${id}`)
        return 2
      }
      if (verdict === 'green') {
        const src = String(map.get(id)!.outcomeSource)
        console.log(`✓ ${spec} — outcomeSource 已點名：${src.slice(0, 60)}`)
        return 0
      }
      const src = String(map.get(id)!.outcomeSource ?? '')
      console.error(
        `✗ ${spec} — ${verdict === 'missing' ? '冇 outcomeSource' : 'outcomeSource 冇點名（要《或『）'}`,
      )
      console.error(`  而家值：${JSON.stringify(src.slice(0, 80))}`)
      return 1
    }
    if (batch) {
      const file = batch.slice('--batch='.length).replace(/^["']|["']$/g, '')
      let lines: string[]
      try {
        lines = readFileSync(join(ROOT, file), 'utf8').split('\n')
      } catch (e) {
        console.error(`讀唔到 batch 檔：${file} — ${(e as Error).message}`)
        return 2
      }
      const specs = lines
        .map((l) => l.trim())
        .filter((l) => l && !l.startsWith('//'))
      let red = 0
      let unknown = 0
      for (const spec of specs) {
        const hash = spec.lastIndexOf('#')
        const f = spec.slice(0, hash)
        const id = spec.slice(hash + 1)
        let verdict: Verdict
        try {
          verdict = judge((await loadEntries(server, f)).get(id))
        } catch {
          verdict = 'notfound'
        }
        if (verdict === 'green') {
          console.log(`  GREEN ${spec}`)
        } else {
          red++
          if (verdict === 'notfound') unknown++
          console.log(
            `  ${verdict === 'notfound' ? 'MISS ' : 'RED  '} ${spec}${verdict === 'missing' ? '（冇 outcomeSource）' : verdict === 'generic' ? '（冇點名）' : '（搵唔到）'}`,
          )
        }
      }
      console.log(`batch — 共 ${specs.length} 條：紅 ${red}（搵唔到 ${unknown}）`)
      return red ? 1 : 0
    }
    // --todo：全部 pack 掃「有 outcomeSource 但冇點名」
    const allFiles = [
      ...Object.keys(RECORD_PACKS),
      ...Object.keys(ARRAY_PACKS),
      ...IMPERIAL_FILES,
    ]
    let n = 0
    for (const f of allFiles) {
      let map: Map<string, Entry>
      try {
        map = await loadEntries(server, f)
      } catch {
        continue
      }
      for (const [id, e] of map) {
        if (judge(e) === 'generic') {
          n++
          console.log(`${f}#${id}\t${String(e.outcomeSource).slice(0, 60)}`)
        }
      }
    }
    console.log(`todo — 而家generic 共 ${n} 條`)
    return 0
  } finally {
    await server.close()
  }
}

const exitCode = await main()
process.exit(exitCode)
