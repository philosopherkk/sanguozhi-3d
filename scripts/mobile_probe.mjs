#!/usr/bin/env node
/**
 * mobile_probe.mjs — 全時代手機實測（無頭 Chrome 觸控模擬，需要本機有 Chrome）。
 *
 *   node scripts/mobile_probe.mjs                 29 個時代 × 三種寬度（390／768／1440）＋斷點回歸
 *   node scripts/mobile_probe.mjs --eras=tang,edo 只測指定時代
 *   node scripts/mobile_probe.mjs --narrow        只測 390 寬（快）
 *   node scripts/mobile_probe.mjs --breakpoints   只測斷點回歸（400／768／1024／1440）
 *
 * 一次最多 5 個時代（MOBILE_PROBE_MAX_ERAS 放寬）；超量會直接 exit 3 並列好分批指令。
 *
 * 390×844 每個時代檢查：
 *   load     主區有內容、頁面沒有未捕捉例外
 *   width    scrollWidth ≤ 390（無橫向溢出）
 *   scroll   頁面比視窗長，且一指從地圖上「沒被浮層吃掉」的位置上滑，整頁真的會捲
 *   trap     地圖面積中「會吞掉上下滑」的比例（內部捲動區、touch-action:none）≤ 50%
 *   sticky   捲入內容後分頁列黏在頂部
 * 768／1440 只查 load 與 width（桌面與平板必須維持原樣）。
 *
 * --breakpoints（400×760／768×1024／1024×768／1440×900）檢查批次 5 與斷點回歸：
 *   400×760  清除 localStorage 後首次載入：圖層預設收起（Map2D／EraMapView）、
 *            EraBar 作用中按鈕置中可見、底欄／圖層按鈕達 --tap-min（44×44）
 *   768×1024 載入、無例外、無橫向溢出、EraBar 作用中按鈕可見
 *   1024×768 清除 localStorage 後首次載入：無橫向溢出、勢力圖層預設開啟
 *   1440×900 載入、無例外、無橫向溢出
 *
 * 找不到 Chrome：印 SKIP 並以 0 結束。有任何時代失敗：結束碼 1。
 * 環境問題（可用記憶體唔夠、CDP 呼叫逾時／renderer 崩潰）：結束碼 3＝未量，
 *   唔准當通過——呢啲情況低下嘅「主區無內容／無溢出」全部係假的。
 * 時代清單讀自 src/state/TopicContext.tsx，新增時代會自動納入。
 */
import { execFileSync, spawn } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(fileURLToPath(import.meta.url), '..', '..')
const arg = (k) => process.argv.find((a) => a.startsWith(`--${k}=`))?.split('=')[1]
const narrowOnly = process.argv.includes('--narrow')
const breakpointsOnly = process.argv.includes('--breakpoints')
const pick = arg('eras')?.split(',')
/** ⚠ 端口要問系統攞：寫死＋`--strictPort` 會令自己嘅 vite 起唔到，探針卻量住
 *  另一個工作區（甚至讀者開住嘅 dev server）嘅頁面＝假綠（kid_probe 12-01 實錄）。 */
function freePort() {
  return new Promise((resolve, reject) => {
    const srv = createServer()
    srv.on('error', reject)
    srv.listen(0, '127.0.0.1', () => {
      const { port } = srv.address()
      srv.close(() => resolve(port))
    })
  })
}
const VITE_PORT = await freePort()
const CDP_PORT = await freePort()
const TAP_MIN_PX = 44 // src/mobile.css --tap-min: 2.75rem (44px)
const BREAKPOINT_DEFAULT_ERAS = [
  'sanguo',
  'tang',
  'azuchi',
  'modern',
  'sengoku',
  // 四國各取一期：斷點回歸要覆蓋到矢量底圖（asiaPx）畫布，
  // 只測日本戰區就等於四國殼層從來冇跑過斷點。
  'kojoseon',
  'thayutthaya',
  'vndynasty',
  'mymalacca',
]
/** 地圖圖層開關（`useMapLayers`）會隨狹屏重排的時代：走 `EraMapView` 的深究包都算。
 *  十一國 pack 經 `DeepDiveApp` → `DeepDiveMapStage` → `EraMapView`，同一條路徑。 */
