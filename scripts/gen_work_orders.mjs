#!/usr/bin/env node
/**
 * gen_work_orders.mjs — 產生 docs/plans/<日期>/ 五軌工作單。
 *
 * 目的：以前工作單靠人手從舊檔搬行、逐條數缺口，數字常與實際不符。
 * 本腳本在產生當下的實況來計算各軌道待辦，並為每一條產生可紅→綠重跑的
 * 驗收指令（符合 plan_verify.mjs 的靜態覆核規則：不含寫檔旗標、不遞迴呼叫閘門）。
 *
 * 五軌：
 *   enrichment.md  小學生層缺口（imperial pack 逐檔）＋關鍵事變缺口／未標
 *                  （audit_critical --todo）＋國家包深化（事件／人物下限）
 *                  ＋故事導覽四支（verify_tours --require）
 *                  ＋三層字數缺口（audit_event_depth --gaps-json，不含系列註記）
 *   map.md         示意框色塊逐 key 一單（audit_war_shape --json 去重）
 *   march.md       行軍線不足六條的國家包（country_check --min-routes）
 *   citations.md   自最新舊計畫目錄原樣承襲未完成 ☐ 行（含 blocked 標記）
 *   portraits.md   同上
 *
 * 用法：
 *   node scripts/gen_work_orders.mjs                     預覽（dry-run，不寫檔）
 *   node scripts/gen_work_orders.mjs --date=2026-12-11   指定日期（預設今日，Asia/Hong_Kong）
 *   node scripts/gen_work_orders.mjs --write             寫入 docs/plans/<日期>/
 *   node scripts/gen_work_orders.mjs --verify-red        逐條跑驗收，證明現在是紅
 *                                                         （新單見綠即 exit 1＝斷言失效）
 *
 * 注意：--write 會覆寫同日期的同名檔案；承襲行採逐字節原樣複製，
 * 即使內文含粵語口語亦不改寫（改寫會破壞 blocked 標記與歷史脈絡）。
 */
import { spawnSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'

const ROOT = join(import.meta.dirname, '..')
const PLANS = join(ROOT, 'docs', 'plans')

// --- 參數 -------------------------------------------------------------------
const args = process.argv.slice(2)
const WRITE = args.includes('--write')
const VERIFY_RED = args.includes('--verify-red')
const dateArg = args.find((a) => a.startsWith('--date='))

function todayHK() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Hong_Kong' }).format(new Date())
}
const DATE = dateArg ? dateArg.slice('--date='.length) : todayHK()
if (!/^\d{4}-\d{2}-\d{2}$/.test(DATE)) {
  console.log(`gen_work_orders  --date= 需要 YYYY-MM-DD 格式，收到「${DATE}」`)
  process.exit(2)
}

// --- 通用工具 -------------------------------------------------------------------
function nodeScript(rel, scriptArgs) {
  return spawnSync(process.execPath, [join(ROOT, rel), ...scriptArgs], {
    cwd: ROOT,
    encoding: 'utf8',
    timeout: 300_000,
  })
}
function bash(cmd) {
  return spawnSync('bash', ['-c', cmd], { cwd: ROOT, encoding: 'utf8', timeout: 300_000 })
}

