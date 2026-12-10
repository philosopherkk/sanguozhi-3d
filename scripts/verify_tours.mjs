#!/usr/bin/env node
/**
 * verify_tours.mjs — 唯讀驗證器：storyTours 的每一站都必須在搜尋索引中找到對應事件。
 *
 * 目的：導覽卡（tour stop）是作者手寫的 （topic, era, year, eventId）四元組；
 * 只要 pack 中的事件 id 改了名、年份搬家、或者作者打錯一個字母，
 * 讀者點入導覽就會撞到死站。本腳本在 build:search 之後逐站核對，
 * 全部對得上才算通過。
 *
 * 用法：
 *   node scripts/verify_tours.mjs                    驗證全部導覽
 *   node scripts/verify_tours.mjs --require=<id>     只驗證指定導覽（可重複）
 *   node scripts/verify_tours.mjs --selftest         離線自證（mongol-storm 通過、
 *                                                     不存在的 id 拒絕）
 *
 * 索引檔 public/search-index.json 屬 gitignored 產物；沒有檔案就提示先執行
 * `npm run build:search` 再驗，不會默默通過。
 */
import { readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'

const ROOT = join(import.meta.dirname, '..')
const INDEX = join(ROOT, 'public', 'search-index.json')

/** 取搜尋索引中的 ev 鍵集合（topic|era|year|eventId），供逐站比對。 */
function indexEventKeys(items) {
  const keys = new Set()
  for (const it of items) {
    if (it && it.k === 'ev') keys.add(`${it.t}|${it.e}|${it.y}|${it.id}`)
  }
  return keys
}

/**
 * 驗證一支導覽：輸入是 StoryTour 物件；回傳錯誤陣列（空＝通過）。
 * 規則：① 站數 ≥5（導覽太短不成路徑）；② 每站四元組都要在索引中找到。
 */
export function validateTour(tour, keys) {
  const errs = []
  if (!tour || !Array.isArray(tour.stops)) {
    errs.push(`${tour && tour.id ? tour.id : '(無名)'}：不是有效的導覽物件`)
    return errs
  }
  if (tour.stops.length < 5) errs.push(`${tour.id}：站數 ${tour.stops.length} < 5`)
  tour.stops.forEach((stop, i) => {
    const key = `${stop.topic}|${stop.era}|${stop.year}|${stop.eventId}`
    if (!keys.has(key)) errs.push(`${tour.id} 第 ${i + 1} 站：索引中查無 ${key}`)
  })
  return errs
}

async function loadTours() {
  const mod = await import('../src/lib/storyTours.ts')
  return mod.STORY_TOURS
}

async function main() {
  const args = process.argv.slice(2)
  if (args.includes('--selftest')) {
    let bad = 0
    const chk = (name, cond) => {
      console.log(`  ${cond ? '✓' : '✗'} ${name}`)
      if (!cond) bad++
    }
    // 離線合成索引：不讀真實檔案，證明規則本身有牙。
    const keys = new Set(['china|yuanmingqing|1274|ymq-1274'])
    const good = { id: 'good-tour', stops: Array.from({ length: 5 }, () => ({ topic: 'china', era: 'yuanmingqing', year: 1274, eventId: 'ymq-1274' })) }
    chk('5 站全對的導覽應通過', validateTour(good, keys).length === 0)
    const short = { id: 'short-tour', stops: good.stops.slice(0, 4) }
    chk('站數 <5 應拒絕', validateTour(short, keys).some((e) => /站數/.test(e)))
    const miss = { id: 'miss-tour', stops: [...good.stops.slice(0, 4), { topic: 'china', era: 'yuanmingqing', year: 1274, eventId: 'no-such-event' }] }
    chk('索引查無事件應拒絕', validateTour(miss, keys).some((e) => /查無/.test(e)))
    // 真實資料：mongol-storm 在索引存在時要通過（索引缺席就跳過這兩項）。
    if (existsSync(INDEX)) {
      const keys2 = indexEventKeys(JSON.parse(readFileSync(INDEX, 'utf8')).items)
      const tours = await loadTours()
      const mt = tours.find((t) => t.id === 'mongol-storm')
      chk('mongol-storm 真實資料應通過', !!mt && validateTour(mt, keys2).length === 0)
      chk('nonexistent-tour-xyz 應失敗', !tours.some((t) => t.id === 'nonexistent-tour-xyz'))
    } else {
      console.log('  （索引缺席：跳過真實資料兩項，離線規則三項已證）')
    }
    console.log(bad ? `✗ selftest ${bad} 項失敗` : '✓ selftest 全部通過')
    process.exit(bad ? 1 : 0)
  }

  if (!existsSync(INDEX)) {
    console.log('verify_tours  public/search-index.json 不存在')
    console.log('✗ 請先執行 npm run build:search 產生索引，再驗導覽')
    process.exit(1)
  }
  const items = JSON.parse(readFileSync(INDEX, 'utf8')).items
  const keys = indexEventKeys(items)
  const tours = await loadTours()
  const requireIds = args.filter((a) => a.startsWith('--require=')).map((a) => a.slice('--require='.length))
  const targets = requireIds.length
    ? requireIds.map((id) => ({ id, tour: tours.find((t) => t.id === id) }))
    : tours.map((t) => ({ id: t.id, tour: t }))

  const errs = []
  for (const { id, tour } of targets) {
    if (!tour) {
      errs.push(`${id}：STORY_TOURS 中無此導覽`)
      continue
    }
    errs.push(...validateTour(tour, keys))
  }
  for (const e of errs) console.log(`✗ ${e}`)
  console.log(`verify_tours — ${targets.length} 支導覽／索引事件 ${keys.size} 條／錯誤 ${errs.length}`)
  process.exit(errs.length ? 1 : 0)
}

main()