const RESPONSIVE_LAYER_ERAS = new Set([
  'sanguo',
  'kofun',
  'asuka',
  'nara',
  'heian',
  'kamakura',
  'muromachi',
  'azuchi',
  'edo',
  'bakumatsu',
  'modern',
  // 韓國
  'koancient',
  'kogoryeo',
  'kojoseon',
  'komodern',
  // 泰國
  'thsukhothai',
  'thayutthaya',
  'thchakri',
  'thmodern',
  // 越南
  'vnnorth',
  'vndynasty',
  'vnnguyen',
  'vnmodern',
  // 馬來西亞
  'mymalacca',
  'mycolonial',
  'mymerdeka',
  'mymodern',
  // 菲律賓
  'phspanish',
  'phrevolution',
  'phwar',
  'phmodern',
  // 印尼
  'idkingdoms',
  'iddutch',
  'idindependence',
  'idmodern',
  // 印度
  'inancient',
  'inmughal',
  'inbritish',
  'inmodern',
  // 緬甸
  'mmpagan',
  'mmtoungoo',
  'mmkonbaung',
  'mmmodern',
  // 柬埔寨
  'khfunan',
  'khangkor',
  'khpostangkor',
  'khmodern',
  // 新加坡
  'sgtemasek',
  'sgstraits',
  'sgwwii',
  'sgrepublic',
  // 蒙古
  'mnsteppe',
  'mnempire',
  'mnnorthern',
  'mnmodern',
  // 埃及
  'egpharaonic',
  'egptolemaic',
  'egislamic',
  'egmodern',
  // 伊朗
  'irpersia',
  'irislamic',
  'irsafavid',
  'irmodern',
  // 伊拉克
  'iqmesopotamia',
  'iqabbasid',
  'iqottoman',
  'iqmodern',
  // 土耳其
  'trancient',
  'trseljuk',
  'trottoman',
  'trrepublic',
  // 德國
  'dehre',
  'deprussia',
  'deweimar',
  'demodern',
  // 英國
  'ukmedieval',
  'uktudor',
  'ukempire',
  'ukmodern',
  // 法國
  'frmedieval',
  'frbourbon',
  'frrevolution',
  'frmodern',
  // 義大利
  'itrome',
  'itrenaissance',
  'itrisorgimento',
  'itmodern',
  // 西班牙
  'esreconquista',
  'esempire',
  'esbourbon',
  'esmodern',
  // 俄羅斯
  'rurus',
  'ruempire',
  'rusoviet',
  'rumodern',
  // 波蘭
  'plpiast',
  'plcommonwealth',
  'plinterwar',
  'plmodern',
  // 烏克蘭
  'uakyivan',
  'uacossack',
  'uasoviet',
  'uamodern',
  // 羅馬尼亞
  'rodacia',
  'roprincipalities',
  'rokingdom',
  'romodern',
  // 荷蘭
  'nlrevolt',
  'nlgolden',
  'nlkingdom',
  'nlmodern',
  // 比利時
  'beflanders',
  'berevolution',
  'beworldwars',
  'bemodern',
])
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const CHROME = [
  process.env.CHROME_BIN,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].find((p) => p && existsSync(p))
if (!CHROME) {
  console.log('mobile_probe — SKIP（找不到 Chrome，可用 CHROME_BIN 指定）')
  process.exit(0)
}