/** 引用／註解感知的頂層物件計數（與 country_check.mjs 同一口徑）。 */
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
/** 數 pack 檔內 `key:` 陣列的頂層物件；引用常數（`routes: ROUTES`）會追到定義處。 */
function countField(src, key) {
  const re = new RegExp('(?:^|[\\s{,])' + key + '\\s*:\\s*', 'g')
  let m
  while ((m = re.exec(src))) {
    let p = m.index + m[0].length
    while (p < src.length && /\s/.test(src[p])) p++
    if (src[p] === '[') {
      const end = matchBracket(src, p)
      if (end >= 0) return countTopObjects(src.slice(p, end + 1))
    } else {
      const idm = /^([A-Za-z_$][\w$]*)/.exec(src.slice(p))
      if (idm) {
        const cm = new RegExp('\\b(?:const|let|var)\\s+' + idm[1] + '\\b[^=]*=\\s*\\[').exec(src)
        if (cm) {
          const cp = cm.index + cm[0].length - 1
          const end = matchBracket(src, cp)
          if (end >= 0) return countTopObjects(src.slice(cp, end + 1))
        }
      }
    }
  }
  const sm = new RegExp('\\b(?:const|let|var)\\s+' + key + '\\b[^=]*=\\s*\\[').exec(src)
  if (!sm) return null
  const sp = sm.index + sm[0].length - 1
  const end = matchBracket(src, sp)
  return end < 0 ? null : countTopObjects(src.slice(sp, end + 1))
}
function matchBracket(src, from) {
  const open = src[from]
  const close = open === '[' ? ']' : '}'
  let depth = 0
  let i = from
  while (i < src.length) {
    const c = src[i]
    if (c === "'" || c === '"' || c === '`') {
      const q = c
      i++
      while (i < src.length) {
        if (src[i] === '\\') {
          i += 2
          continue
        }
        if (src[i] === q) {
          i++
          break
        }
        i++
      }
      continue
    }
    if (c === '/' && (src[i + 1] === '/' || src[i + 1] === '*')) {
      if (src[i + 1] === '/') {
        while (i < src.length && src[i] !== '\n') i++
      } else {
        const e = src.indexOf('*/', i + 2)
        i = e < 0 ? src.length : e + 2
      }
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
function countElemOccurrences(src) {
  return (src.match(/(?:^|[\s{,])elementary\s*:/g) || []).length
}
function countUniOccurrences(src) {
  return (src.match(/(?:^|[\s{,])university\s*:/g) || []).length
}

// --- 國家包清單（深化與行軍兩軌共用） --------------------------------------------
const COUNTRIES = [
  'thailand',
  'korea',
  'philippines',
  'indonesia',
  'india',
  'malaysia',
  'vietnam',
  'myanmar',
  'cambodia',
  'singapore',
  'mongolia',
  'egypt',
  'iran',
  'iraq',
  'turkey',
  'germany',
  'uk',
  'france',
  'italy',
  'spain',
  'russia',
  'poland',
  'ukraine',
  'romania',
  'netherlands',
  'belgium',
  'usa',
  'canada',
  'mexico',
  'brazil',
  'colombia',
  'argentina',
  'peru',
  'venezuela',
]
function countryPacks() {
  const out = []
  for (const c of COUNTRIES) {
    const dir = join(ROOT, 'src', 'countries', c)
    if (!existsSync(dir)) continue
    for (const f of readdirSync(dir).sort()) {
      if (f.endsWith('Pack.ts')) out.push(`src/countries/${c}/${f}`)
    }
  }
  return out
}

// --- enrichment.md -------------------------------------------------------------
const TOURS = [
  {
    id: 'archipelago-spice-trade',
    title: '群島香料貿易之路',
    hint: '從摩鹿加群島的丁香與肉豆蔻出發，追蹤香料經海上絲路轉運至馬六甲與歐洲的路線，以及荷蘭東印度公司如何以暴力獨占貿易。',
  },
  {
    id: 'indian-ocean-monsoon',
    title: '印度洋季風航路',
    hint: '以西南季風與東北季風的漲落為軸，說明古代航商如何掌握風信往返東非、阿拉伯與印度，並帶出港口城市的興衰。',
  },
  {
    id: 'colonial-awakening-asia',
    title: '殖民時代的亞洲覺醒',
    hint: '從十九世紀中葉的條約口岸到二次大戰後的獨立浪潮，呈現亞洲各地民族運動與殖民體制的碰撞。',
  },
  {
    id: 'buddhist-maritime-roads',
    title: '佛教海上之路',
    hint: '跟隨求法僧與商船的軌跡，說明南傳佛教如何由印度經南海傳入東南亞群島，並留下寺塔與銘文。',
  },
  {
    id: 'crescent-to-nile-antiquity',
    title: '兩河與尼羅河的古國興衰',
    hint: '串聯美索不達米亞、法老埃及、阿契美尼德波斯與托勒密王朝，對照肥沃月彎與尼羅河流域早期帝國的興替。',
  },
  {
    id: 'islamic-golden-age-corridor',
    title: '巴格達與波斯的學術走廊',
    hint: '以阿拔斯王朝巴格達智慧宮為軸，串聯伊斯蘭時期伊拉克、伊朗與埃及的學術、翻譯與跨區商路。',
  },
  {
    id: 'ottoman-safavid-mamluk',
    title: '奧斯曼、薩非與馬穆魯克的三強角力',
    hint: '追蹤十六至十七世紀奧斯曼帝國、薩非波斯與馬穆魯克埃及在安納托利亞、兩河與紅海的權力消長。',
  },
  {
    id: 'modern-mena-crossroads',
    title: '運河、石油與現代中東重建',
    hint: '從蘇伊士運河開通與奧斯曼瓦解出發，串聯土耳其共和國、伊朗立憲與國有化、埃及與伊拉克近現代轉折。',
  },
  {
    id: 'silk-road-oases-and-empires',
    title: '絲綢之路：從長安到波斯與地中海',
    hint: '串聯漢唐西域通使、伊朗安息與薩珊波斯、伊拉克巴格達商路與安納托利亞門戶，呈現歐亞內陸綠洲與帝國貿易網的興衰。',
  },
  {
    id: 'steppe-empires-eurasia',
    title: '草原帝國橫貫歐亞：從游牧部族到蒙古西征',
    hint: '串聯蒙古高原游牧政權、元朝建制、波斯伊兒汗國與安納托利亞塞爾柱，對照草原騎兵如何改寫定居帝國版圖。',
  },
  {
    id: 'mainland-sea-kingdoms',
    title: '中南半島王權角力：吳哥、蒲甘、大城與大越',
    hint: '串聯柬埔寨吳哥、緬甸蒲甘與東吁、泰國大城與越南諸朝，呈現中南半島灌溉王國與跨區征戰的興替。',
  },
  {
    id: 'malacca-strait-entrepots',
    title: '馬六甲海峽的百年港市：從淡馬錫到新加坡',
    hint: '串聯三佛齊與淡馬錫、馬六甲蘇丹國、荷葡海權角逐與海峽殖民地，追蹤咽喉港市如何隨霸權轉移而重組。',
  },
  {
    id: 'east-asian-classical-order',
    title: '漢字與律令的東亞古典秩序：唐、新羅、日本與大越',
    hint: '串聯中國隋唐制度、朝鮮三國與高麗、日本飛鳥奈良律令改革與越南科舉立國，呈現東亞古典政治文化的傳播與在地化。',
  },
  {
    id: 'gunpowder-empires-and-east-asia',
    title: '火器時代的亞洲變局：十六至十七世紀軍事革命',
    hint: '串聯奧斯曼火砲、莫臥兒帝國、日本戰國鐵砲、明清火器與東南亞港城防務，對照火藥武器如何重塑亞洲戰場與政權。',
  },
  {
    id: 'ww2-pacific-and-asia-front',
    title: '二戰亞洲戰場全線：從盧溝橋、新加坡到菲律賓與沖繩',
    hint: '串聯中國抗戰、太平洋戰爭爆發、新加坡陷落、緬甸與菲律賓戰役及戰後獨立潮，呈現反法西斯戰線在東亞與東南亞的連動。',
  },
  {
    id: 'ancient-river-civilizations',
    title: '大河流域的早期國家：黃河、印度河、兩河與尼羅河',
    hint: '串聯商周中原、印度古國、美索不達米亞與法老埃及，對照四大古文明在文字、法典與早期國家形態上的異同。',
  },
  {
    id: 'arab-conquest-to-abbasids',
    title: '阿拉伯崛起與阿拔斯帝國：從沙漠商旅到巴格達大城',
    hint: '串聯伊斯蘭初興、法蒂瑪與阿拔斯巴格達、波斯納入與安納托利亞邊疆交鋒，呈現西亞北非政教秩序的重組。',
  },
  {
    id: 'maritime-sea-thalassocracies',
    title: '南海海洋帝國：室利佛逝、滿者伯夷與馬六甲',
    hint: '串聯印尼群島海上王國、馬六甲海峽港市、淡馬錫與菲律賓群島商路，呈現海權與海峽貿易的興衰。',
  },
  {
    id: 'korean-peninsula-crossroads',
    title: '朝鮮半島的千年中樞：三國鼎立、高麗抗蒙與朝鮮壬辰',
    hint: '串聯韓國三國、高麗、朝鮮王朝與中國隋唐元明清、日本豐臣及近代交會，呈現東北亞地緣樞紐的承壓與自立。',
  },
  {
    id: 'persia-from-achaemenids-to-qajar',
    title: '波斯高原的帝國輪迴：阿契美尼德、薩珊、薩非與立憲',
    hint: '串聯伊朗四大時代及其與兩河流域、安納托利亞、南亞邊疆的互動，追蹤波斯政制與文化傳統的延續。',
  },
  {
    id: 'anatolia-imperial-bridge',
    title: '安納托利亞千年橋樑：赫梯、拜占庭、奧斯曼與現代土耳其',
    hint: '串聯土耳其四時代並對照埃及、伊拉克與伊朗鄰境，呈現歐亞陸橋上多帝國遞嬗與共和國重建。',
  },
  {
    id: 'indian-subcontinent-empires',
    title: '南亞次大陸的統分之局：孔雀、莫臥兒、英屬與現代印度',
    hint: '串聯印度四大時代與印度洋航道、波斯與東南亞文化往來，呈現南亞帝國統一、殖民與分治的長線演變。',
  },
  {
    id: 'nile-crossroads-pharaohs-to-suez',
    title: '尼羅河的文明與要衝：法老、托勒密、馬穆魯克與蘇伊士',
    hint: '串聯埃及四大時代與兩河古國、奧斯曼帝國及近現代運河爭奪，追蹤紅海與地中海樞紐的千年變局。',
  },
  {
    id: 'red-river-and-champa-frontiers',
    title: '紅河三角洲與南進之路：越南獨立、陳朝抗蒙與阮朝一統',
    hint: '串聯越南四大時代及其與中國歷代、占婆、柬埔寨與泰國之互動，呈現中南半島東岸政權的成形與獨立。',
  },
  {
    id: 'irrawaddy-and-mekong-rivalries',
    title: '伊洛瓦底與湄公河的王權競逐：緬甸、泰國與柬埔寨',
    hint: '串聯蒲甘、東吁、吳哥、素可泰、大城至曼谷與殖民時代，對照中南半島內陸強權的此消彼長。',
  },
  {
    id: 'philippine-galleon-to-republic',
    title: '群島與大帆船貿易：菲律賓從西屬馬尼拉到獨立建國',
    hint: '串聯菲律賓四時代並對照中國閩粵海商、馬六甲與太平洋戰場，呈現太平洋西緣群島的跨洋連結與民族獨立。',
  },
  {
    id: 'cold-war-and-nonaligned-asia',
    title: '冷戰與不結盟運動下的亞洲新秩序',
    hint: '串聯新中國、印度、印尼、越南、韓國、埃及與東南亞諸國戰後建國與外交抉擇，對照冷戰格局中的亞洲道路。',
  },
  {
    id: 'reform-and-modernization-asia',
    title: '十九至二十世紀亞洲自強與現代化浪潮',
    hint: '串聯日本明治維新、中國洋務變法、泰國拉瑪五世、伊朗立憲、土耳其凱末爾與埃及現代化，比較列強壓力下的制度轉型。',
  },
  {
    id: 'rome-to-renaissance-europe',
    title: '羅馬遺產與歐洲文藝復興：義大利、法蘭西、西班牙與德意志',
    hint: '串聯古羅馬共和與帝國、中世紀卡佩與神聖羅馬帝國、伊比利亞收復失地與文藝復興城邦，呈現西歐古典傳統與近代轉折。',
  },
  {
    id: 'atlantic-empires-and-reformation',
    title: '大西洋海權與宗教改革：西班牙、荷蘭、英國與法蘭西',
    hint: '串聯宗教改革、荷蘭獨立戰爭與黃金時代、英國憲政演進與西荷英法海上競逐，追蹤歐洲重心由地中海轉向大西洋。',
  },
  {
    id: 'napoleon-to-1848-europe',
    title: '革命、復辟與民族統合：從法國大革命、維也納會議到一八四八',
    hint: '串聯法國大革命與拿破崙戰爭、維也納體系、比利時獨立、德義統一前夜與荷羅憲政變局，對照十九世紀歐洲秩序重塑。',
  },
  {
    id: 'eastern-europe-and-steppe-frontiers',
    title: '東歐諸邦與歐亞草原邊疆：基輔羅斯、波蘭立陶宛、烏克蘭與羅馬尼亞',
    hint: '串聯基輔羅斯與蒙古西征、皮雅斯特與波蘭立陶宛聯邦、哥薩克與多瑙河公國，呈現東歐定居王國與草原及帝國邊疆的互動。',
  },
  {
    id: 'americas-ancient-to-independence',
    title: '美洲古文明至獨立浪潮：墨西哥、秘魯、哥倫比亞、委內瑞拉、阿根廷與巴西',
    hint: '串聯阿茲特克與印加帝國、殖民總督區建制與十九世紀拉丁美洲獨立運動，對照西葡美洲由帝國領地走向諸共和國與帝國的歷程。',
  },
  {
    id: 'north-atlantic-and-modern-americas',
    title: '北美聯邦與近代美洲變局：美國、加拿大、墨西哥與南美工業化',
    hint: '串聯美國獨立與內戰、加拿大聯邦自治、墨西哥革命與巴西阿根廷近代國家轉型，呈現西半球制度演進與跨洲連結。',
  },
]

// 既有成語條目中，時代與史實精準對應本庫事件節點但尚未把 eraLink.kind 接成 event 者。
const CHENGYU_EVENT_TARGETS = [
  { id: 'cn-chengyu-xietianzi', eventId: '196-xudu', year: 196, note: '曹操迎獻帝都許（196-xudu）' },
  { id: 'cn-chengyu-wuyan', eventId: '223-liubei-death', year: 223, note: '劉備卒於永安託孤（223-liubei-death）' },
  { id: 'cn-chengyu-sizhuge', eventId: '234-wuzhangyuan', year: 234, note: '五丈原諸葛亮卒（234-wuzhangyuan）' },
  { id: 'cn-chengyu-lebusishu', eventId: '263-fall-of-shu', year: 263, note: '魏滅蜀、劉禪降魏（263-fall-of-shu）' },
]

function buildEnrichment() {
  const lines = []
  const counts = { elem: 0, critical: 0, country: 0, tour: 0, chengyu: 0, depth: 0 }

  // A. 小學生層缺口：imperial pack 依 +10 步進拆批（每批約 10–15 分鐘可完成並提交），
  //    避免單張大檔一次補 40 餘張而在 TIMEUP 前未能達標。
  const imperialDir = join(ROOT, 'src', 'imperial', 'data')
  if (existsSync(imperialDir)) {
    for (const f of readdirSync(imperialDir).sort()) {
      if (!f.endsWith('Pack.ts')) continue
      const rel = `src/imperial/data/${f}`
      const src = readFileSync(join(ROOT, rel), 'utf8')
      const elem = countElemOccurrences(src)
      const uni = countUniOccurrences(src)
      if (uni === 0 || elem >= uni) continue
      const STEP = 10
      for (let target = Math.min(uni, elem + STEP); ; target = Math.min(uni, target + STEP)) {
        lines.push(
          `☐ ${rel}｜補齊小學生層（進度目標 ${target}/${uni}）：本檔原有 university 層 ${uni} 個、elementary 層 ${elem} 個；` +
            `為尚未具備小學生層之事件卡補寫小學生層（以淺白書面語書寫、同一史實，≥60 字且維持三層分級，不准灌水）｜` +
            `驗收=node scripts/audit_reading_layers.mjs --require-elem-count=${rel}:${target}`,
        )
        counts.elem++
        if (target >= uni) break
      }
    }
  }

  // B. 關鍵事變缺口／未標：audit_critical --todo 的編號項（界線年已由該腳本豁免）。
  const crit = nodeScript('scripts/audit_critical.mjs', ['--todo', '60'])
  if (crit.status === 0 || (crit.stdout || '').includes('→')) {
    for (const raw of (crit.stdout || '').split('\n')) {
      const m = /^(\d+)\.\s*(缺口|未標)｜([^｜]+)｜(-?\d+)｜([\s\S]*)$/.exec(raw.trim())
      if (!m) continue
      const [, , kind, era, year, rest] = m
      const arrow = rest.lastIndexOf(' → ')
      if (arrow < 0) continue
      const detail = rest.slice(0, arrow).trim()
      const file = rest.slice(arrow + 3).trim()
      const instruction =
        kind === '缺口'
          ? `該關鍵年完全沒有事件卡（${detail}）：新增事件卡並設 critical: true（出處引原典，深度需過 audit:event-depth）`
          : `${detail}：判斷是否關鍵事變；若是，於既有卡加 critical: true。驗收只認 critical: true——若判斷非關鍵，於 note 寫明理由並回報調整驗收方式，勿逕行勾 ☑`
      lines.push(
        `☐ ${file}｜${era} ${year} 年｜${instruction}｜驗收=node scripts/audit_critical.mjs --era ${era} --year ${year}`,
      )
      counts.critical++
    }
  }

  // C. 國家包深化：
  //    - 尚未達 15 事／8 人物者維持既定第 1–2 階梯次（承襲既有封鎖註記不變）；
  //    - 已達 15 事／8 人物但未達 18 事／10 人物者，推進第 3 階（每單增幅 ≤+3 事／+2 人物），
  //      適合本機模型單輪穩定交付且每單皆為可重跑之紅→綠斷言。
  for (const rel of countryPacks()) {
    const src = readFileSync(join(ROOT, rel), 'utf8')
    const events = countField(src, 'events')
    const people = countField(src, 'people')
    if (events === null || people === null) continue
    if (events < 15 || people < 8) {
      let curE = events
      let curP = people
      let tier = 1
      while (curE < 15 || curP < 8) {
        const nextE = curE < 15 ? Math.min(15, curE + 4) : curE
        const nextP = curP < 8 ? Math.min(8, curP + 3) : curP
        lines.push(
          `☐ ${rel}｜國家包深化第 ${tier} 階：事件由 ${curE} 張補至 ≥${nextE}、人物由 ${curP} 位補至 ≥${nextP}` +
            `（僅用該國既有領域鍵與既有史料口徑；每一筆新增都要有出處與三層閱讀筆記，不准灌水湊數）｜` +
            `驗收=node scripts/country_check.mjs ${rel} --no-wiki --min-events=${nextE} --min-people=${nextP}`,
        )
        counts.country++
        curE = nextE
        curP = nextP
        tier++
        if (tier > 3) break
      }
    } else if (events < 18 || people < 10) {
      const nextE = Math.max(events, 18)
      const nextP = Math.max(people, 10)
      lines.push(
        `☐ ${rel}｜國家包深化第 3 階：事件由 ${events} 張補至 ≥${nextE}、人物由 ${people} 位補至 ≥${nextP}` +
          `（僅用該國既有領域鍵與既有史料口徑；每一筆新增都要有出處與三層閱讀筆記，不准灌水湊數）｜` +
          `驗收=node scripts/country_check.mjs ${rel} --no-wiki --min-events=${nextE} --min-people=${nextP}`,
      )
      counts.country++
    }
  }

  // D. 故事導覽：僅列出尚未寫入 src/lib/storyTours.ts 的導覽 id；
  // 驗收先重產 public/search-index.json（該檔 gitignored，CI 乾淨樹上直接跑 verify_tours 會失敗）。
  const tourFile = join(ROOT, 'src', 'lib', 'storyTours.ts')
  const existingTourSrc = existsSync(tourFile) ? readFileSync(tourFile, 'utf8') : ''
  for (const t of TOURS) {
    if (new RegExp(`id:\\s*['"]${t.id}['"]`).test(existingTourSrc)) continue
    lines.push(
      `☐ src/lib/storyTours.ts｜新增故事導覽 ${t.id}（${t.title}）：${t.hint}` +
        `至少 5 站，每站（topic, era, year, eventId）四元組必須存在於 public/search-index.json（先跑 npm run build:search 核對）｜` +
        `驗收=node --experimental-strip-types scripts/build_search_index.ts && node scripts/verify_tours.mjs --require=${t.id}`,
    )
    counts.tour++
  }

  // E. 成語事件連結：把精準對應本庫事件節點但尚未掛接 event 的成語補齊 eraLink（使年表能顯示成語卡）。
  const idiomsPath = join(ROOT, 'src', 'chengyu', 'data', 'idioms.json')
  if (existsSync(idiomsPath)) {
    const idioms = JSON.parse(readFileSync(idiomsPath, 'utf8'))
    const byId = new Map(idioms.map((it) => [it.id, it]))
    for (const target of CHENGYU_EVENT_TARGETS) {
      const it = byId.get(target.id)
      if (!it || it.eraLink?.kind === 'event') continue
      lines.push(
        `☐ src/chengyu/data/idioms.json｜成語事件連結 ${target.id}（${it.lemma}）：` +
          `將 eraLink 改接本庫既有事件 ${target.note}（kind: "event", id: "${target.eventId}", year: ${target.year}），` +
          `使地圖年表能顯示該成語卡；保留原有出處與考證口徑｜` +
          `驗收=node scripts/audit_chengyu_coverage.mjs --require=${target.id} && node scripts/audit_chengyu.mjs`,
      )
      counts.chengyu++
    }
  }

  // F. 三層字數缺口：audit_event_depth 的非系列註記項。系列級共用句不列入，
  //    避免逼代理湊字灌水。驗收用 --require，開工應為紅、補達門檻後轉綠。
  const depth = nodeScript('scripts/audit_event_depth.mjs', ['--gaps-json'])
  if (depth.status === 0) {
    try {
      const payload = JSON.parse(depth.stdout || '{}')
      const seen = new Set()
      for (const g of payload.gaps || []) {
        if (!g.file || !g.id || !g.layerKey || !g.min) continue
        const key = `${g.file}#${g.id}:${g.layerKey}`
        if (seen.has(key)) continue
        seen.add(key)
        const cmd = `node scripts/audit_event_depth.mjs --require=${key}`
        const probe = bash(cmd)
        if (probe.status === 0) continue
        lines.push(
          `☐ ${g.file}#${g.id}｜補${g.layer}層至 ≥${g.min} 字（現 ${g.chars} 字；` +
            `以同一史實加厚，不准灌水、不准改寫成另一件事）｜驗收=${cmd}`,
        )
        counts.depth++
      }
    } catch {
      console.log('gen_work_orders  audit_event_depth --gaps-json 解析失敗，三層缺口略過')
    }
  }

  const header = [
    `# 執行計畫（${DATE}）— 內容加厚與關鍵事變`,
    '',
    '本檔由 `scripts/gen_work_orders.mjs` 於產生當日實況計算，供本機排程代理 `enrich`',
    '（`node scripts/agent-queue.mjs plan --track=enrichment`）依序領單執行。',
    '',
    '工作規則：',
    '1. 每條行首的「驗收=」指令在開工時應為紅（exit 非 0）；做完後重跑，exit 0 才把行首 `☐` 改 `☑` 並提交。',
    '2. 數字只沿用條目既有欄位已登記之數；不准編造引文，不確定處加「說者謂」。',
    '3. 全站文字一律正體中文書面語；引文與史料題名照原形保留。',
    '',
  ]
  return { track: 'enrichment', header, lines, counts }
}

// --- map.md ---------------------------------------------------------------------
function buildMap() {
  const r = nodeScript('scripts/audit_war_shape.mjs', ['--json'])
  const lines = []
  let keys = []
  try {
    const j = JSON.parse(r.stdout)
    const byKey = new Map()
    for (const g of j.schematicAll || []) {
      if (!byKey.has(g.key)) byKey.set(g.key, [])
      byKey.get(g.key).push(g)
    }
    keys = [...byKey.keys()].sort()
    for (const key of keys) {
      const rings = byKey.get(key)
      const srcs = [...new Set(rings.map((g) => g.src))]
      const pts = rings.reduce((s, g) => s + g.pts, 0)
      lines.push(
        `☐ ${srcs[0]}｜色塊 ${key} 幾何改善：共 ${rings.length} 個環（計 ${pts} 點）被判定為示意框` +
          `（最長共線段佔環周長過高或點數不足）；改繪為貼合史實疆域的曲折邊界，僅用既有領域鍵，` +
          `不准憑空造政權；若環分布於其他源檔（${srcs.slice(1).join('、')||'無'}）一併修正｜` +
          `驗收=node scripts/audit_war_shape.mjs --require=${key} && npm run audit:map`,
      )
    }
  } catch {
    console.log('gen_work_orders  audit_war_shape --json 解析失敗，map.md 留空')
  }
  const header = [
    `# 執行計畫（${DATE}）— 地圖色塊幾何（示意框環逐 key 改善）`,
    '',
    `本檔由 \`scripts/gen_work_orders.mjs\` 產生，按 \`audit_war_shape.mjs --json\` 的去重 key 清單` +
      `（共 ${keys.length} 個）逐 key 一單，供排程代理 \`map\` 領單執行。`,
    '',
    '工作規則：',
    '1. 幾何改善只准改環的座標序列，不准改領域鍵、不准新增政權。',
    '2. 每條的驗收同時斷言該 key 已無示意框環，且全庫 `audit:map` 維持綠。',
    '3. 做完即跑該行驗收，exit 0 後把行首 `☐` 改 `☑` 並提交。',
    '',
  ]
  return { track: 'map', header, lines, counts: { schematic: keys.length } }
}

// --- march.md ---------------------------------------------------------------------
function buildMarch() {
  const lines = []
  let n = 0
  for (const rel of countryPacks()) {
    const src = readFileSync(join(ROOT, rel), 'utf8')
    const routes = countField(src, 'routes')
    if (routes === null || routes >= 8) continue
    const R = Math.min(8, routes + 2)
    lines.push(
      `☐ ${rel}｜行軍線不足：現有 ${routes} 條，補至 ≥${R} 條代表路線` +
        `（年份錨定該包既有事件年份；座標以 P(lon, lat) 撰寫；海路加註海線口徑；出處具名引用實存史料或戰史《》）｜` +
        `驗收=node scripts/country_check.mjs ${rel} --no-wiki --min-routes=${R} && python3 scripts/check_route_landmarks.py`,
    )
    n++
  }
  const header = [
    `# 執行計畫（${DATE}）— 行軍線（行軍線少於八條的國家包）`,
    '',
    '本檔由 `scripts/gen_work_orders.mjs` 產生，供排程代理 `march` 領單執行。',
    '',
    '工作規則：',
    '1. 路線 year 必須是該包既有事件的年份（country_check 的 wiring 檢查會核對）。',
    '2. 陸路不得入海、海路須加註海線口徑；出處不具名者不收。',
    '3. 做完即跑該行驗收（含 check_route_landmarks.py），exit 0 後把 `☐` 改 `☑` 並提交。',
    '',
  ]
  return { track: 'march', header, lines, counts: { routes: n } }
}

// --- citations.md／portraits.md：原樣承襲 ----------------------------------------------
function planDirs() {
  if (!existsSync(PLANS)) return []
  return readdirSync(PLANS, { withFileTypes: true })
    .filter((d) => d.isDirectory() && /^\d{4}-\d{2}-\d{2}$/.test(d.name))
    .map((d) => d.name)
    .sort()
}
function carryForward(track, note) {
  const dirs = planDirs().filter((d) => d !== DATE)
  const srcDir = dirs[dirs.length - 1]
  const lines = []
  let sourceNote = '（無舊計畫目錄可承襲）'
  if (srcDir) {
    const p = join(PLANS, srcDir, `${track}.md`)
    if (existsSync(p)) {
      lines.push(
        ...readFileSync(p, 'utf8')
          .split('\n')
          .filter((l) => /^\s*☐/.test(l)),
      )
      sourceNote = `docs/plans/${srcDir}/${track}.md`
    }
  }
  const header = [
    `# 執行計畫（${DATE}）— ${track === 'citations' ? '內容正確性查證' : '頭像'}`,
    '',
    note,
    '',
    `本檔承襲 ${sourceNote} 之未完成 ☐ 行（原樣複製，含 blocked 標記；agent-queue 的待辦計數會排除 blocked 行）。`,
    '',
  ]
  return { track, header, lines, counts: { carried: lines.length }, carried: true }
}

// --- 驗收紅→綠檢查（--verify-red） ----------------------------------------------------------
const MUTATING = [/--mark\b/, /--apply\b/, /--fix\b/, /\bsed\s+-i\b/, /--write\b/]
const RECURSIVE = [/plan_verify/, /gate-ci/, /npm\s+run\s+(gates|build|dev|lint)\b/]
function acceptanceOf(line) {
  const i = line.indexOf('驗收=')
  if (i < 0) return null
  return line
    .slice(i + '驗收='.length)
    .replace(/\s*｜\s*blocked:.*$/u, '')
    .replace(/`/g, '')
    .trim()
    .replace(/(?:（[^）]*）|[。．，、；])+$/gu, '')
    .trim()
}
function verifyRed(files) {
  let unexpected = 0
  let warned = 0
  let red = 0
  let skipped = 0
  for (const { track, lines, carried } of files) {
    let fileRed = 0
    let fileGreen = 0
    for (const [i, line] of lines.entries()) {
      const cmd = acceptanceOf(line)
      if (!cmd) continue
      if (MUTATING.some((re) => re.test(cmd)) || RECURSIVE.some((re) => re.test(cmd))) {
        skipped++
        continue
      }
      const r = bash(cmd)
      if (r.status === 0) {
        fileGreen++
        const tag = `${track}.md 第 ${i + 1} 行`
        if (carried) {
          warned++
          console.log(`  ⚠ ${tag} 驗收已是綠（承襲行，可能上游已完成）：${cmd.slice(0, 70)}`)
        } else {
          unexpected++
          console.log(`  ✗ ${tag} 驗收未紅＝斷言失效：${cmd.slice(0, 70)}`)
        }
      } else {
        fileRed++
        red++
      }
    }
    console.log(`  ${track}.md — 紅 ${fileRed}／綠 ${fileGreen}`)
  }
  console.log(`verify-red — 紅 ${red}／新單見綠 ${unexpected}／承襲行見綠 ${warned}／跳過 ${skipped}`)
  return unexpected
}

/**
 * 承襲上一期計畫同軌道中已標 `blocked:` 之條目：以驗收指令為鍵比對，
 * 避免新開日期目錄時把本機代理已查實不可解之封鎖項重新洗成待辦、白燒算力。
 */
function previousBlockedByAcceptance(track) {
  const dirs = planDirs().filter((d) => d !== DATE)
  const srcDir = dirs[dirs.length - 1]
  const map = new Map()
  if (!srcDir) return map
  const p = join(PLANS, srcDir, `${track}.md`)
  if (!existsSync(p)) return map
  for (const line of readFileSync(p, 'utf8').split('\n')) {
    if (!/^\s*☐/.test(line)) continue
    const bm = /(\s*｜\s*blocked:.*)$/iu.exec(line)
    if (!bm) continue
    const cmd = acceptanceOf(line)
    if (cmd && !map.has(cmd)) map.set(cmd, bm[1])
  }
  return map
}
function applyPreviousBlocked(fileObj) {
  const blockedMap = previousBlockedByAcceptance(fileObj.track)
  let preserved = 0
  fileObj.lines = fileObj.lines.map((line) => {
    if (/\bblocked\s*:/i.test(line)) return line
    const cmd = acceptanceOf(line)
    const suffix = cmd ? blockedMap.get(cmd) : null
    if (!suffix) return line
    preserved++
    return line + suffix
  })
  fileObj.preservedBlocked = preserved
  return fileObj
}

// --- 主流程 -------------------------------------------------------------------------------
const files = [buildEnrichment(), buildMap(), buildMarch()].map(applyPreviousBlocked)
files.push(
  carryForward(
    'citations',
    '本軌道工作為 outcomeSource 點名出處之查證：只改 outcomeSource 欄，一字不虛；blocked 行屬等待上游裁決，不准硬做。',
  ),
)
files.push(
  carryForward(
    'portraits',
    '本軌道工作為頭像補件與授權核對：授權口徑以 scripts/portrait_license.mjs 為準，NC／ND 不准。',
  ),
)

console.log(`gen_work_orders — 日期 ${DATE}（${WRITE ? 'write' : 'dry-run'}）`)
let total = 0
for (const f of files) {
  total += f.lines.length
  const bNote = f.preservedBlocked ? `，其中承襲封鎖 ${f.preservedBlocked} 條` : ''
  if (f.track === 'enrichment') {
    console.log(
      `  enrichment.md  ☐ ${f.lines.length} 條（小學生層 ${f.counts.elem}＋關鍵事變 ${f.counts.critical}` +
        `＋國家深化 ${f.counts.country}＋故事導覽 ${f.counts.tour}＋成語連結 ${f.counts.chengyu}` +
        `＋三層字數 ${f.counts.depth}${bNote}）`,
    )
  } else if (f.track === 'map') {
    console.log(`  map.md         ☐ ${f.lines.length} 條（示意框色塊 ${f.counts.schematic} key${bNote}）`)
  } else if (f.track === 'march') {
    console.log(`  march.md       ☐ ${f.lines.length} 條（行軍線不足${bNote}）`)
  } else {
    console.log(`  ${f.track}.md       ☐ ${f.lines.length} 條（承襲）`)
  }
}
console.log(`  合計 ☐ ${total} 條`)

if (VERIFY_RED) {
  console.log('verify-red — 逐條重跑驗收（新單應為紅；見綠即斷言失效）：')
  const bad = verifyRed(files)
  if (bad) {
    console.log(`✗ ${bad} 條新單驗收未紅——斷言失效，先修產生器再寫檔`)
    process.exit(1)
  }
}

if (WRITE) {
  const dir = join(PLANS, DATE)
  mkdirSync(dir, { recursive: true })
  for (const f of files) {
    const body = [...f.header, ...f.lines, ''].join('\n')
    const p = join(dir, `${f.track}.md`)
    writeFileSync(p, body)
    console.log(`  寫入 ${p.slice(ROOT.length + 1)}（${f.lines.length} 條）`)
  }
} else {
  console.log('（dry-run：未寫檔。加 --write 寫入，加 --verify-red 先證紅。）')
}