function eraList() {
  const src = readFileSync(join(ROOT, 'src/state/TopicContext.tsx'), 'utf8')
  const grab = (name) => {
    const i = src.indexOf(`export const ${name}`)
    const j = src.indexOf('\n]', i)
    return [...src.slice(i, j).matchAll(/id: '([a-z]+)'/g)].map((m) => m[1])
  }
  return [
    ...grab('CHINA_ERA_SLOTS').map((e) => [e, 'china']),
    ...grab('JAPAN_ERA_SLOTS').map((e) => [e, 'japan']),
    // 十一國：槽位來源同中日一樣在 TopicContext，漏咗就等於探針從來冇去過十一國殼層
    ...grab('KOREA_ERA_SLOTS').map((e) => [e, 'korea']),
    ...grab('THAILAND_ERA_SLOTS').map((e) => [e, 'thailand']),
    ...grab('VIETNAM_ERA_SLOTS').map((e) => [e, 'vietnam']),
    ...grab('MALAYSIA_ERA_SLOTS').map((e) => [e, 'malaysia']),
    ...grab('PHILIPPINES_ERA_SLOTS').map((e) => [e, 'philippines']),
    ...grab('INDONESIA_ERA_SLOTS').map((e) => [e, 'indonesia']),
    ...grab('INDIA_ERA_SLOTS').map((e) => [e, 'india']),
    ...grab('MYANMAR_ERA_SLOTS').map((e) => [e, 'myanmar']),
    ...grab('CAMBODIA_ERA_SLOTS').map((e) => [e, 'cambodia']),
    ...grab('SINGAPORE_ERA_SLOTS').map((e) => [e, 'singapore']),
    ...grab('MONGOLIA_ERA_SLOTS').map((e) => [e, 'mongolia']),
    ...grab('EGYPT_ERA_SLOTS').map((e) => [e, 'egypt']),
    ...grab('IRAN_ERA_SLOTS').map((e) => [e, 'iran']),
    ...grab('IRAQ_ERA_SLOTS').map((e) => [e, 'iraq']),
    ...grab('TURKEY_ERA_SLOTS').map((e) => [e, 'turkey']),
    ...grab('GERMANY_ERA_SLOTS').map((e) => [e, 'germany']),
    ...grab('UK_ERA_SLOTS').map((e) => [e, 'uk']),
    ...grab('FRANCE_ERA_SLOTS').map((e) => [e, 'france']),
    ...grab('ITALY_ERA_SLOTS').map((e) => [e, 'italy']),
    ...grab('SPAIN_ERA_SLOTS').map((e) => [e, 'spain']),
    ...grab('RUSSIA_ERA_SLOTS').map((e) => [e, 'russia']),
    ...grab('POLAND_ERA_SLOTS').map((e) => [e, 'poland']),
    ...grab('UKRAINE_ERA_SLOTS').map((e) => [e, 'ukraine']),
    ...grab('ROMANIA_ERA_SLOTS').map((e) => [e, 'romania']),
    ...grab('NETHERLANDS_ERA_SLOTS').map((e) => [e, 'netherlands']),
    ...grab('BELGIUM_ERA_SLOTS').map((e) => [e, 'belgium']),
    ...grab('USA_ERA_SLOTS').map((e) => [e, 'usa']),
    ...grab('CANADA_ERA_SLOTS').map((e) => [e, 'canada']),
    ...grab('MEXICO_ERA_SLOTS').map((e) => [e, 'mexico']),
    ...grab('BRAZIL_ERA_SLOTS').map((e) => [e, 'brazil']),
    ...grab('COLOMBIA_ERA_SLOTS').map((e) => [e, 'colombia']),
    ...grab('ARGENTINA_ERA_SLOTS').map((e) => [e, 'argentina']),
    ...grab('PERU_ERA_SLOTS').map((e) => [e, 'peru']),
    ...grab('VENEZUELA_ERA_SLOTS').map((e) => [e, 'venezuela']),
  ]
}

/**
 * 環境檢查：呢支探針要養住 vite＋Chrome，而本機模型常駐食住幾十 GB。
 * 記憶體唔夠時 Chrome 會俾系統殺，CDP 呼叫之後永不回覆（node 以 13 結束，
 * 連失敗清單都冇），或者量返一堆「無內容／無溢出」嘅假結果。唔夠就 exit 3。
 */
function assertMemory(when) {
  let freeMB = null
  let swapMB = null
  try {
    const out = execFileSync('vm_stat', { encoding: 'utf8' })
    const page = Number(out.match(/page size of (\d+) bytes/)?.[1] || 4096)
    const pages = (label) => Number(out.match(new RegExp(`Pages ${label}:\\s+(\\d+)\\.`))?.[1] || 0)
    freeMB = Math.round(((pages('free') + pages('speculative')) * page) / 1048576)
  } catch {
    /* 非 macOS：跳過檢查 */
  }
  try {
    const out = execFileSync('sysctl', ['-n', 'vm.swapusage'], { encoding: 'utf8' })
    const m = out.match(/free\s*=\s*([\d.]+)M/)
    if (m) swapMB = Math.round(Number(m[1]))
  } catch {
    /* 同上 */
  }
  const need = Number(process.env.MOBILE_PROBE_MIN_MB || 800)
  if (freeMB === null || freeMB + (swapMB ?? 0) >= need) return
  console.log(
    `mobile_probe — ${when}：可用記憶體唔夠（free ${freeMB}MB＋swap ${swapMB ?? '?'}MB < ${need}MB）。` +
      `模型常駐時 Chrome 撐到一半會俾系統殺，嗰時嘅「主區無內容／無橫向溢出」全部係假結果。\n` +
      `處理：先收掉模型或關返食記憶體嘅 app，或者用 MOBILE_PROBE_MIN_MB=<MB> 放寬。\n未量 = 未過`,
  )
  process.exit(3)
}
assertMemory('啟動前')

const tmp = mkdtempSync(join(tmpdir(), 'hf-probe-'))
// 直送 node＋vite.js（同 kid_probe）：`npx vite` 嘅 kill() 只殺 wrapper，真身留低霸住端口；
// stdio:'ignore' 更令 vite 起唔到時完全冇跡象，探針照樣落 about:blank 量一圈
const viteBin = join(ROOT, 'node_modules/vite/bin/vite.js')
let viteErr = ''
let viteExit = null
const vite = spawn(
  process.execPath,
  [viteBin, '--host', '::1', '--port', String(VITE_PORT), '--strictPort'],
  { cwd: ROOT, stdio: ['ignore', 'ignore', 'pipe'] },
)
vite.stderr.on('data', (d) => {
  viteErr += d
})
vite.on('exit', (code) => {
  viteExit = code
})
const chrome = spawn(
  CHROME,
  [
    '--headless=new',
    `--remote-debugging-port=${CDP_PORT}`,
    '--no-first-run',
    '--disable-gpu',
    `--user-data-dir=${tmp}`,
    'about:blank',
  ],
  { stdio: 'ignore' },
)
function cleanup() {
  vite.kill()
  chrome.kill()
  try {
    rmSync(tmp, { recursive: true, force: true })
  } catch {
    /* 暫存目錄清不掉不影響結果 */
  }
}
process.on('exit', cleanup)
process.on('SIGINT', () => process.exit(130))

let targets
for (let i = 0; i < 60; i++) {
  try {
    targets = await (await fetch(`http://127.0.0.1:${CDP_PORT}/json`)).json()
    if (targets.length) break
  } catch {
    /* Chrome 尚未就緒 */
  }
  await sleep(250)
}
if (!targets?.length) {
  console.log('mobile_probe — SKIP（Chrome 無法啟動）')
  process.exit(0)
}
let viteReady = false
for (let i = 0; i < 80; i++) {
  if (viteExit !== null) break
  try {
    if ((await fetch(`http://[::1]:${VITE_PORT}/`)).ok) {
      viteReady = true
      break
    }
  } catch {
    /* vite 尚未就緒 */
  }
  await sleep(500)
}
if (!viteReady) {
  console.log(
    `mobile_probe — 自己嘅 vite 未起（退出碼 ${viteExit}）：${viteErr.trim().slice(0, 300) || '無 stderr'}\n未量 = 未過，唔准當綠`,
  )
  cleanup()
  process.exit(3)
}

const ws = new WebSocket(targets.find((t) => t.type === 'page').webSocketDebuggerUrl)
await new Promise((r) => (ws.onopen = r))
let nextId = 0
const waiting = new Map()
let exceptions = 0
let stalls = 0
let unmeasured = 0
let pageDead = false
ws.onmessage = (m) => {
  const d = JSON.parse(m.data)
  if (d.id && waiting.has(d.id)) {
    waiting.get(d.id)(d)
    waiting.delete(d.id)
  } else if (d.method === 'Runtime.exceptionThrown') exceptions++
  else if (d.method === 'Inspector.targetCrashed') pageDead = true
}
/**
 * ⚠ 一定要有逾時：頁面俾系統殺咗之後 CDP 永不回覆，12-01 成支探針頂死喺斷點回歸
 *  第 7 個時代，node 只有 unsettled top-level await（結束碼 13，連失敗清單都冇）。
 *  逾時回 undefined → 該項量度由 `unmeasured` 計帳，末端判「未量」。
 */
const SEND_MS = Number(process.env.MOBILE_PROBE_SEND_MS || 25000)
/** 累積幾多次無回覆就當環境撐唔住、即刻中止：繼續行落去只會交出一份全部
 *  「主區無內容」嘅報告，睇落好似頁面壞咗，實際係 Chrome 已死。 */
const STALL_LIMIT = Number(process.env.MOBILE_PROBE_STALL_LIMIT || 20)
const send = (method, params = {}) =>
  new Promise((r) => {
    if (pageDead) {
      stalls++
      r(undefined)
      return
    }
    const id = ++nextId
    const timer = setTimeout(() => {
      stalls++
      waiting.delete(id)
      r(undefined)
      if (stalls >= STALL_LIMIT) {
        console.log(
          `\nmobile_probe — 未量：${stalls} 次 CDP 呼叫無回覆${pageDead ? '（renderer 已崩潰）' : ''}，` +
            `中止喺度嘅量度（繼續行落去只會交出一份「主區無內容」嘅假失敗清單）。上面嘅 ✓ 唔可信。\n未量 = 未過`,
        )
        cleanup()
        process.exit(3)
      }
    }, SEND_MS)
    waiting.set(id, (d) => {
      clearTimeout(timer)
      r(d)
    })
    ws.send(JSON.stringify({ id, method, params }))
  })
const ev = async (expression) => {
  const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
  if (r === undefined) {
    unmeasured++
    return undefined
  }
  return r.result?.result?.value
}
/** 一個項目量完就要知有冇「未量到」：ev 回 undefined 時 `s > w` 呢類比較係 false，
 *  唔加呢行就會靜靜當「無橫向溢出」通過。 */
const unmeasuredFails = (fails, from) => {
  if (unmeasured > from) fails.push(`${unmeasured - from} 項量度無回覆（未量，唔准當合格）`)
}
await send('Page.enable')
await send('Runtime.enable')
await send('Inspector.enable')

async function setViewport(w, h) {
  const mobile = w < 701
  await send('Emulation.setDeviceMetricsOverride', {
    width: w,
    height: h,
    // 斷言全部係 CSS 像素，位圖縮到 1 可以慳一半記憶體（本機模型常駐，記憶體係稀缺資源）
    deviceScaleFactor: 1,
    mobile,
  })
  await send('Emulation.setTouchEmulationEnabled', { enabled: mobile })
}

async function load(era, c) {
  exceptions = 0
  await send('Page.navigate', { url: `http://[::1]:${VITE_PORT}/?e=${era}&c=${c}` })
  for (let i = 0; i < 24; i++) {
    await sleep(500)
    const n = await ev(`(document.querySelector('.app-shell__main')?.innerText||'').length`)
    // 無回覆（undefined）＝頁面已經俾系統殺：繼續等只會拖住成支探針，即刻返
    if (n === undefined || n > 100) break
  }
  await sleep(400)
  return ev(`(document.querySelector('.app-shell__main')?.innerText||'').length`)
}

const MAP_SCAN = `(()=>{
  const mp=document.querySelector('.map-2d__basemap-wrap')||document.querySelector('.app-shell__main > :first-child')
  if(!mp) return null
  const r=mp.getBoundingClientRect()
  let bad=0,tot=0,free=null
  for(let i=1;i<=10;i++)for(let j=1;j<=8;j++){
    const x=r.left+r.width*i/11,y=r.top+r.height*j/9
    let e=document.elementFromPoint(x,y),trap=false
    while(e&&e!==document.body){
      const cs=getComputedStyle(e)
      if(((cs.overflowY==='auto'||cs.overflowY==='scroll')&&e.scrollHeight>e.clientHeight+1)||cs.touchAction==='none'){trap=true;break}
      e=e.parentElement
    }
    tot++
    if(trap)bad++
    else if(!free&&y>0&&y<innerHeight)free=[Math.round(x),Math.round(y)]
  }
  return {pct:Math.round(100*bad/tot),free}
})()`

// 刻度與底圖標題：窄屏易出現在地圖以外的兩類溢出，逐一時代都檢查。
const TICK_TITLE_SCAN = `(()=>{
  const ticks=[...document.querySelectorAll('.year-scrubber__tick')]
    .filter(b=>(b.innerText||'').trim() && +getComputedStyle(b).opacity>0.5)
    .map(b=>{const r=b.getBoundingClientRect();return [r.left,r.right]})
  let overlap=0
  for(let i=0;i<ticks.length;i++)for(let j=i+1;j<ticks.length;j++)
    if(Math.min(ticks[i][1],ticks[j][1])-Math.max(ticks[i][0],ticks[j][0])>1) overlap++
  const t=document.querySelector('.map-2d__basemap-title')
  return {overlap,titleCut:!!t && t.scrollWidth>t.clientWidth+1,
          sw:t?t.scrollWidth:0,cw:t?t.clientWidth:0}
})()`

async function clearStorage() {
  await ev(`(()=>{try{if(location.origin.startsWith('http'))localStorage.clear()}catch{}})()`)
  await send('Storage.clearDataForOrigin', {
    origin: `http://[::1]:${VITE_PORT}`,
    storageTypes: 'local_storage',
  })
}

async function loadFresh(era, c) {
  await clearStorage()
  await send('Page.navigate', { url: 'about:blank' })
  await sleep(50)
  return load(era, c)
}

const ERA_BAR_SCAN = `(()=>{
  const bar=document.querySelector('.era-bar')
  const btn=document.querySelector('.era-bar button.is-active')
  if(!bar||!btn) return {ok:false,reason:'找不到時代列或作用中按鈕'}
  const b=bar.getBoundingClientRect(), r=btn.getBoundingClientRect()
  const ok=r.left>=b.left-2&&r.right<=b.right+2
  return {
    ok,
    left:Math.round(r.left),
    right:Math.round(r.right),
    barLeft:Math.round(b.left),
    barRight:Math.round(b.right),
  }
})()`

const BOTTOM_TAP_SCAN = `(()=>{
  const btns=[...document.querySelectorAll('.bottom-bar button')].filter(b=>{
    const cs=getComputedStyle(b), r=b.getBoundingClientRect()
    return cs.display!=='none'&&cs.visibility!=='hidden'&&r.width>0&&r.height>0
  })
  const bad=btns.map(b=>{
    const r=b.getBoundingClientRect()
    return {
      text:(b.innerText||b.getAttribute('aria-label')||'').trim(),
      w:Math.round(r.width),
      h:Math.round(r.height),
    }
  }).filter(x=>x.w<${TAP_MIN_PX}||x.h<${TAP_MIN_PX})
  return {count:btns.length,bad}
})()`

const ROUTE_LEGEND_SCAN = `(()=>{
  const els=[...document.querySelectorAll('aside.route-legend')]
  const uncollapsed=els.filter(el=>!el.classList.contains('route-legend--collapsed')).length
  return {count:els.length,uncollapsed}
})()`

async function inspectLayerBar() {
  const hasFold = await ev(`!!document.querySelector('.map-layer-bar__fold')`)
  if (!hasFold) return { present: false, pressed: [], tapBad: [] }
  const expanded = await ev(
    `document.querySelector('.map-layer-bar__fold')?.getAttribute('aria-expanded') === 'true'`,
  )
  if (!expanded) {
    await ev(`document.querySelector('.map-layer-bar__fold')?.click()`)
    await sleep(120)
  }
  return ev(`(()=>{
    const btns=[...document.querySelectorAll('.map-layer-bar button')].filter(b=>{
      const cs=getComputedStyle(b), r=b.getBoundingClientRect()
      return cs.display!=='none'&&cs.visibility!=='hidden'&&r.width>0&&r.height>0
    })
    const tapBad=btns.map(b=>{
      const r=b.getBoundingClientRect()
      return {text:(b.innerText||'').trim(),w:Math.round(r.width),h:Math.round(r.height)}
    }).filter(x=>x.w<${TAP_MIN_PX}||x.h<${TAP_MIN_PX})
    const pressed=[...document.querySelectorAll('.map-layer-bar__tabs button[aria-pressed]')].map(b=>({
      text:(b.innerText||'').trim(),
      pressed:b.getAttribute('aria-pressed'),
    }))
    return {present:true,pressed,tapBad}
  })()`)
}

async function runBreakpointSuite(bpEras) {
  const bpResults = []
  console.log('\n── 斷點與批次 5 回歸（400／768／1024／1440） ──')
  for (const [era, c] of bpEras) {
    const fails = []
    const un0b = unmeasured
    const isResponsiveLayerEra = RESPONSIVE_LAYER_ERAS.has(era)

    // 400×760：首次訪客（清 localStorage）≤640px 預設狀態與觸控下限
    await setViewport(400, 760)
    const t400 = await loadFresh(era, c)
    if (!(t400 > 100)) fails.push('400:主區無內容')
    if (exceptions) fails.push(`400:${exceptions} 個未捕捉例外`)
    const sw400 = await ev('document.documentElement.scrollWidth')
    if (sw400 > 400) fails.push(`400:橫向溢出 ${sw400}`)

    const eb400 = await ev(ERA_BAR_SCAN)
    if (!eb400?.ok) {
      fails.push(
        `400:時代列作用中鈕未置中可見（${eb400?.left}..${eb400?.right} vs ${eb400?.barLeft}..${eb400?.barRight}）`,
      )
    }

    const bot400 = await ev(BOTTOM_TAP_SCAN)
    if (!bot400?.count) fails.push('400:找不到底欄按鈕')
    else if (bot400.bad.length) {
      fails.push(
        `400:底欄按鈕小於 ${TAP_MIN_PX}px（${bot400.bad.map((x) => `${x.text}:${x.w}x${x.h}`).join('、')}）`,
      )
    }

    const lb400 = await inspectLayerBar()
    if (lb400?.present && lb400.tapBad.length) {
      fails.push(
        `400:圖層按鈕小於 ${TAP_MIN_PX}px（${lb400.tapBad.map((x) => `${x.text}:${x.w}x${x.h}`).join('、')}）`,
      )
    }
    if (isResponsiveLayerEra) {
      const terr = lb400?.pressed.find((p) => p.text === '勢力')
      const routes = lb400?.pressed.find((p) => p.text === '行軍')
      if (!terr || terr.pressed !== 'false') {
        fails.push(`400:勢力圖層首次應預設關閉（實為 ${terr?.pressed ?? '無'}）`)
      }
      if (!routes || routes.pressed !== 'false') {
        fails.push(`400:行軍圖層首次應預設關閉（實為 ${routes?.pressed ?? '無'}）`)
      }
    }
    const rl400 = await ev(ROUTE_LEGEND_SCAN)
    if (rl400?.uncollapsed) {
      fails.push(`400:行軍說明盒首次未收起（${rl400.uncollapsed}/${rl400.count}）`)
    }

    // 768×1024：平板載入、無橫向溢出與 EraBar 可見
    await setViewport(768, 1024)
    const t768 = await load(era, c)
    if (!(t768 > 100)) fails.push('768:主區無內容')
    if (exceptions) fails.push(`768:${exceptions} 個未捕捉例外`)
    const sw768 = await ev('document.documentElement.scrollWidth')
    if (sw768 > 768) fails.push(`768:橫向溢出 ${sw768}`)
    const eb768 = await ev(ERA_BAR_SCAN)
    if (!eb768?.ok) {
      fails.push(
        `768:時代列作用中鈕未置中可見（${eb768?.left}..${eb768?.right} vs ${eb768?.barLeft}..${eb768?.barRight}）`,
      )
    }

    // 1024×768：首次訪客（清 localStorage）>640px 勢力圖層預設開啟
    await setViewport(1024, 768)
    const t1024 = await loadFresh(era, c)
    if (!(t1024 > 100)) fails.push('1024:主區無內容')
    if (exceptions) fails.push(`1024:${exceptions} 個未捕捉例外`)
    const sw1024 = await ev('document.documentElement.scrollWidth')
    if (sw1024 > 1024) fails.push(`1024:橫向溢出 ${sw1024}`)
    if (isResponsiveLayerEra) {
      const lb1024 = await inspectLayerBar()
      const terr = lb1024?.pressed.find((p) => p.text === '勢力')
      if (!terr || terr.pressed !== 'true') {
        fails.push(`1024:勢力圖層首次應預設開啟（實為 ${terr?.pressed ?? '無'}）`)
      }
    }

    // 1440×900：寬桌面載入與無橫向溢出
    await setViewport(1440, 900)
    const t1440 = await load(era, c)
    if (!(t1440 > 100)) fails.push('1440:主區無內容')
    if (exceptions) fails.push(`1440:${exceptions} 個未捕捉例外`)
    const sw1440 = await ev('document.documentElement.scrollWidth')
    if (sw1440 > 1440) fails.push(`1440:橫向溢出 ${sw1440}`)

    unmeasuredFails(fails, un0b)
    bpResults.push({ era, fails })
    console.log(
      `${fails.length ? '✗' : '✓'} ${era.padEnd(13)} 400/768/1024/1440${fails.length ? '  ' + fails.join('；') : ' ok'}`,
    )
  }
  return bpResults
}

const results = []
const eras = eraList().filter(([e]) => !pick || pick.includes(e))

/** 一個 renderer 換太多時代會越撐越大，中途俾系統殺（kid_probe 12-01 實錄：
 *  第 9 個時代起成批假紅）。超量就即刻講分批，唔准靠重試碰運氣。 */
function chunkCheck(list, flag) {
  const max = Number(process.env.MOBILE_PROBE_MAX_ERAS || 5)
  if (list.length <= max) return
  const chunks = []
  for (let i = 0; i < list.length; i += max) {
    chunks.push(list.slice(i, i + max).map(([e]) => e).join(','))
  }
  console.log(
    `mobile_probe — 一次掃 ${list.length} 個時代會撐爆 renderer（上限 ${max}，見檔頭）。請分批跑：` +
      chunks.map((c) => `\n  node scripts/mobile_probe.mjs ${flag} --eras=${c}`).join('') +
      `\n（要放寬：MOBILE_PROBE_MAX_ERAS=<N>）\n未量 = 未過`,
  )
  process.exit(3)
}
if (!eras.length) {
  console.log('mobile_probe — 沒有符合的時代')
  process.exit(1)
}

if (!breakpointsOnly) {
  chunkCheck(eras, narrowOnly ? '--narrow' : '')
  for (const [era, c] of eras) {
    const fails = []
    const un0 = unmeasured
    await setViewport(390, 844)
    const text = await load(era, c)
    if (!(text > 100)) fails.push('load:主區無內容')
    if (exceptions) fails.push(`load:${exceptions} 個未捕捉例外`)
    const m = await ev(MAP_SCAN)
    const tt = await ev(TICK_TITLE_SCAN)
    if (tt?.overlap) fails.push(`ticks:刻度重疊 ${tt.overlap} 組`)
    if (tt?.titleCut) fails.push(`title:底圖標題被截斷 ${tt.sw}/${tt.cw}`)
    const sw = await ev('document.documentElement.scrollWidth')
    const docH = await ev('document.documentElement.scrollHeight')
    if (sw > 390) fails.push(`width:scrollWidth ${sw}`)
    if (docH < 844 + 50) fails.push(`scroll:頁面不比視窗長（${docH}）`)
    let dy = 0
    if (!m) fails.push('scroll:找不到地圖區')
    else {
      if (m.pct > 50) fails.push(`trap:地圖 ${m.pct}% 面積吞手勢`)
      if (!m.free) fails.push('scroll:地圖上沒有可上滑的位置')
      else {
        await send('Input.synthesizeScrollGesture', {
          x: m.free[0],
          y: m.free[1],
          yDistance: -300,
          gestureSourceType: 'touch',
          speed: 1200,
        })
        await sleep(500)
        dy = await ev('scrollY')
        if (dy < 100) fails.push(`scroll:一指上滑只捲 ${dy}px`)
      }
    }
    if (docH > 1500) {
      await ev('window.scrollTo(0,1200)')
      await sleep(400)
      const top = await ev(
        `(()=>{const h=document.querySelector('.content-dock__head');return h?Math.round(h.getBoundingClientRect().top):null})()`,
      )
      if (top === null) fails.push('sticky:找不到分頁列')
      else if (top > 1) fails.push(`sticky:分頁列離頂 ${top}px`)
    }
    let wide = ''
    if (!narrowOnly) {
      for (const [w, h] of [
        [768, 1024],
        [1440, 900],
      ]) {
        await setViewport(w, h)
        const t = await load(era, c)
        const s = await ev('document.documentElement.scrollWidth')
        if (!(t > 100)) fails.push(`${w}:主區無內容`)
        if (exceptions) fails.push(`${w}:${exceptions} 個未捕捉例外`)
        if (s > w) fails.push(`${w}:橫向溢出 ${s}`)
      }
      wide = ' 768/1440 ok'
    }
    unmeasuredFails(fails, un0)
    results.push({ era, fails })
    console.log(
      `${fails.length ? '✗' : '✓'} ${era.padEnd(13)} docH=${docH} swipe=${dy} trap=${m?.pct ?? '?'}% overlap=${tt?.overlap ?? '?'} title=${tt?.titleCut ? 'CUT' : 'ok'}${fails.length ? '  ' + fails.join('；') : wide}`,
    )
  }
}

let bpResults = []
if (breakpointsOnly || !narrowOnly) {
  const bpEras = pick
    ? eras
    : eraList().filter(([e]) => BREAKPOINT_DEFAULT_ERAS.includes(e))
  chunkCheck(bpEras, '--breakpoints')
  bpResults = await runBreakpointSuite(bpEras)
}

if (pageDead || stalls) {
  console.log(
    `\nmobile_probe — 未量：${stalls} 次 CDP 呼叫無回覆${pageDead ? '（renderer 已崩潰）' : ''}。` +
      `呢啲唔係頁面失敗，係環境（記憶體／Chrome）撐唔住；上面嘅 ✓ 唔可信。\n未量 = 未過`,
  )
  cleanup()
  process.exit(3)
}

const allResults = [...results, ...bpResults]
const bad = allResults.filter((r) => r.fails.length)
console.log(
  `\nmobile_probe — ${allResults.length - bad.length}/${allResults.length} 項檢查通過${bad.length ? `；失敗：${bad.map((r) => r.era).join('、')}` : ''}`,
)
ws.close()
process.exit(bad.length ? 1 : 0)
